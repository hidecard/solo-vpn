import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildBase64Subscription,
  buildClashYaml,
  buildLinks,
  buildNodes,
  buildSingBoxConfig,
} from '../src/subscription.js';

const BASE = {
  hostname: 'solo-vpn.example.workers.dev',
  uuid: '11111111-2222-4333-8444-555555555555',
  trojanPassword: '',
  preferredHosts: '',
  ports: '',
  wsPath: '/',
};

test('default nodes: own hostname × 6 default ports, VLESS only', () => {
  const nodes = buildNodes(BASE);
  assert.equal(nodes.length, 6);
  assert.ok(nodes.every((node) => node.server === BASE.hostname));
  assert.deepEqual(
    nodes.map((node) => node.port),
    [443, 8443, 2053, 2083, 2087, 2096],
  );
  assert.equal(nodes[0].name, `Solo VPN CF ${BASE.hostname}:443`);
});

test('preferred hosts × ports count, with Trojan doubling the list', () => {
  const nodes = buildNodes({
    ...BASE,
    trojanPassword: 'secret',
    preferredHosts: '203.0.113.10, preferred.example.com',
    ports: '443,8443',
  });
  // 2 hosts × 2 ports × 2 protocols
  assert.equal(nodes.length, 8);
  assert.equal(nodes.filter((n) => n.protocol === 'vless').length, 4);
  assert.equal(nodes.filter((n) => n.protocol === 'trojan').length, 4);
});

test('no valid UUID and no Trojan password means no nodes (no open proxy)', () => {
  assert.equal(buildNodes({ ...BASE, uuid: '' }).length, 0);
  assert.equal(buildNodes({ ...BASE, uuid: 'junk' }).length, 0);
});

test('base64 subscription decodes to links with expected fields', () => {
  const decoded = Buffer.from(buildBase64Subscription(BASE), 'base64').toString('utf8');
  const links = decoded.split('\n');
  assert.equal(links.length, 6);
  const first = new URL(links[0]);
  assert.equal(first.protocol, 'vless:');
  assert.equal(first.username, BASE.uuid);
  assert.equal(first.hostname, BASE.hostname);
  assert.equal(first.port, '443');
  assert.equal(first.searchParams.get('encryption'), 'none');
  assert.equal(first.searchParams.get('security'), 'tls');
  assert.equal(first.searchParams.get('sni'), BASE.hostname);
  assert.equal(first.searchParams.get('host'), BASE.hostname);
  assert.equal(first.searchParams.get('type'), 'ws');
  assert.equal(first.searchParams.get('path'), '/?ed=2048');
  assert.equal(first.searchParams.get('fp'), 'chrome');
  assert.equal(decodeURIComponent(first.hash.slice(1)), `Solo VPN CF ${BASE.hostname}:443`);
});

test('trojan link carries password, sni and ws path', () => {
  const links = buildLinks({ ...BASE, trojanPassword: 'p@ss word', ports: '443' });
  const trojan = links.find((link) => link.startsWith('trojan://'));
  const url = new URL(trojan);
  assert.equal(decodeURIComponent(url.username), 'p@ss word');
  assert.equal(url.searchParams.get('security'), 'tls');
  assert.equal(url.searchParams.get('sni'), BASE.hostname);
  assert.equal(url.searchParams.get('type'), 'ws');
  assert.equal(url.searchParams.get('path'), '/?ed=2048');
});

test('custom WS_PATH is reflected in links with early data', () => {
  const [link] = buildLinks({ ...BASE, wsPath: '/tunnel', ports: '443' });
  assert.equal(new URL(link).searchParams.get('path'), '/tunnel?ed=2048');
});

test('Clash YAML has proxies, ws-opts, group and MATCH rule', () => {
  const yaml = buildClashYaml({ ...BASE, trojanPassword: 'secret', ports: '443' });
  assert.match(yaml, /^proxies:/m);
  assert.match(yaml, /type: vless/);
  assert.match(yaml, /type: trojan/);
  assert.match(yaml, new RegExp(`uuid: "${BASE.uuid}"`));
  assert.match(yaml, /password: "secret"/);
  assert.match(yaml, /network: ws/);
  assert.match(yaml, /tls: true/);
  assert.match(yaml, new RegExp(`servername: "${BASE.hostname.replaceAll('.', '\\.')}"`));
  assert.match(yaml, /ws-opts:/);
  assert.match(yaml, /path: "\/\?ed=2048"/);
  assert.match(yaml, /proxy-groups:/);
  assert.match(yaml, /type: select/);
  assert.match(yaml, /- MATCH,Solo VPN/);
});

test('sing-box JSON has selector plus vless/trojan outbounds with tls+ws', () => {
  const config = buildSingBoxConfig({ ...BASE, trojanPassword: 'secret', ports: '443' });
  const [selector, vless, trojan, direct] = config.outbounds;
  assert.equal(selector.type, 'selector');
  assert.equal(selector.tag, 'Solo VPN');
  assert.deepEqual(selector.outbounds, [vless.tag, trojan.tag, 'direct']);
  assert.equal(vless.type, 'vless');
  assert.equal(vless.uuid, BASE.uuid);
  assert.equal(vless.server_port, 443);
  assert.equal(vless.tls.enabled, true);
  assert.equal(vless.tls.server_name, BASE.hostname);
  assert.equal(vless.transport.type, 'ws');
  assert.equal(vless.transport.path, '/?ed=2048');
  assert.equal(vless.transport.headers.Host, BASE.hostname);
  assert.equal(trojan.type, 'trojan');
  assert.equal(trojan.password, 'secret');
  assert.equal(direct.type, 'direct');
  assert.equal(config.route.final, 'Solo VPN');
});
