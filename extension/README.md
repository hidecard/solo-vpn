# Solo VPN — Chrome Extension

A Manifest V3 Chrome extension that routes **Chrome's** traffic through your
Solo VPN setup. Burmese by default, English included; dark mode follows the
system. No build step, no analytics, no remote code.

## The honest limit (read this first)

**A pure Chrome extension cannot speak VLESS/Trojan (or VMess, Shadowsocks,
Hysteria2, TUIC) and cannot do TUN.** Chrome only lets an extension point the
browser at an HTTP/SOCKS proxy via `chrome.proxy`. So this extension connects
in exactly two ways, and never shows a fake "Connected" state:

1. **Via the Solo VPN desktop app** (for VLESS/Trojan and every other node
   from your Worker subscription): the extension sets Chrome's proxy to
   SOCKS5 `127.0.0.1:2080` — the sing-box mixed inbound of the Solo VPN
   desktop app (Windows/macOS). The desktop app does the real VPN work and
   **node selection happens in the desktop app**; the node selected in the
   extension is shown for reference only.
   Before setting the proxy, the extension health-checks the local core by
   fetching a configurable health URL (default `http://127.0.0.1:2080/`,
   1.5 s timeout). Any HTTP response counts as "core running". If the check
   fails, the proxy is **not** set and an error is shown ("Solo VPN desktop
   app is not running / core not reachable"); you may then explicitly choose
   **Connect anyway**. That escape hatch exists because the check is
   best-effort: a SOCKS port does not always answer a plain HTTP request,
   and without host permission the probe is opaque (`no-cors`), so a failed
   check does not prove the app is closed — but the extension will never
   silently connect on a failed check.
2. **Direct HTTP/SOCKS5 proxy nodes**: if your subscription or a manual
   import contains `http://`, `https://`, `socks5://` or `socks://` proxy
   links, those nodes are marked **Direct** and the extension connects
   Chrome straight to them (`chrome.proxy` `fixed_servers` with scheme
   `http`/`https`/`socks5`). If such a node needs a username/password, the
   extension warns first: it cannot supply proxy credentials automatically
   (that would need the extra `webRequest` permission), so Chrome may
   prompt or the connection may fail.

Disconnect clears the extension's proxy setting
(`chrome.proxy.settings.clear`), handing control back to Chrome/system.
The status area always reads the real state back from
`chrome.proxy.settings.get` — including warning when another extension or a
policy controls the proxy. Localhost, `*.local` and private/link-local IP
ranges always bypass the proxy; you can add extra bypass domains in Options.

## Install (load unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select this `extension/` folder.
4. Pin the Solo VPN icon, open **Options**, and add your subscription URL
   (your Worker's `/sub/<token>` link — the default base64 format; plain
   link lists also work). Chrome asks permission for that one host only.
5. For VLESS/Trojan nodes: start the Solo VPN desktop app, connect there,
   then press **Connect** in the extension popup.

## Features

- Subscription import (base64 or plain link list) + manual paste import.
  Protocols parsed: VLESS, VMess, Trojan, Shadowsocks (`ss`), Hysteria2
  (`hy2`), TUIC — shown with a "Needs desktop app" badge — plus HTTP,
  HTTPS and SOCKS5 proxy links, which connect directly.
- Node list with search, protocol badges, copy-link button and favourites.
- Subscriptions: add / update / delete, stored only in
  `chrome.storage.local`; optional auto-update via `chrome.alarms`
  (default every 24 hours; can be turned off in Options). Auto-update only
  fetches hosts you already granted permission for.
- Options: language (Burmese/English), desktop-app local port (default
  2080), health-check URL, extra bypass domains, auto-update interval.
- Pure logic in `lib/parse.js` + `lib/proxyconfig.js` (no `chrome.*` calls),
  unit-tested with Node: `node --test` inside this folder.

## Permissions

| Permission | Why |
| --- | --- |
| `proxy` | Set/clear/read Chrome's proxy — the whole point of the extension. |
| `storage` | Keep subscriptions, nodes and settings in `chrome.storage.local`. |
| `alarms` | Subscription auto-update schedule. |
| `optional_host_permissions: https://*/*, http://*/*` | **Not granted by default.** When you add/update a subscription, Chrome asks for that subscription's origin only (e.g. `https://your-worker.example/*`), so the extension can download it. Nothing else is fetched. |

No analytics, no tracking, no remote code, no account. Your subscription
URL and nodes never leave your browser except the subscription download
itself.

## Chrome Web Store publishing notes (later, optional)

Not published; load-unpacked is the supported route for now. If publishing
is ever wanted:

- **Single purpose**: "Route Chrome traffic through the user's own Solo VPN
  desktop app or their own HTTP/SOCKS5 proxy nodes." Keep the listing and
  the extension to that one purpose.
- **`proxy` permission justification** (draft): "Solo VPN is a proxy/VPN
  client for the user's own server. The `proxy` permission is required to
  point Chrome at the user's local Solo VPN desktop app (SOCKS5
  127.0.0.1:2080) or at an HTTP/SOCKS5 proxy node from the user's own
  subscription, and to clear that setting on disconnect. The extension
  reads back the current proxy state to display it honestly. It does not
  intercept, log or redirect traffic anywhere else."
- **Host permissions justification**: optional only, requested per
  subscription origin at add/update time, solely to download the user's own
  subscription.
- **Privacy policy**: required because the extension handles a subscription
  URL and proxy configuration. It must state: data is stored locally
  (`chrome.storage.local`), nothing is collected/sold/shared, the only
  network requests are the user-added subscription downloads and the local
  health check. Host it on a public page and link it in the listing.
- Expect extra review scrutiny for proxy/VPN extensions; be ready to
  explain the desktop-app companion model and that no traffic goes to the
  developer.

---

## မြန်မာလို အကျဉ်း

**အရေးကြီးတဲ့ ကန့်သတ်ချက်:** Chrome extension တစ်ခုတည်းက VLESS/Trojan ကို
တိုက်ရိုက် မချိတ်နိုင်ပါ၊ TUN လည်း မလုပ်နိုင်ပါ။ Chrome က extension ကို
HTTP/SOCKS proxy တစ်ခုဆီ ညွှန်ခွင့်ပဲ ပေးပါတယ်။ ဒါကြောင့် ချိတ်နည်း ၂ မျိုးပဲ
ရှိပါတယ် —

1. **Solo VPN desktop app မှတဆင့်** — VLESS/Trojan node များအတွက် desktop
   app (Windows/macOS) ကို အရင် ဖွင့်ပြီး connect လုပ်ထားပါ။ Extension က
   Chrome traffic ကို desktop app ရဲ့ SOCKS5 `127.0.0.1:2080` ဆီ ပို့ပေးပြီး
   node ရွေးချယ်မှုကို desktop app ထဲမှာ လုပ်ရပါတယ်။ မချိတ်ခင် local core
   ကို health-check လုပ်ပြီး မရရင် proxy ကို မသတ်မှတ်ဘဲ error ပြပါတယ်
   (ကိုယ်တိုင် သေချာရင် "ဒီအတိုင်း ချိတ်မည်" ရွေးနိုင်ပါတယ်)။
2. **HTTP/SOCKS5 proxy node တိုက်ရိုက်** — subscription ထဲမှာ `http://` /
   `socks5://` link ပါရင် extension က တိုက်ရိုက် ချိတ်နိုင်ပါတယ်။

**ထည့်သွင်းနည်း:** `chrome://extensions` ဖွင့် → **Developer mode** ဖွင့် →
**Load unpacked** နှိပ်ပြီး ဒီ `extension/` folder ကို ရွေးပါ။ ပြီးရင်
Options မှာ ကိုယ့် subscription URL ထည့်ပါ။ Data အားလုံး browser ထဲမှာပဲ
သိမ်းပြီး analytics / tracking လုံးဝ မရှိပါ။
