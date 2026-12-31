// Solo VPN extension — pure link / subscription parsing.
// No chrome.* calls here: this module is imported by the extension pages
// and by the Node tests (extension/test/*.test.js).
//
// Parsing semantics mirror the Flutter app's pure-Dart logic package
// (packages/solo_vpn_logic/lib/src/link_parser.dart and
// subscription_parser.dart): same protocols, same default ports, same
// base64/plain subscription detection. The extension additionally parses
// http://, https://, socks5:// and socks:// proxy links, because those are
// the only node types Chrome itself can connect to (see proxyconfig.js).

/** Protocols Chrome can use directly through chrome.proxy fixed_servers. */
export const DIRECT_PROTOCOLS = new Set(['http', 'https', 'socks5']);

/** Protocols that need the Solo VPN desktop app (sing-box core). */
export const DESKTOP_PROTOCOLS = new Set([
  'vless',
  'vmess',
  'trojan',
  'ss',
  'hysteria2',
  'tuic',
]);

const LINK_RE =
  /^(vless|vmess|trojan|ss|hysteria2|hy2|tuic|https?|socks5|socks):\/\//i;

export function looksLikeLink(s) {
  return LINK_RE.test(String(s).trim());
}

/** Decode base64 / base64url (padding optional) to a UTF-8 string. */
export function base64DecodeToString(input) {
  let t = String(input).trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4 !== 0) t += '=';
  const binary = atob(t); // available in Chrome and Node >= 16
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

function tryBase64Decode(input) {
  try {
    return base64DecodeToString(input);
  } catch {
    return null;
  }
}

function truthy(v) {
  return v === '1' || (typeof v === 'string' && v.toLowerCase() === 'true');
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function fragmentName(url, fallback) {
  if (!url.hash) return fallback;
  const name = safeDecode(url.hash.slice(1)).trim();
  return name || fallback;
}

function portOf(url, fallback) {
  const p = Number.parseInt(url.port, 10);
  return Number.isInteger(p) && p > 0 && p <= 65535 ? p : fallback;
}

/** Small stable id for a node (names can repeat, so derive from identity). */
export function nodeId(node) {
  const identity = [
    node.protocol,
    node.server,
    node.port,
    node.uuid || node.password || node.username || '',
    node.path || '',
  ].join('|');
  let hash = 5381;
  for (let i = 0; i < identity.length; i++) {
    hash = ((hash << 5) + hash + identity.charCodeAt(i)) >>> 0;
  }
  return `${node.protocol}-${hash.toString(16)}`;
}

function finish(node, raw, subscriptionId) {
  if (!node.server) return null;
  node.rawLink = raw;
  node.subscriptionId = subscriptionId || null;
  node.directConnectable = DIRECT_PROTOCOLS.has(node.protocol);
  node.id = nodeId(node);
  return node;
}

function baseNode(protocol, name, server, port) {
  return {
    id: '',
    name,
    protocol,
    server,
    port,
    uuid: null,
    username: null,
    password: null,
    method: null,
    transport: 'tcp',
    host: null,
    path: null,
    tls: false,
    sni: null,
    insecure: false,
    rawLink: '',
    subscriptionId: null,
    directConnectable: false,
  };
}

/**
 * Parse one share/proxy link. Returns a node object, or null for
 * unsupported/malformed links (same contract as the Dart parseLink).
 */
export function parseLink(link, subscriptionId = null) {
  const raw = String(link ?? '').trim();
  if (!raw) return null;
  try {
    const lower = raw.toLowerCase();
    if (lower.startsWith('vmess://')) return parseVmess(raw, subscriptionId);
    if (lower.startsWith('ss://')) return parseSs(raw, subscriptionId);
    const url = new URL(raw);
    switch (url.protocol.replace(':', '').toLowerCase()) {
      case 'vless':
        return parseVless(url, raw, subscriptionId);
      case 'trojan':
        return parseTrojan(url, raw, subscriptionId);
      case 'hysteria2':
      case 'hy2':
        return parseHysteria2(url, raw, subscriptionId);
      case 'tuic':
        return parseTuic(url, raw, subscriptionId);
      case 'http':
      case 'https':
      case 'socks5':
      case 'socks':
        return parseDirectProxy(url, raw, subscriptionId);
      default:
        return null;
    }
  } catch {
    return null;
  }
}

function parseVless(url, raw, sub) {
  if (!url.hostname || !url.username) return null;
  const q = url.searchParams;
  const security = q.get('security') || 'none';
  const node = baseNode('vless', fragmentName(url, url.hostname), url.hostname, portOf(url, 443));
  node.uuid = safeDecode(url.username);
  node.transport = q.get('type') || 'tcp';
  node.host = q.get('host');
  node.path = q.get('path');
  node.tls = security === 'tls' || security === 'reality';
  node.sni = q.get('sni') || q.get('host');
  node.insecure = truthy(q.get('allowInsecure') || q.get('insecure'));
  return finish(node, raw, sub);
}

function parseTrojan(url, raw, sub) {
  if (!url.hostname || !url.username) return null;
  const q = url.searchParams;
  const node = baseNode('trojan', fragmentName(url, url.hostname), url.hostname, portOf(url, 443));
  node.password = safeDecode(url.username);
  node.transport = q.get('type') || 'tcp';
  node.host = q.get('host');
  node.path = q.get('path');
  node.tls = true;
  node.sni = q.get('sni') || q.get('peer') || url.hostname;
  node.insecure = truthy(q.get('allowInsecure') || q.get('insecure'));
  return finish(node, raw, sub);
}

function parseHysteria2(url, raw, sub) {
  if (!url.hostname) return null;
  const q = url.searchParams;
  const node = baseNode('hysteria2', fragmentName(url, url.hostname), url.hostname, portOf(url, 443));
  node.password = url.username ? safeDecode(url.username) : null;
  node.tls = true;
  node.sni = q.get('sni') || url.hostname;
  node.insecure = truthy(q.get('insecure') || q.get('allowInsecure'));
  return finish(node, raw, sub);
}

function parseTuic(url, raw, sub) {
  if (!url.hostname) return null;
  const q = url.searchParams;
  const node = baseNode('tuic', fragmentName(url, url.hostname), url.hostname, portOf(url, 443));
  node.uuid = url.username ? safeDecode(url.username) : null;
  node.password = url.password ? safeDecode(url.password) : null;
  node.tls = true;
  node.sni = q.get('sni') || url.hostname;
  node.insecure = truthy(q.get('allow_insecure') || q.get('insecure'));
  return finish(node, raw, sub);
}

function parseVmess(raw, sub) {
  const body = raw.slice('vmess://'.length).split('#')[0];
  const j = JSON.parse(base64DecodeToString(body));
  const s = (k) => (j[k] === undefined || j[k] === null ? '' : String(j[k]));
  if (!s('add')) return null;
  const node = baseNode(
    'vmess',
    s('ps') || s('add'),
    s('add'),
    Number.parseInt(s('port'), 10) || 443,
  );
  node.uuid = s('id') || null;
  node.method = s('scy') || 'auto';
  node.transport = s('net') || 'tcp';
  node.host = s('host') || null;
  node.path = s('path') || null;
  node.tls = s('tls') === 'tls';
  node.sni = s('sni') || s('host') || null;
  return finish(node, raw, sub);
}

function splitHostPort(s) {
  const t = s.replace(/\/$/, '');
  if (t.startsWith('[')) {
    const end = t.indexOf(']');
    if (end < 0) return null;
    const port = Number.parseInt(t.slice(end + 2), 10);
    return Number.isInteger(port) ? { host: t.slice(1, end), port } : null;
  }
  const c = t.lastIndexOf(':');
  if (c < 0) return null;
  const port = Number.parseInt(t.slice(c + 1), 10);
  return Number.isInteger(port) ? { host: t.slice(0, c), port } : null;
}

function parseSs(raw, sub) {
  let rest = raw.slice('ss://'.length);
  let name = null;
  const hash = rest.indexOf('#');
  if (hash >= 0) {
    name = safeDecode(rest.slice(hash + 1));
    rest = rest.slice(0, hash);
  }
  rest = rest.split('?')[0]; // plugin params not supported (same as app V1)
  let method;
  let password;
  let hostPort;
  if (rest.includes('@')) {
    // SIP002: base64(method:password)@host:port (userinfo may also be plain)
    const at = rest.lastIndexOf('@');
    let userinfo = rest.slice(0, at);
    hostPort = rest.slice(at + 1);
    if (!userinfo.includes(':')) {
      const decoded = tryBase64Decode(safeDecode(userinfo));
      if (decoded !== null) userinfo = decoded;
    } else {
      userinfo = safeDecode(userinfo);
    }
    const c = userinfo.indexOf(':');
    if (c < 0) return null;
    method = userinfo.slice(0, c);
    password = userinfo.slice(c + 1);
  } else {
    // Legacy: base64(method:password@host:port)
    const decoded = base64DecodeToString(rest);
    const at = decoded.lastIndexOf('@');
    if (at < 0) return null;
    const cred = decoded.slice(0, at);
    const c = cred.indexOf(':');
    if (c < 0) return null;
    method = cred.slice(0, c);
    password = cred.slice(c + 1);
    hostPort = decoded.slice(at + 1);
  }
  const hp = splitHostPort(hostPort);
  if (!hp) return null;
  const node = baseNode('ss', name || hp.host, hp.host, hp.port);
  node.method = method;
  node.password = password;
  return finish(node, raw, sub);
}

/**
 * http://, https://, socks5://, socks:// proxy links — the only nodes the
 * extension can connect to without the desktop app. socks:// is normalised
 * to socks5 (Chrome's fixed_servers scheme name). Default ports follow the
 * usual conventions: http 80, https 443, socks5 1080.
 */
function parseDirectProxy(url, raw, sub) {
  if (!url.hostname) return null;
  const scheme = url.protocol.replace(':', '').toLowerCase();
  const protocol = scheme === 'socks' ? 'socks5' : scheme;
  const defaultPort = protocol === 'https' ? 443 : protocol === 'socks5' ? 1080 : 80;
  const node = baseNode(
    protocol,
    fragmentName(url, url.hostname),
    url.hostname,
    portOf(url, defaultPort),
  );
  node.username = url.username ? safeDecode(url.username) : null;
  node.password = url.password ? safeDecode(url.password) : null;
  node.tls = protocol === 'https';
  return finish(node, raw, sub);
}

function parseLinkLines(text, sub) {
  return text
    .split(/\r?\n/)
    .map((line) => parseLink(line, sub))
    .filter((n) => n !== null);
}

/**
 * Parse a subscription body (or pasted text): plain link list, or a
 * base64-encoded link list (the Solo VPN Worker default format).
 * Returns { nodes, format } where format is 'plain' | 'base64' | 'unknown'.
 * Clash YAML / sing-box JSON bodies are intentionally not parsed here —
 * use the Worker's default base64 format for the extension.
 */
export function parseSubscription(body, subscriptionId = null) {
  const text = String(body ?? '').trim();
  if (!text) return { nodes: [], format: 'unknown' };
  if (text.split(/\r?\n/).some(looksLikeLink)) {
    return { nodes: dedupeNodes(parseLinkLines(text, subscriptionId)), format: 'plain' };
  }
  const decoded = tryBase64Decode(text);
  if (decoded !== null && decoded.split(/\r?\n/).some(looksLikeLink)) {
    return { nodes: dedupeNodes(parseLinkLines(decoded, subscriptionId)), format: 'base64' };
  }
  return { nodes: [], format: 'unknown' };
}

/** Drop exact duplicates (same id), keeping first occurrence order. */
export function dedupeNodes(nodes) {
  const seen = new Set();
  const out = [];
  for (const node of nodes) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    out.push(node);
  }
  return out;
}

/** Display label for a protocol badge. */
export function protocolLabel(protocol) {
  switch (protocol) {
    case 'vless': return 'VLESS';
    case 'vmess': return 'VMess';
    case 'trojan': return 'Trojan';
    case 'ss': return 'Shadowsocks';
    case 'hysteria2': return 'Hysteria2';
    case 'tuic': return 'TUIC';
    case 'http': return 'HTTP';
    case 'https': return 'HTTPS';
    case 'socks5': return 'SOCKS5';
    default: return String(protocol).toUpperCase();
  }
}
