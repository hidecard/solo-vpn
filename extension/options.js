// Solo VPN options page: subscriptions, language, local port / health URL,
// bypass domains, auto-update interval. Host permission for a subscription
// origin is requested here, on the user's click — never broad by default.

import { t } from './lib/i18n.js';
import { isValidPort } from './lib/proxyconfig.js';
import {
  MANUAL_SUB_ID,
  loadState,
  requestHostPermission,
  saveSettings,
  scheduleAutoUpdate,
  updateSubscription,
} from './shared.js';

const $ = (id) => document.getElementById(id);
let state = null;
const lang = () => state.settings.lang;
const tr = (key, values) => t(lang(), key, values);

function setResult(id, text, isError = false) {
  const el = $(id);
  el.textContent = text;
  el.className = isError ? 'error-text' : 'muted';
}

async function render() {
  state = await loadState();
  document.documentElement.lang = lang() === 'my' ? 'my' : 'en';
  document.title = tr('optionsTitle');
  $('title').textContent = tr('optionsTitle');
  $('honest-limit').textContent = tr('honestLimit');
  $('subs-heading').textContent = tr('subscriptions');
  $('sub-name-label').textContent = tr('subName');
  $('sub-url-label').textContent = tr('subUrl');
  $('add-sub').textContent = tr('addSubscription');
  $('manual-heading').textContent = tr('manualNodes');
  const manualCount = state.nodes.filter((n) => n.subscriptionId === MANUAL_SUB_ID).length;
  $('manual-count').textContent = tr('nodeCount', { count: manualCount });
  $('clear-manual').textContent = tr('clearManual');
  $('language-label').textContent = tr('language');
  $('language').value = lang();
  $('auto-update-label').textContent = tr('autoUpdate');
  const autoSelect = $('auto-update');
  for (const option of autoSelect.options) {
    option.textContent =
      option.value === '0'
        ? tr('autoUpdateOff')
        : tr('autoUpdateHours', { hours: option.value });
  }
  autoSelect.value = String(state.settings.autoUpdateHours ?? 24);
  $('local-port-label').textContent = tr('localPort');
  $('local-port-help').textContent = tr('localPortHelp');
  $('local-port').value = state.settings.localPort;
  $('health-url-label').textContent = tr('healthUrl');
  $('health-url-help').textContent = tr('healthUrlHelp');
  $('health-url').value = state.settings.healthUrl;
  $('extra-bypass-label').textContent = tr('extraBypass');
  $('extra-bypass-help').textContent = tr('extraBypassHelp');
  $('extra-bypass').value = state.settings.extraBypass || '';
  $('save').textContent = tr('save');

  renderSubscriptions();
}

function renderSubscriptions() {
  const list = $('sub-list');
  list.replaceChildren();
  for (const sub of state.subscriptions) {
    const li = document.createElement('li');
    li.className = 'sub-item';

    const main = document.createElement('div');
    main.className = 'sub-main';
    const name = document.createElement('div');
    name.className = 'sub-name';
    name.textContent = sub.name;
    const url = document.createElement('div');
    url.className = 'sub-url';
    url.textContent = sub.url;
    const count = state.nodes.filter((n) => n.subscriptionId === sub.id).length;
    const meta = document.createElement('div');
    meta.className = sub.error ? 'error-text' : 'sub-meta';
    meta.textContent = sub.error
      ? tr('subUpdateFailed', { name: sub.name, message: sub.error })
      : `${tr('nodeCount', { count })} · ${tr('lastUpdated', {
          time: sub.updatedAt
            ? new Date(sub.updatedAt).toLocaleString()
            : tr('neverUpdated'),
        })}`;
    main.append(name, url, meta);

    const actions = document.createElement('div');
    actions.className = 'sub-actions';
    const updateBtn = document.createElement('button');
    updateBtn.type = 'button';
    updateBtn.className = 'ghost-btn';
    updateBtn.textContent = tr('update');
    updateBtn.addEventListener('click', () => refreshSubscription(sub));
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'ghost-btn';
    deleteBtn.textContent = tr('delete');
    deleteBtn.addEventListener('click', async () => {
      const fresh = await loadState();
      await chrome.storage.local.set({
        subscriptions: fresh.subscriptions.filter((s) => s.id !== sub.id),
        nodes: fresh.nodes.filter((n) => n.subscriptionId !== sub.id),
      });
      await render();
    });
    actions.append(updateBtn, deleteBtn);
    li.append(main, actions);
    list.append(li);
  }
}

async function refreshSubscription(sub) {
  setResult('sub-result', tr('updating'));
  try {
    if (!(await requestHostPermission(sub.url))) {
      setResult('sub-result', tr('permissionDenied'), true);
      return;
    }
    const { count } = await updateSubscription(sub.id);
    setResult('sub-result', tr('subUpdated', { name: sub.name, count }));
  } catch (err) {
    setResult(
      'sub-result',
      tr('subUpdateFailed', { name: sub.name, message: String(err?.message || err) }),
      true,
    );
  }
  await render();
}

$('add-sub').addEventListener('click', async () => {
  const urlText = $('sub-url').value.trim();
  let url;
  try {
    url = new URL(urlText);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('scheme');
  } catch {
    setResult('sub-result', tr('invalidUrl'), true);
    return;
  }
  const name = $('sub-name').value.trim() || url.hostname;
  // Request permission for this origin only, from the user's click.
  if (!(await requestHostPermission(urlText))) {
    setResult('sub-result', tr('permissionDenied'), true);
    return;
  }
  const sub = {
    id: `sub-${Date.now().toString(36)}`,
    name,
    url: urlText,
    updatedAt: null,
    error: null,
  };
  const fresh = await loadState();
  await chrome.storage.local.set({ subscriptions: [...fresh.subscriptions, sub] });
  $('sub-name').value = '';
  $('sub-url').value = '';
  await render();
  await refreshSubscription(sub);
});

$('clear-manual').addEventListener('click', async () => {
  const fresh = await loadState();
  await chrome.storage.local.set({
    nodes: fresh.nodes.filter((n) => n.subscriptionId !== MANUAL_SUB_ID),
  });
  await render();
});

$('save').addEventListener('click', async () => {
  const port = Number.parseInt($('local-port').value, 10);
  if (!isValidPort(port)) {
    setResult('save-result', tr('errorPrefix', { message: `port ${$('local-port').value}` }), true);
    return;
  }
  const healthUrl = $('health-url').value.trim();
  try {
    const u = new URL(healthUrl);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error('scheme');
  } catch {
    setResult('save-result', tr('invalidUrl'), true);
    return;
  }
  const settings = {
    ...state.settings,
    lang: $('language').value,
    autoUpdateHours: Number.parseInt($('auto-update').value, 10),
    localPort: port,
    healthUrl,
    extraBypass: $('extra-bypass').value,
  };
  await saveSettings(settings);
  await scheduleAutoUpdate(settings);
  await render();
  setResult('save-result', tr('saved'));
});

render();
