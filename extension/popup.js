// Solo VPN popup. Status is always read back from chrome.proxy.settings —
// the UI never claims Connected just because a write was attempted.

import { parseSubscription, dedupeNodes, protocolLabel } from './lib/parse.js';
import { summarizeProxyValue, proxyMatchesConnection } from './lib/proxyconfig.js';
import { t } from './lib/i18n.js';
import {
  MANUAL_SUB_ID,
  checkDesktopCore,
  connectDirect,
  connectViaDesktop,
  disconnect,
  loadState,
  readProxyState,
  saveSettings,
} from './shared.js';

const $ = (id) => document.getElementById(id);
let state = null;
let busy = false;
let pendingConfirm = null; // async () => void, run only on explicit confirm

const lang = () => state.settings.lang;
const tr = (key, values) => t(lang(), key, values);

function selectedNode() {
  return state.nodes.find((n) => n.id === state.selectedNodeId) || null;
}

function showError(message) {
  const el = $('error-text');
  el.hidden = !message;
  el.textContent = message ? tr('errorPrefix', { message }) : '';
}

function hideConfirm() {
  pendingConfirm = null;
  $('confirm-box').hidden = true;
}

function askConfirm(text, note, action) {
  pendingConfirm = action;
  $('confirm-text').textContent = text;
  $('confirm-note').textContent = note || '';
  $('confirm-yes').textContent = tr('connectAnyway');
  $('confirm-no').textContent = tr('cancel');
  $('confirm-box').hidden = false;
}

async function render() {
  state = await loadState();
  document.documentElement.lang = lang() === 'my' ? 'my' : 'en';
  $('app-name').textContent = tr('appName');
  $('lang-toggle').textContent = lang() === 'my' ? 'EN' : 'မြန်မာ';
  $('search').placeholder = tr('searchNodes');
  $('import-summary').textContent = tr('importPaste');
  $('import-text').placeholder = tr('importPastePlaceholder');
  $('import-btn').textContent = tr('importButton');
  $('honest-limit').textContent = tr('honestLimit');

  await renderStatus();
  renderNodes();
}

async function renderStatus() {
  const dot = $('status-dot');
  const text = $('status-text');
  const detail = $('status-detail');
  const btn = $('connect-btn');
  const node = selectedNode();

  // Mode line describes what Connect will do with the current selection.
  if (node?.directConnectable) {
    $('mode-text').textContent = tr('modeDirect', { name: node.name });
  } else {
    const base = tr('modeDesktop', { port: state.settings.localPort });
    const ref = node
      ? tr('referenceNode', { name: node.name })
      : tr('noNodeSelected');
    $('mode-text').textContent = `${base} · ${ref}`;
  }

  let proxy;
  try {
    proxy = await readProxyState();
  } catch {
    dot.className = 'dot dot-warn';
    text.textContent = tr('statusUnknown');
    detail.textContent = '';
    btn.textContent = tr('connect');
    btn.disabled = busy;
    return;
  }

  const summary = summarizeProxyValue(proxy.value);
  const ours = proxyMatchesConnection(proxy.value, state.connection);
  const controlledByUs = proxy.levelOfControl === 'controlled_by_this_extension';

  if (ours && controlledByUs) {
    dot.className = 'dot dot-on';
    text.textContent =
      state.connection.mode === 'desktop'
        ? tr('statusConnectedDesktop')
        : tr('statusConnectedDirect');
    detail.textContent =
      `${summary.scheme}://${summary.host}:${summary.port}` +
      (state.connection.nodeName ? ` · ${state.connection.nodeName}` : '');
    btn.textContent = tr('disconnect');
  } else if (summary.mode === 'fixed_servers' || summary.mode === 'pac_script') {
    // A proxy is set, but it is not (or no longer) the one we asked for.
    dot.className = 'dot dot-warn';
    text.textContent = tr('statusOtherProxy');
    detail.textContent = summary.host
      ? `${summary.mode} · ${summary.scheme || ''}://${summary.host}:${summary.port || ''} · ${proxy.levelOfControl}`
      : `${summary.mode} · ${proxy.levelOfControl}`;
    btn.textContent = tr('connect');
  } else {
    dot.className = 'dot dot-off';
    text.textContent = tr('statusDisconnected');
    detail.textContent = `${summary.mode} · ${proxy.levelOfControl}`;
    btn.textContent = tr('connect');
  }
  btn.disabled = busy;
}

const starSvg = (filled) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
const copySvg =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';

function renderNodes() {
  const query = $('search').value.trim().toLowerCase();
  const favourites = new Set(state.favourites);
  const nodes = [...state.nodes]
    .filter(
      (n) =>
        !query ||
        n.name.toLowerCase().includes(query) ||
        n.server.toLowerCase().includes(query) ||
        n.protocol.includes(query),
    )
    .sort((a, b) => Number(favourites.has(b.id)) - Number(favourites.has(a.id)));

  const list = $('node-list');
  list.replaceChildren();
  $('no-nodes').hidden = state.nodes.length !== 0;
  $('no-nodes').textContent = tr('noNodes');

  for (const node of nodes) {
    const li = document.createElement('li');
    li.className = 'node-item' + (node.id === state.selectedNodeId ? ' selected' : '');

    const main = document.createElement('div');
    main.className = 'node-main';
    const name = document.createElement('div');
    name.className = 'node-name';
    name.textContent = node.name;
    const sub = document.createElement('div');
    sub.className = 'node-sub';
    sub.textContent = `${protocolLabel(node.protocol)} · ${node.server}:${node.port}`;
    main.append(name, sub);

    const badge = document.createElement('span');
    badge.className = 'badge ' + (node.directConnectable ? 'badge-direct' : 'badge-desktop');
    badge.textContent = node.directConnectable ? tr('directBadge') : tr('needsDesktop');

    const actions = document.createElement('div');
    actions.className = 'node-actions';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.title = tr('favourite');
    favBtn.setAttribute('aria-label', tr('favourite'));
    favBtn.className = favourites.has(node.id) ? 'fav-on' : '';
    favBtn.innerHTML = starSvg(favourites.has(node.id));
    favBtn.addEventListener('click', async (event) => {
      event.stopPropagation();
      const next = new Set(state.favourites);
      if (next.has(node.id)) next.delete(node.id);
      else next.add(node.id);
      await chrome.storage.local.set({ favourites: [...next] });
      await render();
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.title = tr('copyLink');
    copyBtn.setAttribute('aria-label', tr('copyLink'));
    copyBtn.innerHTML = copySvg;
    copyBtn.addEventListener('click', async (event) => {
      event.stopPropagation();
      try {
        await navigator.clipboard.writeText(node.rawLink || '');
        copyBtn.title = tr('copied');
      } catch (err) {
        showError(String(err?.message || err));
      }
    });

    actions.append(favBtn, copyBtn);
    li.append(main, badge, actions);
    li.addEventListener('click', async () => {
      hideConfirm();
      showError('');
      await chrome.storage.local.set({ selectedNodeId: node.id });
      await render();
    });
    list.append(li);
  }
}

async function doConnect() {
  const node = selectedNode();
  if (node?.directConnectable) {
    const needsAuth = Boolean(node.username || node.password);
    const action = async () => {
      await connectDirect(state.settings, node);
    };
    if (needsAuth) {
      askConfirm(tr('proxyAuthWarning'), '', action);
      return;
    }
    await action();
    return;
  }

  // Desktop mode: health-check first. On failure the proxy is NOT set;
  // the user may explicitly confirm "Connect anyway" (the probe is
  // best-effort — a SOCKS port may not answer HTTP).
  $('connect-btn').textContent = tr('checkingDesktop');
  const health = await checkDesktopCore(state.settings);
  if (health.reachable) {
    await connectViaDesktop(state.settings, node);
    return;
  }
  askConfirm(tr('desktopNotReachable'), tr('desktopCheckNote'), async () => {
    await connectViaDesktop(state.settings, node);
  });
}

async function onConnectClick() {
  if (busy) return;
  busy = true;
  showError('');
  hideConfirm();
  try {
    const proxy = await readProxyState();
    const ours =
      proxyMatchesConnection(proxy.value, state.connection) &&
      proxy.levelOfControl === 'controlled_by_this_extension';
    if (ours) {
      await disconnect();
    } else {
      $('connect-btn').textContent = tr('connecting');
      await doConnect();
    }
  } catch (err) {
    showError(String(err?.message || err));
  } finally {
    busy = false;
    await render();
  }
}

$('connect-btn').addEventListener('click', onConnectClick);

$('confirm-yes').addEventListener('click', async () => {
  const action = pendingConfirm;
  hideConfirm();
  if (!action || busy) return;
  busy = true;
  try {
    await action();
  } catch (err) {
    showError(String(err?.message || err));
  } finally {
    busy = false;
    await render();
  }
});
$('confirm-no').addEventListener('click', async () => {
  hideConfirm();
  await render();
});

$('search').addEventListener('input', renderNodes);

$('lang-toggle').addEventListener('click', async () => {
  const settings = { ...state.settings, lang: lang() === 'my' ? 'en' : 'my' };
  await saveSettings(settings);
  hideConfirm();
  await render();
});

$('open-options').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

$('import-btn').addEventListener('click', async () => {
  const { nodes } = parseSubscription($('import-text').value, MANUAL_SUB_ID);
  if (nodes.length === 0) {
    $('import-result').textContent = tr('importNone');
    return;
  }
  const merged = dedupeNodes([...state.nodes, ...nodes]);
  await chrome.storage.local.set({ nodes: merged });
  $('import-text').value = '';
  $('import-result').textContent = tr('importedCount', { count: nodes.length });
  await render();
});

render();
