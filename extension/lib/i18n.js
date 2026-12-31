// Solo VPN extension — UI strings. Burmese is the default, English toggle
// is persisted in chrome.storage.local by the pages (no chrome.* here).

export const DEFAULT_LANG = 'my';

export const STRINGS = {
  my: {
    appName: 'Solo VPN',
    statusDisconnected: 'မချိတ်ထားပါ',
    statusConnectedDesktop: 'Desktop app မှတဆင့် ချိတ်ထားသည်',
    statusConnectedDirect: 'Proxy node တိုက်ရိုက် ချိတ်ထားသည်',
    statusOtherProxy: 'Chrome proxy ကို တခြားနေရာက ထိန်းထားသည်',
    statusUnknown: 'Proxy အခြေအနေ မသိရပါ',
    connect: 'ချိတ်မည်',
    disconnect: 'ဖြုတ်မည်',
    connecting: 'ချိတ်နေသည်…',
    checkingDesktop: 'Desktop app core ကို စစ်နေသည်…',
    connectAnyway: 'ဒီအတိုင်း ချိတ်မည်',
    cancel: 'မလုပ်တော့ပါ',
    modeDesktop: 'Desktop app မှတဆင့် (SOCKS5 127.0.0.1:{port})',
    modeDirect: 'တိုက်ရိုက် proxy: {name}',
    referenceNode: 'ရွေးထားသော node (အကိုးအကားသာ): {name}',
    noNodeSelected: 'Node မရွေးထားပါ — desktop app ထဲက ရွေးထားသော node ကို သုံးမည်',
    desktopNotReachable:
      'Solo VPN desktop app ကို ဆက်သွယ်၍ မရပါ။ Desktop app ကို ဖွင့်ပြီး connect လုပ်ထားမှ Chrome traffic က အဲဒီကတဆင့် သွားမည်။ Proxy ကို မသတ်မှတ်သေးပါ။',
    desktopCheckNote:
      'စစ်ဆေးမှုက အကောင်းဆုံး ကြိုးစားမှုသာဖြစ်သည် — SOCKS port က HTTP ကို အမြဲ မဖြေနိုင်ပါ။ App run နေတာ သေချာရင် “ဒီအတိုင်း ချိတ်မည်” ကို နှိပ်နိုင်သည်။',
    honestLimit:
      'Chrome extension တစ်ခုတည်းက VLESS/Trojan ကို တိုက်ရိုက် မချိတ်နိုင်ပါ၊ TUN လည်း မလုပ်နိုင်ပါ။ VLESS/Trojan node များအတွက် Solo VPN desktop app လိုပြီး extension က Chrome traffic ကို desktop app ဆီ ပို့ပေးရုံသာ ဖြစ်သည်။ Node ရွေးချယ်မှုကို desktop app ထဲမှာ လုပ်ရမည်။ HTTP/SOCKS5 proxy node များကိုတော့ extension က တိုက်ရိုက် ချိတ်နိုင်သည်။',
    searchNodes: 'Node ရှာရန်…',
    noNodes: 'Node မရှိသေးပါ။ Options မှာ subscription ထည့်ပါ သို့မဟုတ် link များ paste လုပ်ပါ။',
    needsDesktop: 'Desktop app လို',
    directBadge: 'တိုက်ရိုက်',
    copyLink: 'Link ကူးရန်',
    copied: 'ကူးပြီး',
    favourite: 'အကြိုက်ဆုံး',
    options: 'Options',
    importPaste: 'Link များ paste လုပ်၍ ထည့်ရန်',
    importPastePlaceholder: 'vless://… / trojan://… / socks5://… တစ်ကြောင်းလျှင် တစ်ခု၊ သို့မဟုတ် base64 subscription',
    importButton: 'ထည့်မည်',
    importedCount: 'Node {count} ခု ထည့်ပြီး',
    importNone: 'ဖတ်နိုင်သော link မတွေ့ပါ',
    proxyAuthWarning:
      'ဒီ proxy node က username/password လိုသည်။ Extension က credential ကို အလိုအလျောက် မပေးနိုင်ပါ — Chrome က မေးလာနိုင်သည် သို့မဟုတ် ချိတ်၍ မရနိုင်ပါ။',
    errorPrefix: 'အမှား: {message}',
    // Options page
    optionsTitle: 'Solo VPN — Options',
    language: 'ဘာသာ',
    subscriptions: 'Subscription များ',
    subName: 'အမည် (မထည့်လည်း ရ)',
    subUrl: 'Subscription URL',
    addSubscription: 'Subscription ထည့်မည်',
    update: 'Update',
    delete: 'ဖျက်မည်',
    updating: 'Update လုပ်နေသည်…',
    subUpdated: '{name}: node {count} ခု',
    subUpdateFailed: '{name}: update မရပါ ({message})',
    lastUpdated: 'နောက်ဆုံး update: {time}',
    neverUpdated: 'မလုပ်ရသေးပါ',
    nodeCount: 'Node {count} ခု',
    permissionDenied:
      'Subscription host အတွက် ခွင့်ပြုချက် မရပါ။ ခွင့်ပြုမှ download လုပ်နိုင်မည်။',
    invalidUrl: 'URL မမှန်ပါ (http:// သို့မဟုတ် https:// ဖြစ်ရမည်)',
    localPort: 'Desktop app local port',
    localPortHelp: 'Solo VPN desktop app ရဲ့ sing-box mixed inbound port (default 2080)။',
    healthUrl: 'Health-check URL',
    healthUrlHelp:
      'Desktop mode မချိတ်ခင် စစ်မည့် URL (default http://127.0.0.1:2080/)။ ဖြေကြားမှု တစ်ခုခု ရရင် core run နေသည်ဟု ယူဆသည်။',
    extraBypass: 'Bypass domain များ (ထပ်ဆောင်း)',
    extraBypassHelp:
      'တစ်ကြောင်းလျှင် တစ်ခု။ ဒီ domain များက proxy ကို ကျော်၍ တိုက်ရိုက် သွားမည်။ localhost နဲ့ private IP များက default ပါပြီးသား။',
    autoUpdate: 'Subscription auto-update',
    autoUpdateOff: 'ပိတ်ထားသည်',
    autoUpdateHours: '{hours} နာရီတိုင်း',
    save: 'သိမ်းမည်',
    saved: 'သိမ်းပြီး',
    manualNodes: 'ကိုယ်တိုင် ထည့်ထားသော node များ',
    clearManual: 'ကိုယ်တိုင်ထည့် node အားလုံး ဖျက်မည်',
  },
  en: {
    appName: 'Solo VPN',
    statusDisconnected: 'Not connected',
    statusConnectedDesktop: 'Connected via desktop app',
    statusConnectedDirect: 'Connected to proxy node directly',
    statusOtherProxy: 'Chrome proxy is controlled elsewhere',
    statusUnknown: 'Proxy state unknown',
    connect: 'Connect',
    disconnect: 'Disconnect',
    connecting: 'Connecting…',
    checkingDesktop: 'Checking desktop app core…',
    connectAnyway: 'Connect anyway',
    cancel: 'Cancel',
    modeDesktop: 'Via desktop app (SOCKS5 127.0.0.1:{port})',
    modeDirect: 'Direct proxy: {name}',
    referenceNode: 'Selected node (for reference only): {name}',
    noNodeSelected: 'No node selected — the node chosen in the desktop app will be used',
    desktopNotReachable:
      'Could not reach the Solo VPN desktop app. Open the desktop app and connect there first; only then will Chrome traffic go through it. The proxy has NOT been set.',
    desktopCheckNote:
      'This check is best-effort — a SOCKS port does not always answer HTTP. If you are sure the app is running, you can choose “Connect anyway”.',
    honestLimit:
      'A Chrome extension alone cannot speak VLESS/Trojan or do TUN. VLESS/Trojan nodes need the Solo VPN desktop app; this extension only routes Chrome traffic into that app, and node selection happens in the desktop app. HTTP/SOCKS5 proxy nodes can be connected directly by the extension.',
    searchNodes: 'Search nodes…',
    noNodes: 'No nodes yet. Add a subscription in Options, or paste links below.',
    needsDesktop: 'Needs desktop app',
    directBadge: 'Direct',
    copyLink: 'Copy link',
    copied: 'Copied',
    favourite: 'Favourite',
    options: 'Options',
    importPaste: 'Import by pasting links',
    importPastePlaceholder: 'vless://… / trojan://… / socks5://… one per line, or a base64 subscription',
    importButton: 'Import',
    importedCount: 'Imported {count} node(s)',
    importNone: 'No readable links found',
    proxyAuthWarning:
      'This proxy node needs a username/password. The extension cannot supply credentials automatically — Chrome may prompt, or the connection may fail.',
    errorPrefix: 'Error: {message}',
    optionsTitle: 'Solo VPN — Options',
    language: 'Language',
    subscriptions: 'Subscriptions',
    subName: 'Name (optional)',
    subUrl: 'Subscription URL',
    addSubscription: 'Add subscription',
    update: 'Update',
    delete: 'Delete',
    updating: 'Updating…',
    subUpdated: '{name}: {count} node(s)',
    subUpdateFailed: '{name}: update failed ({message})',
    lastUpdated: 'Last updated: {time}',
    neverUpdated: 'never',
    nodeCount: '{count} node(s)',
    permissionDenied:
      'Permission for the subscription host was not granted. It is needed to download the subscription.',
    invalidUrl: 'Invalid URL (must start with http:// or https://)',
    localPort: 'Desktop app local port',
    localPortHelp: 'The sing-box mixed inbound port of the Solo VPN desktop app (default 2080).',
    healthUrl: 'Health-check URL',
    healthUrlHelp:
      'URL probed before connecting in desktop mode (default http://127.0.0.1:2080/). Any HTTP response counts as the core running.',
    extraBypass: 'Extra bypass domains',
    extraBypassHelp:
      'One per line. These domains bypass the proxy and go direct. localhost and private IPs are already bypassed by default.',
    autoUpdate: 'Subscription auto-update',
    autoUpdateOff: 'Off',
    autoUpdateHours: 'Every {hours} hours',
    save: 'Save',
    saved: 'Saved',
    manualNodes: 'Manually imported nodes',
    clearManual: 'Delete all manually imported nodes',
  },
};

/** Translate `key` for `lang`, filling {placeholder} values. Falls back to en. */
export function t(lang, key, values = {}) {
  const table = STRINGS[lang] || STRINGS.en;
  let text = table[key] ?? STRINGS.en[key] ?? key;
  for (const [name, value] of Object.entries(values)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}
