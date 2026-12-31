// Solo VPN extension — chrome.* helpers shared by popup, options and the
// background service worker. Pure logic lives in lib/ (parse.js,
// proxyconfig.js, i18n.js) so it can be unit-tested under Node.
//
// Storage layout (chrome.storage.local only, nothing leaves the browser
// except subscription downloads the user asked for):
//   settings:      { lang, localPort, healthUrl, extraBypass, autoUpdateHours }
//   subscriptions: [{ id, name, url, updatedAt, error }]
//   nodes:         [node, ...]   (subscriptionId set, or 'manual')
//   selectedNodeId, favourites: [nodeId, ...]
//   connection:    { mode: 'desktop'|'direct', scheme, host, port,
//                    nodeId, nodeName, connectedAt } | null

import { parseSubscription, dedupeNodes } from './lib/parse.js';
import {
  buildDesktopConfig,
  buildDirectConfig,
  DEFAULT_LOCAL_PORT,
} from './lib/proxyconfig.js';
import { DEFAULT_LANG } from './lib/i18n.js';

export const MANUAL_SUB_ID = 'manual';
export const AUTO_UPDATE_ALARM = 'solo-vpn-subscription-auto-update';

export const DEFAULT_SETTINGS = {
  lang: DEFAULT_LANG,
  localPort: DEFAULT_LOCAL_PORT,
  healthUrl: `http://127.0.0.1:${DEFAULT_LOCAL_PORT}/`,
  extraBypass: '',
  autoUpdateHours: 24,
};

export async function loadState() {
  const data = await chrome.storage.local.get([
    'settings',
    'subscriptions',
    'nodes',
    'selectedNodeId',
    'favourites',
    'connection',
  ]);
  return {
    settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
    subscriptions: data.subscriptions || [],
    nodes: data.nodes || [],
    selectedNodeId: data.selectedNodeId || null,
    favourites: data.favourites || [],
    connection: data.connection || null,
  };
}

export async function saveSettings(settings) {
  await chrome.storage.local.set({ settings });
}

/** Origin pattern for chrome.permissions, e.g. https://example.com/* */
export function originPatternFor(url) {
  const u = new URL(url);
  return `${u.protocol}//${u.hostname}/*`;
}

/**
 * Ask for host permission for one subscription origin. Must be called from
 * a user gesture (options page button). Returns true if granted.
 */
export async function requestHostPermission(url) {
  const origins = [originPatternFor(url)];
  if (await chrome.permissions.contains({ origins })) return true;
  return chrome.permissions.request({ origins });
}

export async function hasHostPermission(url) {
  try {
    return await chrome.permissions.contains({ origins: [originPatternFor(url)] });
  } catch {
    return false;
  }
}

/**
 * Download one subscription and replace its nodes. Throws on network/HTTP
 * errors or when the body contains no readable links; the caller records
 * the error on the subscription instead of silently keeping stale nodes
 * labelled as fresh.
 */
export async function fetchSubscriptionNodes(sub) {
  const response = await fetch(sub.url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.text();
  const { nodes, format } = parseSubscription(body, sub.id);
  if (nodes.length === 0) {
    throw new Error('No readable nodes in subscription (expected base64 or plain link list)');
  }
  return { nodes, format };
}

/** Update one subscription in storage; returns { count } or throws. */
export async function updateSubscription(subId) {
  const state = await loadState();
  const sub = state.subscriptions.find((s) => s.id === subId);
  if (!sub) throw new Error('Subscription not found');
  try {
    const { nodes } = await fetchSubscriptionNodes(sub);
    const others = state.nodes.filter((n) => n.subscriptionId !== subId);
    const subscriptions = state.subscriptions.map((s) =>
      s.id === subId ? { ...s, updatedAt: Date.now(), error: null } : s,
    );
    await chrome.storage.local.set({
      nodes: dedupeNodes([...others, ...nodes]),
      subscriptions,
    });
    return { count: nodes.length };
  } catch (err) {
    const subscriptions = state.subscriptions.map((s) =>
      s.id === subId ? { ...s, error: String(err?.message || err) } : s,
    );
    await chrome.storage.local.set({ subscriptions });
    throw err;
  }
}

/**
 * Health-check the desktop app core before pointing Chrome at it.
 *
 * Honest limits of this probe: the sing-box mixed inbound is a SOCKS5/HTTP
 * proxy port, not a web server, so it may not answer a plain HTTP GET even
 * when running; and without host permission the fetch is opaque
 * (mode: 'no-cors'), so we can only tell "something answered" from
 * "connection refused / timed out". Therefore:
 *   - any HTTP response  -> { reachable: true }
 *   - refusal or timeout -> { reachable: false } and the caller must NOT
 *     set the proxy automatically; it shows an error and only connects if
 *     the user explicitly confirms ("Connect anyway").
 * Never report Connected on a failed check.
 */
export async function checkDesktopCore(settings, timeoutMs = 1500) {
  const url = settings.healthUrl || DEFAULT_SETTINGS.healthUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(url, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    return { reachable: true, url };
  } catch (err) {
    return { reachable: false, url, error: String(err?.name || err) };
  } finally {
    clearTimeout(timer);
  }
}

async function applyProxyConfig(config, connection) {
  await chrome.proxy.settings.set({ value: config, scope: 'regular' });
  await chrome.storage.local.set({ connection });
  await updateBadge();
}

/** Connect mode 1: Chrome -> SOCKS5 127.0.0.1:<localPort> (desktop app). */
export async function connectViaDesktop(settings, referenceNode) {
  const config = buildDesktopConfig({
    port: settings.localPort,
    extraBypass: settings.extraBypass,
  });
  await applyProxyConfig(config, {
    mode: 'desktop',
    scheme: 'socks5',
    host: '127.0.0.1',
    port: settings.localPort,
    nodeId: referenceNode?.id || null,
    nodeName: referenceNode?.name || null,
    connectedAt: Date.now(),
  });
}

/** Connect mode 2: Chrome -> http/https/socks5 node directly. */
export async function connectDirect(settings, node) {
  const config = buildDirectConfig(node, { extraBypass: settings.extraBypass });
  await applyProxyConfig(config, {
    mode: 'direct',
    scheme: node.protocol,
    host: node.server,
    port: node.port,
    nodeId: node.id,
    nodeName: node.name,
    connectedAt: Date.now(),
  });
}

/** Disconnect: clear our proxy setting so Chrome/system control resumes. */
export async function disconnect() {
  try {
    await chrome.proxy.settings.clear({ scope: 'regular' });
  } catch {
    await chrome.proxy.settings.set({ value: { mode: 'direct' }, scope: 'regular' });
  }
  await chrome.storage.local.set({ connection: null });
  await updateBadge();
}

/** Real proxy state, read back from Chrome (never assume our write stuck). */
export async function readProxyState() {
  const result = await chrome.proxy.settings.get({ incognito: false });
  return {
    value: result.value,
    levelOfControl: result.levelOfControl,
  };
}

export async function updateBadge() {
  try {
    const { connection } = await loadState();
    await chrome.action.setBadgeText({ text: connection ? 'ON' : '' });
    if (connection) {
      await chrome.action.setBadgeBackgroundColor({ color: '#0f766e' });
    }
  } catch {
    // Badge is cosmetic; never let it break connect/disconnect.
  }
}

/** (Re)schedule the subscription auto-update alarm from settings. */
export async function scheduleAutoUpdate(settings) {
  await chrome.alarms.clear(AUTO_UPDATE_ALARM);
  const hours = Number(settings.autoUpdateHours) || 0;
  if (hours > 0) {
    await chrome.alarms.create(AUTO_UPDATE_ALARM, {
      delayInMinutes: hours * 60,
      periodInMinutes: hours * 60,
    });
  }
}

/**
 * Background auto-update: only subscriptions whose host permission was
 * already granted are fetched (a service worker cannot prompt). Others
 * record an error so the options page shows why they are stale.
 */
export async function autoUpdateAllSubscriptions() {
  const state = await loadState();
  for (const sub of state.subscriptions) {
    if (!(await hasHostPermission(sub.url))) {
      const fresh = await loadState();
      await chrome.storage.local.set({
        subscriptions: fresh.subscriptions.map((s) =>
          s.id === sub.id
            ? { ...s, error: 'Host permission not granted; open Options and press Update' }
            : s,
        ),
      });
      continue;
    }
    try {
      await updateSubscription(sub.id);
    } catch {
      // Error already recorded on the subscription by updateSubscription.
    }
  }
}
