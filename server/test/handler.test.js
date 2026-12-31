import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandler, parseProxyIp } from '../src/handler.js';
import { sha224Hex } from '../src/sha224.js';
import { encodeBase64Url, uuidToBytes } from '../src/util.js';
import { frameVlessUdpPacket } from '../src/vless.js';

const UUID = '11111111-2222-4333-8444-555555555555';
const ENV = {
  UUID,
  SUB_TOKEN: 'correct-token',
  TROJAN_PASSWORD: 'trojan-secret',
};
const encoder = new TextEncoder();

// --- HTTP routes -------------------------------------------------------

test('wrong or missing token gets plain 404 on /sub', async () => {
  const handler = createHandler({ connect: async () => { throw new Error('unused'); } });
  for (const path of ['/sub/wrong-token', '/sub?token=wrong-token', '/sub', '/sub/']) {
    const response = await handler(new Request(`https://vpn.example${path}`), ENV);
    assert.equal(response.status, 404, path);
    const body = await response.text();
    assert.ok(!body.includes(UUID), path);
    assert.ok(!body.includes('trojan-secret'), path);
  }
});

test('correct token gets 200 base64 subscription with headers', async () => {
  const handler = createHandler({});
  const response = await handler(
    new Request('https://vpn.example/sub/correct-token'),
    ENV,
  );
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get('subscription-userinfo'),
    'upload=0; download=0; total=0; expire=0',
  );
  assert.equal(response.headers.get('profile-update-interval'), '24');
  const title = response.headers.get('profile-title');
  assert.ok(title.startsWith('base64:'));
  assert.equal(Buffer.from(title.slice(7), 'base64').toString('utf8'), 'Solo VPN');
  const decoded = Buffer.from(await response.text(), 'base64').toString('utf8');
  assert.ok(decoded.includes(`vless://${UUID}@vpn.example:443`));
  assert.ok(decoded.includes('trojan://trojan-secret@vpn.example:443'));
});

test('correct token via query, clash and singbox formats', async () => {
  const handler = createHandler({});
  const clash = await handler(
    new Request('https://vpn.example/sub?token=correct-token&format=clash'),
    ENV,
  );
  assert.equal(clash.status, 200);
  assert.match(clash.headers.get('content-type'), /text\/yaml/);
  assert.match(await clash.text(), /MATCH,Solo VPN/);

  const singbox = await handler(
    new Request('https://vpn.example/sub/correct-token?format=singbox'),
    ENV,
  );
  assert.equal(singbox.status, 200);
  assert.match(singbox.headers.get('content-type'), /application\/json/);
  const parsed = JSON.parse(await singbox.text());
  assert.equal(parsed.outbounds[0].type, 'selector');
});

test('root page without token leaks no secrets', async () => {
  const handler = createHandler({});
  for (const path of ['/', '/?token=wrong-token']) {
    const response = await handler(new Request(`https://vpn.example${path}`), ENV);
    assert.equal(response.status, 200, path);
    const body = await response.text();
    assert.match(body, /Solo VPN/);
    assert.ok(!body.includes(UUID), path);
    assert.ok(!body.includes('correct-token'), path);
    assert.ok(!body.includes('trojan-secret'), path);
    assert.ok(!body.includes('/sub/'), path);
  }
});

test('root page with correct token shows subscription links', async () => {
  const handler = createHandler({});
  const response = await handler(
    new Request('https://vpn.example/?token=correct-token'),
    ENV,
  );
  const body = await response.text();
  assert.ok(body.includes('https://vpn.example/sub/correct-token'));
  assert.ok(body.includes('format=clash'));
  assert.ok(body.includes('format=singbox'));
  assert.ok(!body.includes(UUID));
});

test('unknown paths 404 and non-GET 405', async () => {
  const handler = createHandler({});
  assert.equal((await handler(new Request('https://vpn.example/nope'), ENV)).status, 404);
  assert.equal(
    (await handler(new Request('https://vpn.example/', { method: 'POST' }), ENV)).status,
    405,
  );
});

test('parseProxyIp handles host, host:port and [ipv6]:port', () => {
  assert.deepEqual(parseProxyIp('203.0.113.20'), { hostname: '203.0.113.20', port: null });
  assert.deepEqual(parseProxyIp('relay.example:8443'), { hostname: 'relay.example', port: 8443 });
  assert.deepEqual(parseProxyIp('[2001:db8::1]:443'), { hostname: '2001:db8::1', port: 443 });
  assert.equal(parseProxyIp(''), null);
  assert.equal(parseProxyIp('host:notaport'), null);
});

// --- WebSocket tunnel (mocked pair + mocked connect) -------------------

class FakeSocket {
  constructor() {
    this.listeners = new Map();
    this.sent = [];
    this.closed = false;
  }
  accept() {}
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  emit(type, event = {}) {
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }
  send(data) {
    this.sent.push(new Uint8Array(data));
  }
  close() {
    this.closed = true;
  }
}

function fakeRemoteSocket(replyBytes, { stayOpen = false } = {}) {
  const written = [];
  const socket = {
    written,
    writable: new WritableStream({
      write(chunk) {
        written.push(new Uint8Array(chunk));
      },
    }),
    readable: new ReadableStream({
      start(controller) {
        if (replyBytes) controller.enqueue(replyBytes);
        if (!stayOpen) controller.close();
      },
    }),
    close() {},
  };
  return socket;
}

function makeTunnelHandler({ connect, fetchImpl } = {}) {
  const server = new FakeSocket();
  const handler = createHandler({
    connect,
    fetchImpl,
    createWebSocketPair: () => ({ 0: new FakeSocket(), 1: server }),
    createUpgradeResponse: (webSocket) => ({ status: 101, webSocket }),
  });
  return { handler, server };
}

async function flush() {
  for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
}

function vlessTcpChunk(host = 'example.com', port = 443, payload = [0x16, 0x03]) {
  return new Uint8Array([
    0, ...uuidToBytes(UUID), 0, 1,
    (port >> 8) & 0xff, port & 0xff,
    2, host.length, ...encoder.encode(host),
    ...payload,
  ]);
}

test('VLESS TCP over WebSocket: dials destination, relays both ways', async () => {
  const calls = [];
  const remote = fakeRemoteSocket(new Uint8Array([0x68, 0x69])); // "hi"
  const { handler, server } = makeTunnelHandler({
    connect: async (target) => {
      calls.push(target);
      return remote;
    },
  });
  const response = await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  assert.equal(response.status, 101);
  server.emit('message', { data: vlessTcpChunk() });
  await flush();
  assert.deepEqual(calls, [{ hostname: 'example.com', port: 443 }]);
  // First payload reached the destination.
  assert.deepEqual(remote.written.map((c) => [...c]), [[0x16, 0x03]]);
  // Client got the 2-byte VLESS response header, then the reply.
  assert.deepEqual(server.sent.map((c) => [...c]), [[0, 0], [0x68, 0x69]]);
});

test('VLESS early data in sec-websocket-protocol is decoded and used', async () => {
  const calls = [];
  const remote = fakeRemoteSocket(null, { stayOpen: true });
  const { handler, server } = makeTunnelHandler({
    connect: async (target) => {
      calls.push(target);
      return remote;
    },
  });
  const earlyData = encodeBase64Url(vlessTcpChunk('early.example', 8443, [0x01]));
  await handler(
    new Request('https://vpn.example/?ed=2048', {
      headers: { upgrade: 'websocket', 'sec-websocket-protocol': earlyData },
    }),
    ENV,
  );
  await flush();
  assert.deepEqual(calls, [{ hostname: 'early.example', port: 8443 }]);
  assert.deepEqual(remote.written.map((c) => [...c]), [[0x01]]);
  assert.equal(server.closed, false);
});

test('VLESS wrong UUID closes the WebSocket and never dials', async () => {
  let dialled = false;
  const { handler, server } = makeTunnelHandler({
    connect: async () => {
      dialled = true;
      return fakeRemoteSocket(null);
    },
  });
  await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  const chunk = vlessTcpChunk();
  chunk[1] ^= 0xff; // corrupt the UUID
  server.emit('message', { data: chunk });
  await flush();
  assert.equal(dialled, false);
  assert.equal(server.closed, true);
});

test('PROXY_IP fallback is dialled when the direct connect fails', async () => {
  const calls = [];
  const remote = fakeRemoteSocket(null);
  const { handler, server } = makeTunnelHandler({
    connect: async (target) => {
      calls.push(target);
      if (calls.length === 1) throw new Error('direct connect failed');
      return remote;
    },
  });
  await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    { ...ENV, PROXY_IP: '203.0.113.20' },
  );
  server.emit('message', { data: vlessTcpChunk('blocked.example', 443) });
  await flush();
  // No port in PROXY_IP, so the destination port is reused.
  assert.deepEqual(calls, [
    { hostname: 'blocked.example', port: 443 },
    { hostname: '203.0.113.20', port: 443 },
  ]);
});

test('VLESS UDP DNS is forwarded via DNS-over-HTTPS and framed back', async () => {
  const dnsQuery = new Uint8Array([0x12, 0x34, 0x01, 0x00]);
  const dnsReply = new Uint8Array([0x12, 0x34, 0x81, 0x80, 0x00, 0x01]);
  const dohCalls = [];
  const { handler, server } = makeTunnelHandler({
    connect: async () => { throw new Error('UDP must not dial TCP'); },
    fetchImpl: async (url, init) => {
      dohCalls.push({ url, init });
      return new Response(dnsReply, { status: 200 });
    },
  });
  await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  const header = new Uint8Array([
    0, ...uuidToBytes(UUID), 0, 2, 0, 53, 1, 8, 8, 8, 8,
  ]);
  server.emit('message', {
    data: new Uint8Array([...header, ...frameVlessUdpPacket(dnsQuery)]),
  });
  await flush();
  assert.equal(dohCalls.length, 1);
  assert.equal(dohCalls[0].url, 'https://cloudflare-dns.com/dns-query');
  assert.equal(dohCalls[0].init.method, 'POST');
  assert.equal(dohCalls[0].init.headers['content-type'], 'application/dns-message');
  assert.deepEqual([...dohCalls[0].init.body], [...dnsQuery]);
  // Response header, then length-prefixed DNS reply.
  assert.deepEqual(server.sent.map((c) => [...c]), [
    [0, 0],
    [...frameVlessUdpPacket(dnsReply)],
  ]);
});

test('VLESS UDP to a non-DNS port is rejected (closed, no DoH call)', async () => {
  let dohCalled = false;
  const { handler, server } = makeTunnelHandler({
    connect: async () => fakeRemoteSocket(null),
    fetchImpl: async () => {
      dohCalled = true;
      return new Response(new Uint8Array(0));
    },
  });
  await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  const header = new Uint8Array([
    0, ...uuidToBytes(UUID), 0, 2, 0x04, 0xd2, 1, 8, 8, 8, 8, // port 1234
  ]);
  server.emit('message', { data: header });
  await flush();
  assert.equal(dohCalled, false);
  assert.equal(server.closed, true);
});

test('Trojan TCP over WebSocket: dials destination, no response header', async () => {
  const calls = [];
  const remote = fakeRemoteSocket(new Uint8Array([0x6f, 0x6b])); // "ok"
  const { handler, server } = makeTunnelHandler({
    connect: async (target) => {
      calls.push(target);
      return remote;
    },
  });
  await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  const host = 'example.com';
  const chunk = new Uint8Array([
    ...encoder.encode(sha224Hex('trojan-secret')),
    0x0d, 0x0a, 1,
    3, host.length, ...encoder.encode(host),
    0x01, 0xbb, // 443
    0x0d, 0x0a,
    0x16, 0x03,
  ]);
  server.emit('message', { data: chunk });
  await flush();
  assert.deepEqual(calls, [{ hostname: 'example.com', port: 443 }]);
  assert.deepEqual(remote.written.map((c) => [...c]), [[0x16, 0x03]]);
  assert.deepEqual(server.sent.map((c) => [...c]), [[0x6f, 0x6b]]);
});

test('Trojan UDP DNS is forwarded via DoH and framed back with destination', async () => {
  const { frameTrojanUdpPacket } = await import('../src/trojan.js');
  const dnsQuery = new Uint8Array([0xab, 0xcd, 0x01, 0x00]);
  const dnsReply = new Uint8Array([0xab, 0xcd, 0x81, 0x80]);
  const { handler, server } = makeTunnelHandler({
    connect: async () => { throw new Error('UDP must not dial TCP'); },
    fetchImpl: async () => new Response(dnsReply, { status: 200 }),
  });
  await handler(
    new Request('https://vpn.example/', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  const rawAddress = new Uint8Array([1, 1, 1, 1, 1]);
  const chunk = new Uint8Array([
    ...encoder.encode(sha224Hex('trojan-secret')),
    0x0d, 0x0a, 3, // UDP associate
    1, 0, 0, 0, 0, 0, 0, // 0.0.0.0:0 associate address
    0x0d, 0x0a,
    ...frameTrojanUdpPacket(rawAddress, 53, dnsQuery),
  ]);
  server.emit('message', { data: chunk });
  await flush();
  assert.deepEqual(server.sent.map((c) => [...c]), [
    [...frameTrojanUdpPacket(rawAddress, 53, dnsReply)],
  ]);
});

test('WebSocket upgrade on the wrong path is 404', async () => {
  const { handler } = makeTunnelHandler({ connect: async () => fakeRemoteSocket(null) });
  const response = await handler(
    new Request('https://vpn.example/other', { headers: { upgrade: 'websocket' } }),
    ENV,
  );
  assert.equal(response.status, 404);
});
