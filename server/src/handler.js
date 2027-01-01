// Fetch handler for the Solo VPN Worker.
//
// createHandler takes its platform dependencies so tests can run it
// under plain Node with a mocked TCP connect():
//   connect({ hostname, port }) -> socket { readable, writable, close? }
//   fetchImpl                    -> fetch, for DNS-over-HTTPS
//   createWebSocketPair()        -> { 0: client, 1: server }
//   createUpgradeResponse(ws)    -> the 101 response for an upgrade
//
// Routes:
//   WebSocket upgrade on WS_PATH (default "/")  VLESS / Trojan tunnel
//   GET /sub/<token>  or  /sub?token=<token>    subscription
//   GET /                                       status page
// Everything else is a plain 404.

import { forwardDnsQuery } from './dns.js';
import { renderRootPage } from './page.js';
import {
  buildBase64Subscription,
  buildClashYaml,
  buildNodes,
  buildSingBoxJson,
  normalizeWsPath,
} from './subscription.js';
import {
  extractTrojanUdpPackets,
  frameTrojanUdpPacket,
  looksLikeTrojan,
  parseTrojanHeader,
  TROJAN_COMMAND_TCP,
  TROJAN_COMMAND_UDP,
} from './trojan.js';
import { concatBytes, decodeBase64Url, encodeBase64Text, timingSafeEqualText, toBytes } from './util.js';
import {
  extractVlessUdpPackets,
  frameVlessUdpPacket,
  parseVlessHeader,
  vlessResponseHeader,
  VLESS_COMMAND_TCP,
  VLESS_COMMAND_UDP,
} from './vless.js';

const MAX_HEADER_BYTES = 8192;

function configFromEnv(env, hostname) {
  return {
    hostname,
    uuid: env.UUID ?? '',
    trojanPassword: env.TROJAN_PASSWORD ?? '',
    subToken: env.SUB_TOKEN ?? '',
    proxyIp: env.PROXY_IP ?? '',
    preferredHosts: env.PREFERRED_HOSTS ?? '',
    ports: env.PORTS ?? '',
    wsPath: normalizeWsPath(env.WS_PATH),
    sniHost: env.SNI_HOST ?? '',
  };
}

function tokenMatches(config, presented) {
  if (!config.subToken || !presented) return false;
  return timingSafeEqualText(presented, config.subToken);
}

/**
 * Parse PROXY_IP: "host", "host:port", or "[ipv6]:port".
 * Returns { hostname, port|null } or null when unset/invalid.
 */
export function parseProxyIp(value) {
  const trimmed = String(value ?? '').trim();
  if (trimmed === '') return null;
  if (trimmed.startsWith('[')) {
    const closing = trimmed.indexOf(']');
    if (closing === -1) return null;
    const hostname = trimmed.slice(1, closing);
    const rest = trimmed.slice(closing + 1);
    if (rest === '') return { hostname, port: null };
    if (!rest.startsWith(':')) return null;
    const port = Number.parseInt(rest.slice(1), 10);
    return Number.isInteger(port) && port >= 1 && port <= 65535 ? { hostname, port } : null;
  }
  const colon = trimmed.lastIndexOf(':');
  if (colon > 0 && trimmed.indexOf(':') === colon) {
    const port = Number.parseInt(trimmed.slice(colon + 1), 10);
    if (Number.isInteger(port) && port >= 1 && port <= 65535) {
      return { hostname: trimmed.slice(0, colon), port };
    }
    return null;
  }
  return { hostname: trimmed, port: null };
}

function subscriptionResponse(request, config, presentedToken) {
  if (!tokenMatches(config, presentedToken)) {
    return new Response('Not Found', { status: 404 });
  }
  const format = new URL(request.url).searchParams.get('format') ?? '';
  const headers = {
    // Usage is not tracked: the zeros mean "unlimited / no expiry"
    // to clients, which matches a personal server with no quota.
    'subscription-userinfo': 'upload=0; download=0; total=0; expire=0',
    'profile-title': `base64:${encodeBase64Text('Solo VPN')}`,
    'profile-update-interval': '24',
  };
  if (format === 'clash') {
    headers['content-type'] = 'text/yaml; charset=utf-8';
    return new Response(buildClashYaml(config), { headers });
  }
  if (format === 'singbox') {
    headers['content-type'] = 'application/json; charset=utf-8';
    return new Response(buildSingBoxJson(config), { headers });
  }
  headers['content-type'] = 'text/plain; charset=utf-8';
  return new Response(buildBase64Subscription(config), { headers });
}

function rootResponse(request, config) {
  const url = new URL(request.url);
  const authorized = tokenMatches(config, url.searchParams.get('token'));
  const origin = `${url.protocol}//${url.host}`;
  const links = authorized
    ? [
        { label: 'Subscription (base64)', url: `${origin}/sub/${config.subToken}` },
        { label: 'Clash', url: `${origin}/sub/${config.subToken}?format=clash` },
        { label: 'sing-box', url: `${origin}/sub/${config.subToken}?format=singbox` },
      ]
    : [];
  return new Response(renderRootPage({ hostname: config.hostname, authorized, links }), {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

export function createHandler(deps = {}) {
  const connect = deps.connect;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const createWebSocketPair =
    deps.createWebSocketPair ??
    (() => {
      const pair = new WebSocketPair();
      return { 0: pair[0], 1: pair[1] };
    });
  const createUpgradeResponse =
    deps.createUpgradeResponse ??
    ((webSocket) => new Response(null, { status: 101, webSocket }));

  async function handleTunnel(request, config) {
    const pair = createWebSocketPair();
    const client = pair[0];
    const server = pair[1];
    if (typeof server.accept === 'function') server.accept();

    let closed = false;
    let headerBuffer = new Uint8Array(0);
    let session = null; // established after the header parses
    let chain = Promise.resolve();

    const closeAll = () => {
      if (closed) return;
      closed = true;
      try {
        session?.writer?.close().catch(() => {});
      } catch { /* already closed */ }
      try {
        session?.socket?.close?.();
      } catch { /* already closed */ }
      try {
        server.close();
      } catch { /* already closed */ }
    };

    const send = (bytes) => {
      if (closed || bytes.length === 0) return;
      try {
        server.send(bytes);
      } catch {
        closeAll();
      }
    };

    async function dial(host, port) {
      try {
        return await connect({ hostname: host, port });
      } catch (directError) {
        const proxy = parseProxyIp(config.proxyIp);
        if (!proxy) throw directError;
        // PROXY_IP fallback: dial the relay endpoint instead and send
        // the original payload unchanged. This only helps when that
        // endpoint routes by the TLS SNI / HTTP Host inside the
        // payload, which is how such relay IPs are normally used.
        // Without an explicit port, the destination port is used.
        return connect({ hostname: proxy.hostname, port: proxy.port ?? port });
      }
    }

    async function startTcpSession(header, firstPayload, responseHeader) {
      const socket = await dial(header.host, header.port);
      const writer = socket.writable.getWriter();
      session = { kind: 'tcp', socket, writer };
      if (responseHeader) send(responseHeader);
      // Pump destination -> client until the socket ends.
      (async () => {
        const reader = socket.readable.getReader();
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) send(toBytes(value));
          }
        } catch { /* destination went away */ }
        closeAll();
      })();
      if (firstPayload.length > 0) await writer.write(firstPayload);
    }

    async function handleVlessUdpChunk(chunk) {
      session.buffer = concatBytes([session.buffer, chunk]);
      const { packets, rest } = extractVlessUdpPackets(session.buffer);
      session.buffer = rest;
      for (const packet of packets) {
        if (packet.length === 0) continue;
        const reply = await forwardDnsQuery(packet, fetchImpl);
        send(frameVlessUdpPacket(reply));
      }
    }

    async function handleTrojanUdpChunk(chunk) {
      session.buffer = concatBytes([session.buffer, chunk]);
      const { packets, rest, invalid } = extractTrojanUdpPackets(session.buffer);
      session.buffer = rest;
      if (invalid) throw new Error('malformed Trojan UDP frame');
      for (const packet of packets) {
        if (packet.port !== 53) {
          // UDP is DNS-only; anything else is rejected honestly.
          throw new Error('UDP is only supported for DNS (port 53)');
        }
        if (packet.payload.length === 0) continue;
        const reply = await forwardDnsQuery(packet.payload, fetchImpl);
        send(frameTrojanUdpPacket(packet.rawAddress, packet.port, reply));
      }
    }

    async function processChunk(chunk) {
      if (closed || chunk.length === 0) return;
      if (session) {
        if (session.kind === 'tcp') {
          await session.writer.write(chunk);
        } else if (session.kind === 'vless-udp') {
          await handleVlessUdpChunk(chunk);
        } else {
          await handleTrojanUdpChunk(chunk);
        }
        return;
      }

      headerBuffer = concatBytes([headerBuffer, chunk]);
      if (headerBuffer.length > MAX_HEADER_BYTES) {
        throw new Error('header too large');
      }
      const isTrojan = looksLikeTrojan(headerBuffer);
      const header = isTrojan
        ? parseTrojanHeader(headerBuffer, config.trojanPassword)
        : parseVlessHeader(headerBuffer, config.uuid);
      if (!header.ok) {
        if (header.reason === 'truncated') return; // wait for more bytes
        throw new Error(header.message);
      }

      const firstPayload = headerBuffer.slice(header.payloadOffset);
      headerBuffer = new Uint8Array(0);

      if (isTrojan) {
        if (header.command === TROJAN_COMMAND_TCP) {
          await startTcpSession(header, firstPayload, null);
        } else if (header.command === TROJAN_COMMAND_UDP) {
          session = { kind: 'trojan-udp', buffer: new Uint8Array(0) };
          await handleTrojanUdpChunk(firstPayload);
        }
      } else if (header.command === VLESS_COMMAND_TCP) {
        await startTcpSession(header, firstPayload, vlessResponseHeader(header.version));
      } else if (header.command === VLESS_COMMAND_UDP) {
        if (header.port !== 53) {
          throw new Error('UDP is only supported for DNS (port 53)');
        }
        session = { kind: 'vless-udp', buffer: new Uint8Array(0) };
        send(vlessResponseHeader(header.version));
        await handleVlessUdpChunk(firstPayload);
      }
    }

    const enqueue = (chunk) => {
      chain = chain.then(() => processChunk(chunk)).catch((e) => {
        console.log('tunnel error:', e?.message ?? String(e));
        closeAll();
      });
    };

    server.addEventListener('message', (event) => enqueue(toBytes(event.data)));
    server.addEventListener('close', closeAll);
    server.addEventListener('error', closeAll);

    // WebSocket early data: clients using ?ed=2048 send the first
    // chunk base64url-encoded in the sec-websocket-protocol header.
    const earlyDataHeader = request.headers.get('sec-websocket-protocol');
    if (earlyDataHeader) {
      const earlyData = decodeBase64Url(earlyDataHeader.split(',')[0]);
      if (earlyData && earlyData.length > 0) enqueue(earlyData);
    }

    return createUpgradeResponse(client);
  }

  return async function fetchHandler(request, env = {}) {
    const url = new URL(request.url);
    const config = configFromEnv(env, url.hostname);

    const upgrade = (request.headers.get('upgrade') ?? '').toLowerCase();
    if (upgrade === 'websocket') {
      if (url.pathname !== config.wsPath) {
        return new Response('Not Found', { status: 404 });
      }
      console.log('tunnel upgrade', url.pathname);
      if (typeof connect !== 'function') {
        return new Response('Tunnel not available', { status: 500 });
      }
      return handleTunnel(request, config);
    }

    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', { status: 405 });
    }
    if (url.pathname === '/') {
      return rootResponse(request, config);
    }
    if (url.pathname === '/sub') {
      return subscriptionResponse(request, config, url.searchParams.get('token'));
    }
    if (url.pathname.startsWith('/sub/')) {
      let token;
      try {
        token = decodeURIComponent(url.pathname.slice('/sub/'.length));
      } catch {
        return new Response('Not Found', { status: 404 });
      }
      return subscriptionResponse(request, config, token);
    }
    return new Response('Not Found', { status: 404 });
  };
}

// Re-exported for tests / callers that want the node count.
export { buildNodes };
