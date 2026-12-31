import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseLink,
  parseSubscription,
  dedupeNodes,
  protocolLabel,
} from '../lib/parse.js';

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

test('parses vless ws+tls link (Worker node shape)', () => {
  const node = parseLink(
    'vless://11111111-2222-3333-4444-555555555555@worker.example.com:443' +
      '?encryption=none&security=tls&type=ws&host=worker.example.com&path=%2F%3Fed%3D2048&sni=worker.example.com#My%20Worker',
  );
  assert.equal(node.protocol, 'vless');
  assert.equal(node.name, 'My Worker');
  assert.equal(node.server, 'worker.example.com');
  assert.equal(node.port, 443);
  assert.equal(node.uuid, '11111111-2222-3333-4444-555555555555');
  assert.equal(node.transport, 'ws');
  assert.equal(node.tls, true);
  assert.equal(node.directConnectable, false);
});

test('parses trojan link with default port 443', () => {
  const node = parseLink('trojan://secret-pass@example.com?type=ws&sni=example.com#Trojan%20Node');
  assert.equal(node.protocol, 'trojan');
  assert.equal(node.password, 'secret-pass');
  assert.equal(node.port, 443);
  assert.equal(node.tls, true);
  assert.equal(node.directConnectable, false);
});

test('parses vmess base64 JSON link', () => {
  const body = b64(
    JSON.stringify({
      v: '2',
      ps: 'VMess Node',
      add: 'vmess.example.com',
      port: '8443',
      id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      aid: '0',
      scy: 'auto',
      net: 'ws',
      host: 'vmess.example.com',
      path: '/ws',
      tls: 'tls',
    }),
  );
  const node = parseLink(`vmess://${body}`);
  assert.equal(node.protocol, 'vmess');
  assert.equal(node.name, 'VMess Node');
  assert.equal(node.server, 'vmess.example.com');
  assert.equal(node.port, 8443);
  assert.equal(node.transport, 'ws');
  assert.equal(node.tls, true);
});

test('parses ss SIP002 and legacy links', () => {
  const sip002 = parseLink(
    `ss://${b64('aes-256-gcm:ss-password')}@ss.example.com:8388#SS%20Node`,
  );
  assert.equal(sip002.protocol, 'ss');
  assert.equal(sip002.method, 'aes-256-gcm');
  assert.equal(sip002.password, 'ss-password');
  assert.equal(sip002.server, 'ss.example.com');
  assert.equal(sip002.port, 8388);
  assert.equal(sip002.name, 'SS Node');

  const legacy = parseLink(`ss://${b64('chacha20-ietf-poly1305:pw@legacy.example.com:1080')}#Legacy`);
  assert.equal(legacy.method, 'chacha20-ietf-poly1305');
  assert.equal(legacy.server, 'legacy.example.com');
  assert.equal(legacy.port, 1080);
});

test('parses hysteria2 (and hy2 alias) and tuic links', () => {
  const hy2 = parseLink('hysteria2://hy-pass@hy.example.com:443?sni=hy.example.com#HY2');
  assert.equal(hy2.protocol, 'hysteria2');
  assert.equal(hy2.password, 'hy-pass');
  assert.equal(hy2.directConnectable, false);

  const alias = parseLink('hy2://hy-pass@hy.example.com#HY2%20alias');
  assert.equal(alias.protocol, 'hysteria2');
  assert.equal(alias.port, 443);

  const tuic = parseLink(
    'tuic://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee:tuic-pass@tuic.example.com:443?sni=tuic.example.com#TUIC',
  );
  assert.equal(tuic.protocol, 'tuic');
  assert.equal(tuic.uuid, 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
  assert.equal(tuic.password, 'tuic-pass');
});

test('parses http/https/socks5/socks direct proxy links', () => {
  const http = parseLink('http://proxy.example.com:8080#HTTP%20Proxy');
  assert.equal(http.protocol, 'http');
  assert.equal(http.port, 8080);
  assert.equal(http.directConnectable, true);
  assert.equal(http.username, null);

  const https = parseLink('https://user:p%40ss@secure.example.com#HTTPS%20Proxy');
  assert.equal(https.protocol, 'https');
  assert.equal(https.port, 443); // default
  assert.equal(https.username, 'user');
  assert.equal(https.password, 'p@ss');
  assert.equal(https.directConnectable, true);

  const socks5 = parseLink('socks5://127.0.0.1:1080#Local%20SOCKS');
  assert.equal(socks5.protocol, 'socks5');
  assert.equal(socks5.port, 1080);
  assert.equal(socks5.directConnectable, true);

  const socks = parseLink('socks://socks.example.com#SOCKS%20alias');
  assert.equal(socks.protocol, 'socks5'); // normalised to Chrome scheme name
  assert.equal(socks.port, 1080); // default
});

test('rejects malformed and unsupported links', () => {
  assert.equal(parseLink(''), null);
  assert.equal(parseLink('not a link'), null);
  assert.equal(parseLink('ftp://example.com:21'), null);
  assert.equal(parseLink('vless://@example.com:443'), null); // no uuid
  assert.equal(parseLink('vmess://!!!not-base64-json!!!'), null);
});

test('parses plain subscription list, skipping junk lines', () => {
  const body = [
    'vless://11111111-2222-3333-4444-555555555555@a.example.com:443?security=tls&type=ws#A',
    '',
    'some junk line',
    'socks5://b.example.com:1080#B',
  ].join('\n');
  const { nodes, format } = parseSubscription(body, 'sub-1');
  assert.equal(format, 'plain');
  assert.equal(nodes.length, 2);
  assert.equal(nodes[0].subscriptionId, 'sub-1');
  assert.equal(nodes[1].directConnectable, true);
});

test('parses base64 subscription (Worker default format)', () => {
  const links = [
    'trojan://pw@a.example.com:443#Trojan A',
    'http://proxy.example.com:3128#HTTP B',
  ].join('\n');
  const { nodes, format } = parseSubscription(b64(links));
  assert.equal(format, 'base64');
  assert.equal(nodes.length, 2);
  assert.equal(nodes[0].name, 'Trojan A');
  assert.equal(nodes[1].protocol, 'http');
});

test('parses base64url subscription without padding', () => {
  const links = 'socks5://b.example.com:1080#Node B';
  const encoded = Buffer.from(links, 'utf8').toString('base64url');
  const { nodes, format } = parseSubscription(encoded);
  assert.equal(format, 'base64');
  assert.equal(nodes.length, 1);
});

test('unknown subscription body yields no nodes', () => {
  assert.deepEqual(parseSubscription(''), { nodes: [], format: 'unknown' });
  assert.deepEqual(parseSubscription('hello world'), { nodes: [], format: 'unknown' });
});

test('dedupeNodes drops exact duplicates, keeps order', () => {
  const a = parseLink('socks5://b.example.com:1080#B');
  const aAgain = parseLink('socks5://b.example.com:1080#B renamed');
  const c = parseLink('http://c.example.com:8080#C');
  const out = dedupeNodes([a, aAgain, c]);
  assert.equal(out.length, 2);
  assert.equal(out[0].name, 'B');
  assert.equal(out[1].name, 'C');
});

test('protocolLabel covers every protocol', () => {
  assert.equal(protocolLabel('vless'), 'VLESS');
  assert.equal(protocolLabel('ss'), 'Shadowsocks');
  assert.equal(protocolLabel('socks5'), 'SOCKS5');
});
