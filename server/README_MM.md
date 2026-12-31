# Solo VPN — Server (Cloudflare Worker)

ကိုယ်ပိုင် Cloudflare Worker ပေါ်မှာ run တဲ့ ကိုယ်ပိုင် VPN server ပါ။
**VLESS over WebSocket** နဲ့ **Trojan over WebSocket** ကို endpoint တစ်ခုတည်းမှာ
သုံးနိုင်ပြီး Solo VPN app (သို့) တခြား client ထဲ ကူးထည့်ရမယ့် subscription
လင့်ခ်တွေ (base64, Clash, sing-box) ကိုလည်း ထုတ်ပေးပါတယ်။

ဒါက **ကိုယ့် Cloudflare account မှာ ကိုယ်တိုင်သုံးဖို့** ပဲ ဖြစ်ပါတယ်။
Cloudflare plan limit အတွင်းမှာ အခမဲ့ run နိုင်ပြီး ရောင်းတာ၊ admin panel၊
ငွေပေးချေတာ၊ licence system ဘာမှ မပါပါဘူး။ Secret တွေကို လျှို့ဝှက်ထားပါ —
UUID, Trojan password, subscription token ကို သိတဲ့သူတိုင်း ဒီ server ကို
သုံးနိုင်ပါတယ်။

> English version: [README.md](README.md)

## ဘာတွေ လုပ်နိုင်လဲ

- **VLESS + WebSocket + TLS** (TCP)၊ WebSocket early data (`?ed=2048`) ပါပါတယ်။
- `TROJAN_PASSWORD` သတ်မှတ်ထားရင် Worker တစ်ခုတည်းမှာ
  **Trojan + WebSocket + TLS** (TCP) လည်း ရပါတယ်။
- **UDP က DNS ပဲ ရပါတယ်** — port 53 UDP ကို DNS-over-HTTPS
  (`https://cloudflare-dns.com/dns-query`) ကနေ forward လုပ်ပေးပါတယ်။
  တခြား UDP (game, voice call, QUIC စတာ) တွေကို ငြင်းပယ်ပါတယ် —
  Workers က raw UDP ပို့လို့ မရလို့ပါ။ VLESS ရော Trojan ရော အတူတူပါပဲ။
- **Subscription** ကို `/sub/<token>` မှာ ရပါတယ် — ပုံမှန်က base64 link list၊
  `?format=clash` ဆို Clash YAML၊ `?format=singbox` ဆို sing-box JSON ပါ။
  Node တွေကို `PREFERRED_HOSTS` × `PORTS` ပေါင်းစပ်မှုတိုင်းအတွက် ထုတ်ပေးပါတယ်။
- **Status page** က `/` မှာပါ — သာမန်ဧည့်သည်အတွက် အထွေထွေပဲ ပြပြီး
  `/?token=<SUB_TOKEN>` နဲ့ ဖွင့်မှ ကိုယ့် subscription လင့်ခ်တွေ မြင်ရပါတယ်။
- Open proxy မဟုတ်ပါဘူး — `UUID` မှန်မှန်ကန်ကန် မရှိရင် VLESS ကို ငြင်းပါတယ်၊
  `TROJAN_PASSWORD` မရှိရင် Trojan ပိတ်ထားပါတယ်၊ `SUB_TOKEN` မမှန်ရင် `/sub` က
  404 ပဲ ပြန်ပြီး status page မှာလည်း လျှို့ဝှက်တာ ဘာမှ မပြပါဘူး။

## Configuration (သတ်မှတ်ရမယ့်အရာများ)

| နာမည် | လိုအပ်လား | Secret လား | အဓိပ္ပာယ် |
|---|---|---|---|
| `UUID` | VLESS အတွက် လိုပါတယ် | ဟုတ်ပါတယ် | VLESS user UUID |
| `SUB_TOKEN` | Subscription အတွက် လိုပါတယ် | ဟုတ်ပါတယ် | `/sub/<token>` URL ထဲက token။ ရှည်ပြီး random ဖြစ်တာ သုံးပါ။ |
| `TROJAN_PASSWORD` | မလိုပါ | ဟုတ်ပါတယ် | ဒီ password နဲ့ Trojan ကို ဖွင့်ပေးပါတယ်။ မသတ်မှတ်ရင် Trojan ပိတ်ထားပါတယ်။ |
| `WS_PATH` | မလိုပါ | မဟုတ်ပါ | Client က dial လုပ်ရမယ့် WebSocket path။ ပုံမှန် `/` ပါ။ |
| `PREFERRED_HOSTS` | မလိုပါ | မဟုတ်ပါ | Subscription ထဲက node address အဖြစ် သုံးမယ့် preferred IP/domain များ (comma ခြားပါ)။ ပုံမှန်က Worker ရဲ့ hostname ပဲ ဖြစ်ပါတယ်။ |
| `PORTS` | မလိုပါ | မဟုတ်ပါ | Subscription မှာ ပြမယ့် port များ (comma ခြားပါ)။ ပုံမှန် `443,8443,2053,2083,2087,2096` (Cloudflare HTTPS port များ) |
| `PROXY_IP` | မလိုပါ | မဟုတ်ပါ | Destination ကို တိုက်ရိုက် ချိတ်မရတဲ့အခါ dial လုပ်မယ့် fallback relay `host` (သို့) `host:port`။ အောက်မှာ ရှင်းထားပါတယ်။ |

ဒီ README နဲ့ `.dev.vars.example` ထဲက ဥပမာတန်ဖိုးတွေ (ဥပမာ UUID
`11111111-2222-4333-8444-555555555555` — **EXAMPLE ONLY / ဥပမာသက်သက်**) က
placeholder တွေပဲ ဖြစ်ပါတယ်။ အဲဒါတွေနဲ့ deploy မလုပ်ပါနဲ့ — ကိုယ်ပိုင်
အသစ် ထုတ်သုံးပါ။

### `PROXY_IP` အကြောင်း

Destination တချို့ကို Cloudflare ကနေ တိုက်ရိုက် မရောက်နိုင်ပါဘူး။
`PROXY_IP` သတ်မှတ်ထားရင် တိုက်ရိုက် TCP connection ကျရှုံးတဲ့အခါ Worker က
အဲဒီ host ကို အစားထိုး dial လုပ်ပြီး (port မရေးထားရင် destination port ကိုပဲ
သုံးပါတယ်) မူရင်း payload ကို မပြောင်းဘဲ ပို့ပါတယ်။ ဒါက အဲဒီ relay endpoint က
payload ထဲက TLS SNI / HTTP Host ကို ကြည့်ပြီး route လုပ်ပေးမှ အလုပ်ဖြစ်ပါတယ် —
အဲဒီလို relay IP တွေကို ပုံမှန်သုံးတဲ့ နည်းလမ်းပါ။ သာမန် SOCKS/HTTP proxy
မဟုတ်သလို တိုက်ရိုက် connection အောင်မြင်နေသရွေ့ ဘာမှ မလုပ်ပါဘူး။
ယုံကြည်ရတဲ့ relay မရှိရင် မသတ်မှတ်ဘဲ ထားပါ — အဲဒီ relay က သူသယ်တဲ့
connection တွေရဲ့ destination နာမည်တွေကို မြင်နိုင်ပါတယ်။

### Preferred host အကြောင်း

Preferred host ဆိုတာ client က အရင် dial လုပ်တဲ့ address သက်သက်ပါပဲ။
TLS SNI နဲ့ WebSocket Host header က ကိုယ့် Worker domain ကိုပဲ ညွှန်နေတာမို့
Cloudflare က connection ကို ကိုယ့် Worker ဆီ route လုပ်ပေးပါတယ်။
ကိုယ့် network အတွက် မြန်တဲ့ Cloudflare IP/domain တွေ ထည့်ရင် speed
ကောင်းလာနိုင်ပေမဲ့ မှားတဲ့/ဟောင်းတဲ့ entry က ချိတ်လို့မရရုံပါပဲ —
ပုံမှန် (Worker ရဲ့ hostname) က အမြဲ အလုပ်လုပ်ပါတယ်။

## Deploy နည်း A: Wrangler CLI (အကြံပြုပါတယ်)

Node.js 20+ နဲ့ Cloudflare account လိုပါတယ်။

1. Wrangler install လုပ်ပြီး login ဝင်ပါ:

   ```bash
   npm install -g wrangler   # ဒါမှမဟုတ် အောက်မှာ npx wrangler သုံးပါ
   wrangler login
   ```

2. UUID နဲ့ subscription token ထုတ်ပါ:

   ```bash
   node -e "console.log(crypto.randomUUID())"          # UUID
   node -e "console.log(crypto.randomBytes(24).toString('hex'))"  # SUB_TOKEN ဥပမာ
   ```

   (Windows PowerShell မှာဆို `[guid]::NewGuid()` ကလည်း UUID ထုတ်ပေးပါတယ်။)

3. ဒီ `server/` folder ကနေ Worker ရှိလာအောင် အရင် deploy လုပ်ပါ:

   ```bash
   npx wrangler deploy
   ```

4. Secret တွေ သတ်မှတ်ပါ (တန်ဖိုးတစ်ခုချင်းစီ paste လုပ်ဖို့ မေးပါလိမ့်မယ်):

   ```bash
   npx wrangler secret put UUID
   npx wrangler secret put SUB_TOKEN
   npx wrangler secret put TROJAN_PASSWORD   # optional, Trojan ဖွင့်ဖို့
   ```

5. Secret တွေ နေရာကျအောင် နောက်တစ်ခါ deploy လုပ်ပါ:

   ```bash
   npx wrangler deploy
   ```

   Wrangler က Worker URL ကို ပြပေးပါလိမ့်မယ်၊ ဥပမာ
   `https://solo-vpn.<your-subdomain>.workers.dev` ပါ။

Optional variable တွေ (`WS_PATH`, `PREFERRED_HOSTS`, `PORTS`, `PROXY_IP`) ကို
`wrangler.toml` ရဲ့ `[vars]` အောက်မှာ uncomment လုပ်ပြီး သတ်မှတ်နိုင်သလို
dashboard ရဲ့ **Settings → Variables and Secrets** မှာလည်း သတ်မှတ်နိုင်ပါတယ်။

## Deploy နည်း B: Cloudflare dashboard (paste လုပ်နည်း)

`src/` ထဲက source က ES module အများကြီး ဖြစ်ပြီး dashboard editor က
file တစ်ခုတည်းပဲ လက်ခံတာမို့ အသင့်သုံး single-file bundle ကို
[`worker-bundle.js`](worker-bundle.js) အဖြစ် repo ထဲမှာ ထည့်ထားပြီးသားပါ။
ဘာမှ build လုပ်စရာ မလိုပါဘူး — ဒီ raw link ကို ဖွင့်ပြီး အကြောင်းအရာ
အားလုံးကို copy ကူးပါ:

<https://raw.githubusercontent.com/hidecard/solo-vpn/main/server/worker-bundle.js>

ပြီးရင်:

1. Cloudflare dashboard မှာ **Workers & Pages → Create → Worker** သွားပြီး
   နာမည်ကို `solo-vpn` ပေးကာ starter ကို deploy လုပ်ပါ။
2. **Edit code** ဖွင့်ပြီး starter code ကို ဖျက်၊ အထက်ပါ raw link က
   `server/worker-bundle.js` အကြောင်းအရာ အားလုံးကို paste လုပ်ပြီး
   **Deploy** နှိပ်ပါ။ (`src/` ထဲက file အများကြီးကို မဟုတ်ပါ။)
3. Worker ရဲ့ **Settings → Variables and Secrets** မှာ `UUID` နဲ့ `SUB_TOKEN`
   secret တွေ ထည့်ပါ (လိုချင်ရင် `TROJAN_PASSWORD` လည်း) — တစ်ခုချင်းစီကို
   **Secret** type ရွေးပါ။ Optional variable တွေကို plain text အဖြစ် ထည့်ပါ။
4. Dashboard က တောင်းရင် redeploy လုပ်ပါ။

`src/` ထဲက code update လုပ်တိုင်း ဒီ `server/` folder ထဲမှာ
`npm run bundle` နဲ့ bundle ကို ပြန်ထုတ်၊ update ဖြစ်တဲ့
`worker-bundle.js` ကို commit လုပ်ပြီး ပြန် paste လုပ်ရပါမယ်
(ဒါမှမဟုတ် အဲဒါကို အလိုအလျောက် လုပ်ပေးတဲ့ Wrangler ကို ပြောင်းသုံးပါ)။

## Custom domain (optional)

Dashboard မှာ Worker → **Settings → Domains & Routes** ဖွင့်ပြီး ကိုယ့် account
ထဲက zone တစ်ခုပေါ်မှာ custom domain (သို့) route ထည့်ပါ။ Code မှာ ဘာမှ
ပြောင်းစရာ မလိုပါဘူး — subscription link, SNI, Host header တွေကို request
ရောက်လာတဲ့ hostname ကနေ ထုတ်ပေးတာမို့ subscription ကို custom domain ကနေ
တစ်ခါ ယူလိုက်ရင် node တွေက အဲဒီ domain ကို ညွှန်ပါလိမ့်မယ်။

## Subscription လင့်ခ် ယူနည်း

Worker URL ကို token နဲ့ ဖွင့်ပါ:

```text
https://solo-vpn.<your-subdomain>.workers.dev/?token=YOUR_SUB_TOKEN
```

Page မှာ လင့်ခ် သုံးခု ပြပါလိမ့်မယ်:

- **Subscription (base64)** — Solo VPN app ထဲ (သို့) base64 subscription
  လက်ခံတဲ့ client ထဲ ကူးထည့်ပါ။
- **Clash** (`?format=clash`) — Clash / Mihomo profile URL ပါ။
- **sing-box** (`?format=singbox`) — sing-box config URL ပါ။

လင့်ခ်တွေကို တိုက်ရိုက်လည်း သုံးနိုင်ပါတယ်:

```text
https://solo-vpn.<your-subdomain>.workers.dev/sub/YOUR_SUB_TOKEN
https://solo-vpn.<your-subdomain>.workers.dev/sub/YOUR_SUB_TOKEN?format=clash
https://solo-vpn.<your-subdomain>.workers.dev/sub/YOUR_SUB_TOKEN?format=singbox
```

Node တစ်ခုချင်းစီက `Solo VPN CF <host>:<port>` ပုံစံပါ (Trojan ဖွင့်ထားရင်
`Solo VPN Trojan CF <host>:<port>` လည်း ပါပါတယ်)။ Client မှာ node တစ်ခု
ရွေးပြီး connect လုပ်ပါ — တစ်ခုက နှေးနေရင်/ပိတ်ခံထားရရင် တခြား port/host ကို
စမ်းကြည့်ပါ။

Subscription response မှာ `subscription-userinfo` က သုညတွေနဲ့
`profile-update-interval: 24` ပါပါတယ်။ Usage ကို မှတ်တမ်းမတင်ပါဘူး —
သုညတွေက client အတွက် "unlimited, သက်တမ်းကုန်ရက် မရှိ" လို့ အဓိပ္ပာယ်ရပြီး
quota မရှိတဲ့ ကိုယ်ပိုင် server အတွက် အဲဒါက အမှန်ပါပဲ။ Traffic စာရင်းလည်း
မရှိ၊ သက်တမ်းကုန်ရက်လည်း မရှိပါဘူး။

## Local development နဲ့ test

```bash
cp .dev.vars.example .dev.vars   # EXAMPLE တန်ဖိုးအားလုံးကို အစားထိုးပါ
npm test                          # node --test, network မလိုပါ
npm run dev                       # npx wrangler dev
```

Test တွေက pure module တွေနဲ့ `connect()` ကို mock လုပ်ထားတဲ့ handler ကို
import လုပ်ပါတယ် — `cloudflare:sockets` ကို လုံးဝ မဖွင့်ပါဘူး။
VLESS/Trojan header parser, SHA-224 known-answer vector, subscription
ထုတ်လုပ်မှု, token gate, early-data decode, TCP relay, `PROXY_IP` fallback,
DNS-over-HTTPS forwarding တွေကို စစ်ထားပါတယ်။

## Project ဖွဲ့စည်းပုံ

```text
src/worker.js        Worker entry point (cloudflare:sockets ကို ချိတ်ပါတယ်)
src/handler.js       Route များ + WebSocket tunnel session (deps inject လုပ်ထား)
src/vless.js         VLESS header parse + UDP length framing
src/trojan.js        Trojan header parse + UDP framing
src/sha224.js        FIPS 180-4 ကနေ SHA-224 (Workers မှာ SHA-224 မရှိပါ)
src/subscription.js  Node list + base64 / Clash / sing-box generator များ
src/page.js          Root status page (မြန်မာ + English)
src/dns.js           UDP DNS အတွက် DNS-over-HTTPS forwarding
src/util.js          Byte/base64/UUID/address helper များ
test/                node --test suite များ
wrangler.toml        Worker နာမည်, entry, compatibility date
.dev.vars.example    EXAMPLE local variable များ (.dev.vars အဖြစ် ကူးပါ)
```

## ရိုးရိုးသားသား ကန့်သတ်ချက်များ

- **Cloudflare plan limit တွေ သက်ရောက်ပါတယ်။** Workers free plan မှာ
  နေ့စဉ် request နဲ့ CPU limit ရှိပါတယ် (အရေအတွက်အတိအကျကို Cloudflare ရဲ့
  လက်ရှိ pricing page မှာ ကြည့်ပါ)။ WebSocket tunnel ကြာကြာဖွင့်ထားတာက
  request တစ်ခုတည်းပေမဲ့ အသုံးများရင် plan limit ထိနိုင်ပြီး limit reset
  မဖြစ်မချင်း (သို့) upgrade မလုပ်မချင်း connection တွေ ရပ်သွားပါလိမ့်မယ်။
  ဒီ server က အဲဒီ limit တွေကို ကျော်လွှားဖို့ မကြိုးစားပါဘူး။
- **UDP အစစ် မရပါဘူး။** DNS (port 53) ပဲ DNS-over-HTTPS ကနေ ရပါတယ်။
  Game, call နဲ့ တခြား UDP traffic တွေ ဒီ server ကနေ အလုပ်မလုပ်ပါဘူး။
- **Destination တချို့ကို Cloudflare ကနေ မရောက်နိုင်ပါဘူး။** Site က
  Cloudflare IP range တွေကို ပိတ်ထားနိုင်သလို တိုက်ရိုက် connection က
  တခြားအကြောင်းနဲ့လည်း ကျရှုံးနိုင်ပါတယ်။ `PROXY_IP` ကသာ fallback ဖြစ်ပြီး
  SNI/Host နဲ့ route လုပ်တဲ့ relay ရှိမှသာ အလုပ်ဖြစ်ပါတယ်။
- **Speed က Cloudflare routing ပေါ် မူတည်ပါတယ်** — ကိုယ်၊ dial လုပ်တဲ့
  preferred host နဲ့ destination ကြားက လမ်းကြောင်းပါ။ Speed အာမခံချက်
  မဟုတ်ပါဘူး။
- **Terms of service:** ကိုယ့် Cloudflare account မှာ ကိုယ်တိုင်သုံးဖို့ပဲ run ပြီး
  Cloudflare ရဲ့ စည်းကမ်းတွေကို လိုက်နာပါ။ Access ကို ပြန်မရောင်းပါနဲ့၊
  secret တွေကို လူသိရှင်ကြား မမျှဝေပါနဲ့ — account အန္တရာယ်ရှိသလို
  ကိုယ့် Worker က သူများရဲ့ open proxy ဖြစ်သွားပါလိမ့်မယ်။
- Secret ပေါက်ကြားသွားရင် အသစ်လဲပါ (`wrangler secret put` ပြန်လုပ်ပါ /
  dashboard မှာ ပြင်ပါ) ပြီး subscription အသစ် ပြန်ယူပါ — လင့်ခ်ဟောင်းတွေ
  အလုပ်မလုပ်တော့ပါဘူး။
