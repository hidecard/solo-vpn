// Subscription generation: node list construction plus the three
// output formats (base64 link list, Clash YAML, sing-box JSON).
// Everything here is a pure function of its config argument.

import { encodeBase64Text, isValidUuid } from './util.js';

export const DEFAULT_PORTS = '443,8443,2053,2083,2087,2096';

/** Normalise the WebSocket path: leading slash, no query string. */
export function normalizeWsPath(value) {
  let path = typeof value === 'string' && value.trim() !== '' ? value.trim() : '/';
  path = path.split('?')[0];
  if (!path.startsWith('/')) path = `/${path}`;
  return path;
}

/** The path clients dial, including the early-data marker. */
export function wsPathWithEarlyData(wsPath) {
  return normalizeWsPath(wsPath); // no early-data: sing-box sends header as first WS message
}

/** Parse PREFERRED_HOSTS (comma-separated). Falls back to [hostname]. */
export function parsePreferredHosts(value, hostname) {
  const hosts = String(value ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter((host) => host !== '');
  const unique = [...new Set(hosts)];
  return unique.length > 0 ? unique : [hostname];
}

/** Parse PORTS (comma-separated). Falls back to the default CF ports. */
export function parsePorts(value) {
  const ports = String(value ?? '')
    .split(',')
    .map((port) => Number.parseInt(port.trim(), 10))
    .filter((port) => Number.isInteger(port) && port >= 1 && port <= 65535);
  const unique = [...new Set(ports)];
  if (unique.length > 0) return unique;
  return DEFAULT_PORTS.split(',').map((port) => Number.parseInt(port, 10));
}

/**
 * Build the node list: every preferred host × every port, once for
 * VLESS (when a valid UUID is configured) and once for Trojan (when a
 * password is configured).
 *
 * config: { hostname, uuid, trojanPassword, preferredHosts, ports, wsPath }
 *   preferredHosts / ports may be arrays or comma-separated strings.
 * Each node: { protocol, name, server, port, uuid?, password?,
 *              sni, hostHeader, wsPath }
 */
export function buildNodes(config) {
  const hostname = config.hostname;
  const hosts = Array.isArray(config.preferredHosts)
    ? config.preferredHosts
    : parsePreferredHosts(config.preferredHosts, hostname);
  const ports = Array.isArray(config.ports) ? config.ports : parsePorts(config.ports);
  const wsPath = wsPathWithEarlyData(config.wsPath);
  const nodes = [];

  for (const server of hosts) {
    for (const port of ports) {
      if (isValidUuid(config.uuid ?? '')) {
        nodes.push({
          protocol: 'vless',
          name: `Solo VPN CF ${server}:${port}`,
          server,
          port,
          uuid: config.uuid.trim(),
          sni: config.sniHost?.trim() || hostname,
          hostHeader: hostname,
          wsPath,
        });
      }
      if (config.trojanPassword) {
        nodes.push({
          protocol: 'trojan',
          name: `Solo VPN Trojan CF ${server}:${port}`,
          server,
          port,
          password: config.trojanPassword,
          sni: config.sniHost?.trim() || hostname,
          hostHeader: hostname,
          wsPath,
        });
      }
    }
  }
  return nodes;
}

function authorityHost(server) {
  // IPv6 literals need brackets in a URI authority.
  return server.includes(':') && !server.startsWith('[') ? `[${server}]` : server;
}

/** One share link (vless:// or trojan://) for a node. */
export function nodeToLink(node) {
  const params = new URLSearchParams();
  if (node.protocol === 'vless') params.set('encryption', 'none');
  params.set('security', 'tls');
  params.set('sni', node.sni);
  params.set('host', node.hostHeader);
  params.set('type', 'ws');
  params.set('path', node.wsPath);
  params.set('fp', 'chrome');
  const credential =
    node.protocol === 'vless' ? node.uuid : encodeURIComponent(node.password);
  const fragment = encodeURIComponent(node.name);
  return `${node.protocol}://${credential}@${authorityHost(node.server)}:${node.port}?${params.toString()}#${fragment}`;
}

export function buildLinks(config) {
  return buildNodes(config).map(nodeToLink);
}

/** Default subscription body: base64 of the newline-joined links. */
export function buildBase64Subscription(config) {
  return encodeBase64Text(buildLinks(config).join('\n'));
}

// --- Clash YAML -------------------------------------------------------

function yamlString(value) {
  // JSON string syntax is valid YAML double-quoted scalar syntax.
  return JSON.stringify(String(value));
}

function clashProxyLines(node) {
  const lines = [
    `  - name: ${yamlString(node.name)}`,
    `    type: ${node.protocol}`,
    `    server: ${yamlString(node.server)}`,
    `    port: ${node.port}`,
  ];
  if (node.protocol === 'vless') {
    lines.push(`    uuid: ${yamlString(node.uuid)}`);
  } else {
    lines.push(`    password: ${yamlString(node.password)}`);
  }
  lines.push(
    '    network: ws',
    '    tls: true',
    '    udp: false',
    `    servername: ${yamlString(node.sni)}`,
    '    client-fingerprint: chrome',
    '    ws-opts:',
    `      path: ${yamlString(node.wsPath)}`,
    '      headers:',
    `        Host: ${yamlString(node.hostHeader)}`,
  );
  return lines;
}

export function buildClashYaml(config) {
  const nodes = buildNodes(config);
  const lines = ['proxies:'];
  if (nodes.length === 0) lines[0] = 'proxies: []';
  for (const node of nodes) lines.push(...clashProxyLines(node));
  lines.push(
    'proxy-groups:',
    '  - name: "Solo VPN"',
    '    type: select',
    '    proxies:',
  );
  for (const node of nodes) lines.push(`      - ${yamlString(node.name)}`);
  lines.push('      - DIRECT', 'rules:', '  - MATCH,Solo VPN', '');
  return lines.join('\n');
}

// --- sing-box JSON ----------------------------------------------------

function singBoxOutbound(node) {
  const outbound = {
    type: node.protocol,
    tag: node.name,
    server: node.server,
    server_port: node.port,
  };
  if (node.protocol === 'vless') {
    outbound.uuid = node.uuid;
  } else {
    outbound.password = node.password;
  }
  outbound.tls = {
    enabled: true,
    server_name: node.sni,
    utls: { enabled: true, fingerprint: 'chrome' },
  };
  outbound.transport = {
    type: 'ws',
    path: node.wsPath,
    headers: { Host: node.hostHeader },
  };
  return outbound;
}

export function buildSingBoxConfig(config) {
  const nodes = buildNodes(config);
  return {
    log: { level: 'info' },
    outbounds: [
      {
        type: 'selector',
        tag: 'Solo VPN',
        outbounds: [...nodes.map((node) => node.name), 'direct'],
      },
      ...nodes.map(singBoxOutbound),
      { type: 'direct', tag: 'direct' },
    ],
    route: { final: 'Solo VPN' },
  };
}

export function buildSingBoxJson(config) {
  return JSON.stringify(buildSingBoxConfig(config), null, 2);
}
