// Solo VPN extension — pure chrome.proxy config generation.
// No chrome.* calls here: this module is imported by the extension pages
// and by the Node tests (extension/test/*.test.js).
//
// Honest architecture: a Chrome extension cannot speak VLESS/Trojan/etc.
// and cannot do TUN. chrome.proxy only points Chrome at an HTTP/SOCKS
// proxy, so there are exactly two connect modes:
//   1. "desktop" — SOCKS5 to the Solo VPN desktop app's sing-box mixed
//      inbound (default 127.0.0.1:2080). The desktop app does the real
//      VPN work and owns node selection; the extension only routes
//      Chrome's traffic into it.
//   2. "direct"  — an http/https/socks5 proxy node from a subscription or
//      manual import, used directly as Chrome's fixed proxy server.

/** Default local mixed-inbound port of the Solo VPN desktop app. */
export const DEFAULT_LOCAL_PORT = 2080;
export const LOCAL_HOST = '127.0.0.1';

/**
 * Default bypass list (chrome.proxy bypassList patterns): local and
 * private destinations must never be sent into the proxy. "<local>"
 * matches plain hostnames without dots; CIDR entries cover private and
 * link-local IPv4 ranges; ::1 / fc00::/7 / fe80::/10 cover IPv6 local.
 */
export const DEFAULT_BYPASS_LIST = [
  '<local>',
  'localhost',
  '127.0.0.1',
  '::1',
  '*.local',
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '169.254.0.0/16',
  'fc00::/7',
  'fe80::/10',
];

/** Normalise one user-entered bypass entry; returns null if unusable. */
export function normalizeBypassEntry(entry) {
  let t = String(entry ?? '').trim().toLowerCase();
  if (!t) return null;
  t = t.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); // strip scheme
  t = t.split('/')[0].split(':')[0].trim(); // strip path and port
  // A CIDR entry keeps its prefix: re-check the original for "a.b.c.d/nn".
  const cidr = String(entry).trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (cidr) return `${cidr[1]}/${cidr[2]}`;
  if (!t || /\s/.test(t)) return null;
  return t;
}

/**
 * Merge the default bypass list with user extras (array or newline/comma
 * separated text). Duplicates removed, order stable (defaults first).
 */
export function buildBypassList(extra) {
  const extras = Array.isArray(extra)
    ? extra
    : String(extra ?? '').split(/[\n,]+/);
  const out = [];
  const seen = new Set();
  for (const entry of [...DEFAULT_BYPASS_LIST, ...extras]) {
    const normalized = DEFAULT_BYPASS_LIST.includes(entry)
      ? entry
      : normalizeBypassEntry(entry);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

export function isValidPort(port) {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

/**
 * Build the value for chrome.proxy.settings.set({ value, scope: 'regular' })
 * in fixed_servers mode. scheme is a Chrome ProxyServer scheme:
 * 'http' | 'https' | 'socks4' | 'socks5'.
 */
export function buildFixedServersConfig({ scheme, host, port, bypassList }) {
  if (!['http', 'https', 'socks4', 'socks5'].includes(scheme)) {
    throw new Error(`Unsupported proxy scheme: ${scheme}`);
  }
  if (!host || typeof host !== 'string') throw new Error('Proxy host is required');
  if (!isValidPort(port)) throw new Error(`Invalid proxy port: ${port}`);
  return {
    mode: 'fixed_servers',
    rules: {
      singleProxy: { scheme, host, port },
      bypassList: buildBypassList(bypassList),
    },
  };
}

/** Mode 1: route Chrome into the desktop app's local mixed inbound. */
export function buildDesktopConfig({ port = DEFAULT_LOCAL_PORT, extraBypass } = {}) {
  return buildFixedServersConfig({
    scheme: 'socks5',
    host: LOCAL_HOST,
    port,
    bypassList: extraBypass,
  });
}

/**
 * Mode 2: use an http/https/socks5 node directly. Throws for protocols
 * Chrome cannot speak (vless/vmess/trojan/ss/hysteria2/tuic) — those need
 * the desktop app; never pretend otherwise.
 */
export function buildDirectConfig(node, { extraBypass } = {}) {
  if (!node || !['http', 'https', 'socks5'].includes(node.protocol)) {
    throw new Error(
      `Node protocol "${node?.protocol}" cannot be used directly by Chrome; ` +
        'it needs the Solo VPN desktop app.',
    );
  }
  return buildFixedServersConfig({
    scheme: node.protocol,
    host: node.server,
    port: node.port,
    bypassList: extraBypass,
  });
}

/** Config for disconnect: hand proxy control back to Chrome/system. */
export function buildDirectModeConfig() {
  return { mode: 'direct' };
}

/**
 * Summarise a value read back from chrome.proxy.settings.get so the UI can
 * show the real state instead of assuming its own last write succeeded.
 */
export function summarizeProxyValue(value) {
  if (!value || typeof value !== 'object') {
    return { mode: 'unknown', scheme: null, host: null, port: null, bypassList: [] };
  }
  const single = value.rules?.singleProxy || null;
  return {
    mode: value.mode || 'unknown',
    scheme: single?.scheme || null,
    host: single?.host || null,
    port: single?.port || null,
    bypassList: Array.isArray(value.rules?.bypassList) ? value.rules.bypassList : [],
  };
}

/**
 * Does a read-back proxy value match the connection this extension asked
 * for? Used to label status honestly (e.g. another extension or a policy
 * may have taken over after we set the proxy).
 */
export function proxyMatchesConnection(value, connection) {
  if (!connection) return false;
  const summary = summarizeProxyValue(value);
  return (
    summary.mode === 'fixed_servers' &&
    summary.scheme === connection.scheme &&
    summary.host === connection.host &&
    summary.port === connection.port
  );
}
