// Solo VPN extension — background service worker (Manifest V3).
// Jobs: subscription auto-update alarm, badge sync. No analytics, no
// remote code, no network traffic except user-added subscription downloads.

import {
  AUTO_UPDATE_ALARM,
  autoUpdateAllSubscriptions,
  loadState,
  scheduleAutoUpdate,
  updateBadge,
} from './shared.js';

async function init() {
  const { settings } = await loadState();
  await scheduleAutoUpdate(settings);
  await updateBadge();
}

chrome.runtime.onInstalled.addListener(() => {
  init();
});

chrome.runtime.onStartup.addListener(() => {
  init();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === AUTO_UPDATE_ALARM) {
    autoUpdateAllSubscriptions();
  }
});

// Reschedule when the user changes the auto-update interval in Options,
// and keep the badge honest if the connection record changes elsewhere.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.settings?.newValue) {
    scheduleAutoUpdate(changes.settings.newValue);
  }
  if (changes.connection) {
    updateBadge();
  }
});
