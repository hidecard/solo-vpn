import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_BYPASS_LIST,
  buildBypassList,
  buildDesktopConfig,
  buildDirectConfig,
  buildDirectModeConfig,
  buildFixedServersConfig,
  isValidPort,
  normalizeBypassEntry,
  proxyMatchesConnection,
  summarizeProxyValue,
} from '../lib/proxyconfig.js';
import { parseLink } from '../lib/parse.js';

test('desktop config is fixed_servers SOCKS5 to 127.0.0.1:2080 by default', () => {
  const config = buildDesktopConfig();
  assert.equal(config.mode, 'fixed_servers');
  assert.deepEqual(config.rules.singleProxy, {
    scheme: 'socks5',
    host: '127.0.0.1',
    port: 2080,
  });
});

test('desktop config honours a custom local port', () => {
  const config = buildDesktopConfig({ port: 10808 });
  assert.equal(config.rules.singleProxy.port, 10808);
  assert.equal(config.rules.singleProxy.host, '127.0.0.1');
});

test('direct config uses the node scheme/host/port', () => {
  const node = parseLink('http://proxy.example.com:8080#P');
  const config = buildDirectConfig(node);
  assert.deepEqual(config.rules.singleProxy, {
    scheme: 'http',
    host: 'proxy.example.com',
    port: 8080,
  });

  const socks = parseLink('socks5://socks.example.com:1080#S');
  assert.equal(buildDirectConfig(socks).rules.singleProxy.scheme, 'socks5');
});

test('direct config refuses protocols Chrome cannot speak', () => {
  for (const link of [
    'vless://11111111-2222-3333-4444-555555555555@a.example.com:443#A',
    'trojan://pw@a.example.com:443#A',
    'hysteria2://pw@a.example.com:443#A',
  ]) {
    assert.throws(() => buildDirectConfig(parseLink(link)), /desktop app/);
  }
});

test('fixed_servers config validates scheme, host and port', () => {
  assert.throws(
    () => buildFixedServersConfig({ scheme: 'vless', host: 'a.example.com', port: 443 }),
    /Unsupported proxy scheme/,
  );
  assert.throws(
    () => buildFixedServersConfig({ scheme: 'http', host: '', port: 8080 }),
    /host is required/,
  );
  assert.throws(
    () => buildFixedServersConfig({ scheme: 'http', host: 'a.example.com', port: 0 }),
    /Invalid proxy port/,
  );
  assert.throws(
    () => buildFixedServersConfig({ scheme: 'http', host: 'a.example.com', port: 70000 }),
    /Invalid proxy port/,
  );
});

test('bypass list always covers localhost and private ranges', () => {
  const list = buildBypassList();
  for (const entry of [
    '<local>',
    'localhost',
    '127.0.0.1',
    '*.local',
    '10.0.0.0/8',
    '172.16.0.0/12',
    '192.168.0.0/16',
  ]) {
    assert.ok(list.includes(entry), `missing ${entry}`);
  }
  assert.deepEqual(list, DEFAULT_BYPASS_LIST);
});

test('bypass list merges and normalises user extras', () => {
  const list = buildBypassList('Example.COM\nhttps://foo.example.org/path\n*.bar.example.net, localhost');
  assert.ok(list.includes('example.com'));
  assert.ok(list.includes('foo.example.org'));
  assert.ok(list.includes('*.bar.example.net'));
  // localhost already a default: no duplicate
  assert.equal(list.filter((e) => e === 'localhost').length, 1);
});

test('normalizeBypassEntry strips scheme/path/port, keeps CIDR', () => {
  assert.equal(normalizeBypassEntry('https://Example.com:8443/x'), 'example.com');
  assert.equal(normalizeBypassEntry('203.0.113.0/24'), '203.0.113.0/24');
  assert.equal(normalizeBypassEntry('  '), null);
  assert.equal(normalizeBypassEntry('not a domain'), null);
});

test('disconnect config is direct mode', () => {
  assert.deepEqual(buildDirectModeConfig(), { mode: 'direct' });
});

test('summarizeProxyValue reads back fixed_servers and direct values', () => {
  const summary = summarizeProxyValue(buildDesktopConfig({ port: 2080 }));
  assert.equal(summary.mode, 'fixed_servers');
  assert.equal(summary.scheme, 'socks5');
  assert.equal(summary.host, '127.0.0.1');
  assert.equal(summary.port, 2080);
  assert.ok(summary.bypassList.includes('localhost'));

  const direct = summarizeProxyValue({ mode: 'direct' });
  assert.equal(direct.mode, 'direct');
  assert.equal(direct.host, null);

  assert.equal(summarizeProxyValue(null).mode, 'unknown');
  assert.equal(summarizeProxyValue(undefined).mode, 'unknown');
});

test('proxyMatchesConnection only matches our exact connection', () => {
  const value = buildDesktopConfig({ port: 2080 });
  const connection = { mode: 'desktop', scheme: 'socks5', host: '127.0.0.1', port: 2080 };
  assert.equal(proxyMatchesConnection(value, connection), true);
  assert.equal(proxyMatchesConnection(value, { ...connection, port: 1080 }), false);
  assert.equal(proxyMatchesConnection({ mode: 'direct' }, connection), false);
  assert.equal(proxyMatchesConnection(value, null), false);
});

test('isValidPort bounds', () => {
  assert.equal(isValidPort(1), true);
  assert.equal(isValidPort(65535), true);
  assert.equal(isValidPort(0), false);
  assert.equal(isValidPort(65536), false);
  assert.equal(isValidPort(2080.5), false);
  assert.equal(isValidPort('2080'), false);
});
