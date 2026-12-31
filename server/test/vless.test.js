import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uuidToBytes } from '../src/util.js';
import {
  extractVlessUdpPackets,
  frameVlessUdpPacket,
  parseVlessHeader,
} from '../src/vless.js';

const UUID = '11111111-2222-4333-8444-555555555555';

function buildVless({ uuid = UUID, command = 1, port = 443, address, payload = [] }) {
  return new Uint8Array([
    0,
    ...uuidToBytes(uuid),
    0, // addons length
    command,
    (port >> 8) & 0xff,
    port & 0xff,
    ...address,
    ...payload,
  ]);
}

const domainAddress = (host) => [2, host.length, ...new TextEncoder().encode(host)];

test('VLESS valid TCP header with domain destination', () => {
  const bytes = buildVless({
    address: domainAddress('example.com'),
    payload: [0x16, 0x03, 0x01],
  });
  const header = parseVlessHeader(bytes, UUID);
  assert.equal(header.ok, true);
  assert.equal(header.command, 1);
  assert.equal(header.host, 'example.com');
  assert.equal(header.port, 443);
  assert.deepEqual([...bytes.slice(header.payloadOffset)], [0x16, 0x03, 0x01]);
});

test('VLESS valid TCP header with IPv4 and IPv6 destinations', () => {
  const v4 = parseVlessHeader(buildVless({ address: [1, 203, 0, 113, 7] }), UUID);
  assert.equal(v4.ok, true);
  assert.equal(v4.host, '203.0.113.7');

  const v6bytes = new Uint8Array(16);
  v6bytes[15] = 1;
  const v6 = parseVlessHeader(buildVless({ address: [3, ...v6bytes] }), UUID);
  assert.equal(v6.ok, true);
  assert.equal(v6.host, '::1');
});

test('VLESS wrong UUID is rejected as auth failure', () => {
  const bytes = buildVless({
    uuid: '99999999-8888-4777-8666-555555555555',
    address: domainAddress('example.com'),
  });
  const header = parseVlessHeader(bytes, UUID);
  assert.equal(header.ok, false);
  assert.equal(header.reason, 'auth');
});

test('VLESS with unset or invalid configured UUID rejects everything', () => {
  const bytes = buildVless({ address: domainAddress('example.com') });
  for (const configured of ['', undefined, 'not-a-uuid']) {
    const header = parseVlessHeader(bytes, configured);
    assert.equal(header.ok, false);
    assert.equal(header.reason, 'auth');
  }
});

test('VLESS UDP DNS header parses with command 2 and port 53', () => {
  const bytes = buildVless({ command: 2, port: 53, address: [1, 8, 8, 8, 8] });
  const header = parseVlessHeader(bytes, UUID);
  assert.equal(header.ok, true);
  assert.equal(header.command, 2);
  assert.equal(header.port, 53);
  assert.equal(header.host, '8.8.8.8');
});

test('VLESS truncated headers report truncated, not invalid', () => {
  const full = buildVless({ address: domainAddress('example.com') });
  for (const length of [0, 5, 17, 20, full.length - 3]) {
    const header = parseVlessHeader(full.slice(0, length), UUID);
    assert.equal(header.ok, false, `length ${length}`);
    assert.equal(header.reason, 'truncated', `length ${length}`);
  }
});

test('VLESS unsupported command (mux) is invalid', () => {
  const bytes = buildVless({ command: 3, address: domainAddress('example.com') });
  const header = parseVlessHeader(bytes, UUID);
  assert.equal(header.ok, false);
  assert.equal(header.reason, 'invalid');
});

test('VLESS UDP length-prefix framing round-trips and keeps partial tail', () => {
  const first = new Uint8Array([1, 2, 3]);
  const second = new Uint8Array([4, 5]);
  const stream = new Uint8Array([
    ...frameVlessUdpPacket(first),
    ...frameVlessUdpPacket(second),
    0, // first byte of a third frame's length prefix
  ]);
  const { packets, rest } = extractVlessUdpPackets(stream);
  assert.deepEqual(packets.map((p) => [...p]), [[1, 2, 3], [4, 5]]);
  assert.deepEqual([...rest], [0]);
});
