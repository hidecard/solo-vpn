import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sha224Hex } from '../src/sha224.js';
import {
  extractTrojanUdpPackets,
  frameTrojanUdpPacket,
  looksLikeTrojan,
  parseTrojanHeader,
} from '../src/trojan.js';

const PASSWORD = 'test-password';
const encoder = new TextEncoder();

function buildTrojan({ password = PASSWORD, command = 1, port = 443, address, payload = [] }) {
  return new Uint8Array([
    ...encoder.encode(sha224Hex(password)),
    0x0d, 0x0a,
    command,
    ...address,
    (port >> 8) & 0xff,
    port & 0xff,
    0x0d, 0x0a,
    ...payload,
  ]);
}

const domainAddress = (host) => [3, host.length, ...encoder.encode(host)];

test('Trojan valid TCP header with domain destination', () => {
  const bytes = buildTrojan({
    address: domainAddress('example.com'),
    payload: [0x16, 0x03],
  });
  const header = parseTrojanHeader(bytes, PASSWORD);
  assert.equal(header.ok, true);
  assert.equal(header.command, 1);
  assert.equal(header.host, 'example.com');
  assert.equal(header.port, 443);
  assert.deepEqual([...bytes.slice(header.payloadOffset)], [0x16, 0x03]);
});

test('Trojan wrong password hash is rejected as auth failure', () => {
  const bytes = buildTrojan({
    password: 'wrong-password',
    address: domainAddress('example.com'),
  });
  const header = parseTrojanHeader(bytes, PASSWORD);
  assert.equal(header.ok, false);
  assert.equal(header.reason, 'auth');
});

test('Trojan disabled when no password is configured', () => {
  const bytes = buildTrojan({ address: domainAddress('example.com') });
  for (const configured of ['', undefined]) {
    const header = parseTrojanHeader(bytes, configured);
    assert.equal(header.ok, false);
    assert.equal(header.reason, 'auth');
  }
});

test('Trojan truncated header reports truncated', () => {
  const full = buildTrojan({ address: domainAddress('example.com') });
  for (const length of [10, 56, 59, full.length - 2]) {
    const header = parseTrojanHeader(full.slice(0, length), PASSWORD);
    assert.equal(header.ok, false, `length ${length}`);
    assert.equal(header.reason, 'truncated', `length ${length}`);
  }
});

test('looksLikeTrojan distinguishes Trojan from VLESS', () => {
  const trojan = buildTrojan({ address: domainAddress('example.com') });
  assert.equal(looksLikeTrojan(trojan), true);
  assert.equal(looksLikeTrojan(trojan.slice(0, 20)), true); // still a prefix
  const vless = new Uint8Array([0, 0x11, 0x22, 0x33]);
  assert.equal(looksLikeTrojan(vless), false);
});

test('Trojan UDP frames round-trip through extract/frame', () => {
  const rawAddress = new Uint8Array([1, 8, 8, 8, 8]);
  const payload = new Uint8Array([0xaa, 0xbb, 0xcc]);
  const framed = frameTrojanUdpPacket(rawAddress, 53, payload);
  const { packets, rest, invalid } = extractTrojanUdpPackets(framed);
  assert.equal(invalid, false);
  assert.equal(rest.length, 0);
  assert.equal(packets.length, 1);
  assert.equal(packets[0].host, '8.8.8.8');
  assert.equal(packets[0].port, 53);
  assert.deepEqual([...packets[0].payload], [0xaa, 0xbb, 0xcc]);
  assert.deepEqual([...packets[0].rawAddress], [...rawAddress]);
});
