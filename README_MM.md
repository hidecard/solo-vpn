<p align="center">
  <img src="assets/icon/icon_192.png" alt="Solo VPN icon" width="128" height="128">
</p>

<h1 align="center">Solo VPN</h1>

<p align="center">
  <a href="https://github.com/hidecard/solo-vpn/actions/workflows/ci.yml"><img src="https://github.com/hidecard/solo-vpn/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue.svg" alt="License: GPL-3.0"></a>
  <img src="https://img.shields.io/badge/Flutter-%3E%3D3.44-02569B.svg?logo=flutter&logoColor=white" alt="Flutter >= 3.44">
  <img src="https://img.shields.io/badge/platforms-Android%20%7C%20Windows%20%7C%20macOS-lightgrey.svg" alt="Platforms: Android | Windows | macOS">
</p>

<p align="center">
  <strong>ကိုယ်ပိုင် VPN — ကိုယ်တိုင် deploy လုပ်ရတဲ့ Cloudflare Worker server နဲ့ Android / Windows / macOS အတွက် Flutter app။</strong>
</p>

<p align="center">
  <a href="README.md">English (README.md)</a> ·
  <a href="docs/DEPLOY_MM.md">Deploy လမ်းညွှန်</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

Solo VPN က အခမဲ့ open source (GPL-3.0) ဖြစ်ပြီး ကိုယ်ပိုင်သုံးဖို့ပဲ ရည်ရွယ်ပါတယ်။ ကျွန်တော်တို့ဆီမှာ account ဖွင့်စရာ မလိုဘူး၊ တခြားသူ run ပေးတဲ့ subscription service မရှိဘူး၊ ဝယ်စရာလည်း မရှိပါဘူး။ Server အသေးလေး (Cloudflare Worker) ကို **ကိုယ့် Cloudflare account** ထဲ ကိုယ်တိုင် deploy လုပ်ရင် Worker က ကိုယ်ပိုင် subscription link တစ်ခု ထုတ်ပေးပြီး Solo VPN app က အဲဒီ link နဲ့ ချိတ်ဆက်ပါတယ်။ Traffic က ကိုယ့် Worker ကနေပဲ သွားတာမို့ တခြားသူ့ server လုံးဝ မပါပါဘူး။

App က မြန်မာဘာသာ default ဖြစ်ပြီး English လည်း ပါပါတယ်။ Dark mode က system အတိုင်း လိုက်ပါတယ်။

> English: [README.md](README.md) · Deploy လမ်းညွှန်: [docs/DEPLOY_MM.md](docs/DEPLOY_MM.md)

---

## လုပ်ဆောင်ချက်များ (Features)

### App (Flutter)

- **မြန်မာဘာသာ အဓိက၊ English ပါ** — default က မြန်မာ၊ settings ထဲမှာ English ပြောင်းလို့ရတယ်။
- **Dark mode system အတိုင်း** — သီးသန့် toggle မလိုဘူး။
- **Subscription import** — subscription link တစ်ခု paste လုပ်ရုံနဲ့ node အားလုံး ရတယ်။
- **Subscription auto-update** — သတ်မှတ်ထားတဲ့ အချိန်အတိုင်း node တွေကို အလိုအလျောက် refresh လုပ်တယ်။
- **Protocol အများကြီး parse လုပ်နိုင်** — **VLESS, VMess, Trojan, Shadowsocks (ss), Hysteria2, TUIC** share link တွေကို import လုပ်ပြီး သုံးလို့ရတယ်။ ကိုယ့် Worker node တွေတင် မဟုတ်ဘူး။
- **sing-box core** — connection တွေက [sing-box](https://sing-box.sagernet.org/) engine (`flutter_sing_box` plugin နဲ့ ပါလာ) နဲ့ run ပြီး config ကို app က ထုတ်ပေးတယ်။
- **Latency ping** — node တစ်ခုချင်းရဲ့ delay တိုင်းပြီး အမြန်ဆုံး ရွေးလို့ရတယ်။
- **Favourites** — အသုံးများတဲ့ node တွေကို ကြယ်ပွင့် မှတ်ထားလို့ရတယ်။
- **Platform များ** — Android (VpnService), Windows (system service + TUN / system-proxy), macOS (NetworkExtension — signing လိုတယ်၊ အောက်က ကန့်သတ်ချက်များ ကြည့်ပါ)။ Linux: UI build လုပ်လို့ရပေမယ့် plugin မှာ Linux VPN core မရှိသေးဘူး။

### Server (Cloudflare Worker)

- **VLESS + Trojan over WebSocket + TLS** — Cloudflare edge ပေါ်မှာ run တာမို့ VPS ငှားစရာ၊ ထိန်းစရာ မလိုဘူး။
- **ကိုယ်ပိုင် subscription endpoint** — `/sub/<token>` က node တွေကို format ၃ မျိုးနဲ့ ထုတ်ပေးတယ်:
  - default: base64 share link များ (Solo VPN app သုံးတဲ့ ပုံစံ),
  - `?format=clash`: Clash/Mihomo YAML,
  - `?format=singbox`: sing-box JSON။
- **Port အများကြီး + preferred host များ** — default port တွေက `443, 8443, 2053, 2083, 2087, 2096` ဖြစ်ပြီး routing ပိုကောင်းအောင် preferred Cloudflare hostname/IP တွေ ထည့်လို့ရတယ်။
- **WebSocket early data** (`ed=2048`) — connection latency လျှော့ပေးတယ်။
- **Secret တွေ လုံခြုံတယ်** — UUID, Trojan password, subscription token တွေက Worker environment secret တွေဖြစ်ပြီး git ထဲ လုံးဝ မတင်ဘူး။

---

## Architecture (တည်ဆောက်ပုံ)

```
┌──────────────────────────── Solo VPN app ────────────────────────────┐
│  Flutter UI (မြန်မာ / English, system dark mode)                     │
│      │  subscription import, ping, favourites, settings              │
│      ▼                                                               │
│  solo_vpn_logic (pure Dart)                                          │
│      │  share link parse · sing-box config ထုတ်                      │
│      ▼                                                               │
│  flutter_sing_box plugin  →  sing-box core 1.14.12                   │
│      Android: VpnService · Windows: service + TUN/proxy              │
│      macOS: NetworkExtension                                         │
└──────────────────────────────┬───────────────────────────────────────┘
                               │  VLESS / Trojan
                               │  WebSocket + TLS (early data ed=2048)
                               ▼
┌──────────────────── ကိုယ့် Cloudflare Worker ────────────────────────┐
│  server/  —  VLESS/Trojan WebSocket relay + /sub/<token> endpoint    │
└──────────────────────────────┬───────────────────────────────────────┘
                               ▼
                           Internet
```

**Subscription flow:** Worker ကို တစ်ခါ deploy လုပ်ပြီး secret ၃ ခု (`UUID`, `TROJAN_PASSWORD`, `SUB_TOKEN`) သတ်မှတ်လိုက်ရင် Worker က `https://<ကိုယ့်-worker>/sub/<SUB_TOKEN>` မှာ ကိုယ်ပိုင် subscription ထုတ်ပေးတယ်။ အဲဒီ link ကို app ထဲ paste လုပ်ရင် app က node စာရင်း download လုပ်ပြီး နောက်ပိုင်း Worker ကနေ တိုက်ရိုက် ချိတ်တယ်။ App က subscription ကို အလိုအလျောက် ပြန် fetch လုပ်နိုင်တာမို့ server ဘက် node ပြောင်းရင် ပြန် paste လုပ်စရာ မလိုဘူး။

အသေးစိတ်ကို [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) မှာ ကြည့်ပါ။

---

## Repo layout (ဖိုင်ဖွဲ့စည်းပုံ)

```
solo-vpn/
├── lib/                       Flutter app (Dart package: solo_vpn)
├── packages/
│   └── solo_vpn_logic/        Pure-Dart logic: link parsing, config
│                              ထုတ်ခြင်း, subscription (+ tests)
├── server/                    Cloudflare Worker (VLESS/Trojan + /sub)
│   └── README.md              Server အသေးစိတ်နဲ့ env variable များ
├── docs/
│   ├── ARCHITECTURE.md        Design, data flow, security model
│   └── DEPLOY_MM.md           အဆင့်ဆင့် deploy လမ်းညွှန် (မြန်မာ)
├── assets/icon/               App icon PNG + ICO (tool/make_icon.py)
├── tool/make_icon.py          App icon ပြန်ထုတ်တဲ့ script
├── .github/workflows/         CI (ci.yml) နဲ့ release (release.yml)
├── README.md                  English README
├── README_MM.md               ဒီဖိုင် (မြန်မာ)
└── LICENSE                    GPL-3.0
```

Android application ID: `net.arkaryan.solo_vpn`

---

## Server deploy လုပ်နည်း (အကျဉ်း)

အဆင့်ဆင့် အပြည့်အစုံ မြန်မာလမ်းညွှန်: **[docs/DEPLOY_MM.md](docs/DEPLOY_MM.md)** · Server reference: **[server/README.md](server/README.md)**

1. Cloudflare account အခမဲ့ ဖွင့်ပါ (မရှိသေးရင်)။
2. Worker တစ်ခု ဖန်တီးပြီး [`server/`](server/) ထဲက code ကို deploy လုပ်ပါ — dashboard ထဲ paste လုပ်လည်းရ၊ Wrangler (`wrangler deploy`) နဲ့လည်း ရတယ်။
3. Worker secret တွေ သတ်မှတ်ပါ (dashboard → Settings → Variables, ဒါမှမဟုတ် `wrangler secret put`):
   - `UUID` — ကိုယ်တိုင် generate လုပ်တဲ့ random UUID (VLESS credential),
   - `TROJAN_PASSWORD` — ခိုင်မာတဲ့ random password,
   - `SUB_TOKEN` — subscription URL အတွက် ရှည်တဲ့ random token။
   - Optional: `PROXY_IP`, `PREFERRED_HOSTS`, `PORTS` (default `443,8443,2053,2083,2087,2096`)။
4. Subscription link က `https://<ကိုယ့်-worker-domain>/sub/<SUB_TOKEN>` ဖြစ်တယ်။
5. Solo VPN app ဖွင့်၊ link paste လုပ်၊ node တစ်ခု ရွေး၊ connect လုပ်ပါ။

**`UUID`, `TROJAN_PASSWORD`, `SUB_TOKEN` နဲ့ subscription link ကို လျှို့ဝှက်ထားပါ။** ရတဲ့သူတိုင်း ကိုယ့် Worker ကို သူ့ VPN လို သုံးလို့ရသွားမယ်။

---

## App build လုပ်နည်း

လိုအပ်ချက်များ:

- **Flutter >= 3.44.0 / Dart ^3.12.0** (`flutter_sing_box` 4.4.0 က လိုအပ်တာ)။ Latest stable Flutter သုံးပါ။
- Android: Android SDK + JDK 17။ Windows: C++ desktop workload ပါတဲ့ Visual Studio။ macOS 13+ (Ventura နှင့်အထက်): Xcode (deployment target 13.0 — `flutter_sing_box` က လိုအပ်တာ)။

```bash
git clone <this-repo>
cd solo-vpn
flutter pub get

# ချိတ်ထားတဲ့ device / desktop မှာ run
flutter run

# Release build များ
flutter build apk --release        # Android
flutter build windows --release    # Windows
flutter build macos --release      # macOS (unsigned; VPN အတွက် signing လို)
```

Logic package test (device မလို):

```bash
cd packages/solo_vpn_logic
dart test
```

Server test:

```bash
cd server
node --test
```

CI (`.github/workflows/ci.yml`) က `main` ကို push/PR တိုင်း logic test, `flutter analyze` + app test, Android/Windows/macOS build, server test တွေ run တယ်။ `v*` tag push ရင် `SHA256SUMS` ပါတဲ့ release artifact တွေ build လုပ်တယ် (`.github/workflows/release.yml`)။

---

## Subscription format များ

Worker ရဲ့ `/sub/<token>` endpoint က ဒါတွေ support လုပ်တယ်:

| URL | Format | ဘာအတွက်လဲ |
| --- | --- | --- |
| `/sub/<token>` | base64 share link များ | Solo VPN app (default), client အများစု |
| `/sub/<token>?format=clash` | Clash / Mihomo YAML | Clash မိသားစု client များ |
| `/sub/<token>?format=singbox` | sing-box JSON | sing-box client များ |

Node တွေကို port တစ်ခုချင်း (`PORTS`, default `443,8443,2053,2083,2087,2096`) နဲ့ preferred host (`PREFERRED_HOSTS`, သတ်မှတ်ထားရင်) တစ်ခုချင်းအတွက် VLESS ရော Trojan ရော ထုတ်ပေးပြီး WebSocket early data `ed=2048` ပါတယ်။

App က သီးသန့် share link တွေကိုလည်း parse လုပ်နိုင်တယ်: `vless://`, `vmess://`, `trojan://`, `ss://`, `hysteria2://` (`hy2://` လည်း), `tuic://`။

---

## Support လုပ်တဲ့ protocol နဲ့ platform များ

| | Android | Windows | macOS | Linux |
| --- | --- | --- | --- | --- |
| App UI | ✅ | ✅ | ✅ | ✅ build ရ |
| VPN core (flutter_sing_box နဲ့ sing-box) | ✅ VpnService | ✅ service + TUN / system proxy | ⚠️ NetworkExtension — signing + App Group လို | ❌ plugin မှာ မရှိသေးဘူး |
| Protocol များ (parse + config ထုတ်) | VLESS · VMess · Trojan · Shadowsocks · Hysteria2 · TUIC | အတူတူ | အတူတူ | — |
| ကိုယ့် Worker node များ | VLESS + Trojan over WebSocket + TLS | အတူတူ | အတူတူ | — |
| Chrome extension (`extension/`) | — | ✅ Chrome traffic ကို desktop app (SOCKS5 127.0.0.1:2080) မှတဆင့် သို့မဟုတ် HTTP/SOCKS5 node တိုက်ရိုက် | အတူတူ | ⚠️ HTTP/SOCKS5 node တိုက်ရိုက်သာ (desktop core မရှိသေး) |

---

## Chrome extension

[`extension/`](extension/) က Manifest V3 Chrome extension ဖြစ်တယ် (မြန်မာ
default၊ English ပါ၊ load unpacked ထည့်ရတယ် — [extension/README.md](extension/README.md)
ကြည့်ပါ)။ ရိုးသားတဲ့ ကန့်သတ်ချက်: Chrome extension က VLESS/Trojan ကို
တိုက်ရိုက် မချိတ်နိုင်ဘူး၊ TUN လည်း မလုပ်နိုင်ဘူး။ ဒါကြောင့် Chrome traffic ကို
Solo VPN desktop app ရဲ့ local SOCKS5 inbound (`127.0.0.1:2080`) မှတဆင့်
ပို့ပေးတယ် (node ရွေးချယ်မှုက desktop app ထဲမှာပဲ)၊ သို့မဟုတ် subscription
ထဲက HTTP/SOCKS5 proxy node ကို တိုက်ရိုက် ချိတ်တယ်။

## ရိုးသားတဲ့ ကန့်သတ်ချက်များ (Honest limits)

- **Cloudflare Workers free plan limit တွေ သက်ရောက်တယ်။** Free plan မှာ တစ်နေ့ request နဲ့ CPU limit ရှိလို့ အသုံးများရင် ထိနိုင်တယ်။ ဒါက ကိုယ်ပိုင် VPN ဖြစ်ပြီး public service မဟုတ်ဘူး။
- **UDP က DNS ပဲ ရတယ်။** Worker ကနေဆို UDP traffic က DNS ပဲ ကန့်သတ်ထားတယ်။ Full UDP relay လိုတဲ့ game, call စတာတွေ Worker node တွေနဲ့ အလုပ်မလုပ်ဘူး။
- **macOS signing လိုတယ်။** macOS VPN က App Group ပါတဲ့ NetworkExtension သုံးတာမို့ entitlements နဲ့ သေချာ sign လုပ်ထားတဲ့ build မှာပဲ run တယ် (deployment target 13.0)။ Unsigned CI build က build ရနိုင်ပေမယ့် VPN စလို့ မရဘူး။
- **Windows admin ခွင့်ပြုချက် လိုတယ်။** Windows core က system service (TUN mode) အနေနဲ့ run တာမို့ install/start လုပ်ရင် UAC prompt တက်တယ်။
- **Real device မှာ မစမ်းရသေးဘူး။** V1 ကို local မှာ build လုပ်ပြီး unit test စမ်းထားပေမယ့် deploy လုပ်ထားတဲ့ Worker နဲ့ ဖုန်း/PC အစစ်မှာ end-to-end ချိတ်ဆက် စမ်းသပ်ဖို့ ကျန်သေးတယ်။ အစောပိုင်း build တွေကို test build လို့ပဲ သဘောထားပါ။
- **ကိုယ့် Worker, ကိုယ့်တာဝန်။** Traffic က ကိုယ့် account အောက်က Cloudflare network ကနေ ထွက်တယ်။ Cloudflare terms နဲ့ ကိုယ့်ဒေသ ဥပဒေကို လိုက်နာပါ။

---

## Privacy (ကိုယ်ရေးလုံခြုံမှု)

- **Solo VPN account မရှိဘူး၊ ဗဟို server မရှိဘူး။** ပါဝင်တဲ့ server ဆိုလို့ **ကိုယ့်** Cloudflare account ထဲက Worker ပဲ ရှိတယ်။
- App က subscription, node, setting တွေကို **ကိုယ့် device ပေါ်မှာပဲ** သိမ်းတယ်။
- Subscription token နဲ့ UUID က credential တွေမို့ subscription link ကို password လို သဘောထားပြီး လူသိရှင်ကြား လုံးဝ မမျှဝေပါနဲ့။ ပေါက်ကြားသွားရင် Worker မှာ `SUB_TOKEN` (နဲ့ `UUID`) ကို အသစ်လဲပြီး ပြန် import လုပ်ပါ။

---

## License

Solo VPN ကို **GNU General Public License v3.0 (GPL-3.0)** နဲ့ ထုတ်ထားတယ် — [LICENSE](LICENSE) ကြည့်ပါ။

ဘာလို့ GPL လဲ? App က [sing-box](https://github.com/SagerNet/sing-box) core (GPL-3.0) ကို [`flutter_sing_box`](https://pub.dev/packages/flutter_sing_box) plugin (version 4.4.0, sing-box 1.14.12 ပါ) ကနေ link လုပ်ထားတာမို့ ပေါင်းစပ်ထားတဲ့ app တစ်ခုလုံးလည်း GPL-3.0 ဖြစ်တယ်။ အဲဒီ စည်းကမ်းချက်တွေအတိုင်း သုံး၊ လေ့လာ၊ မျှဝေ၊ ပြင်ဆင်ခွင့် အပြည့်ရှိပါတယ်။
