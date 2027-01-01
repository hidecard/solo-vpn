# Solo VPN Server Deploy လုပ်နည်း (Cloudflare Worker)

> Note: Production Worker was recreated 2027-01-01 and deploys via Workers Builds from main (root: server).

ဒီလမ်းညွှန်က Solo VPN ရဲ့ server (Cloudflare Worker) ကို ကိုယ့် Cloudflare account ထဲ deploy လုပ်ပြီး subscription link ထုတ်ယူကာ app ထဲ ထည့်သုံးတဲ့ အထိ အဆင့်ဆင့် ရှင်းပြထားပါတယ်။

အချိန်ကြာမှု: ပထမဆုံးအကြိမ်ဆို မိနစ် ၁၅ ခန့်။ ကုန်ကျစရိတ်: Cloudflare Workers free plan နဲ့ ရပါတယ် (limit တွေတော့ ရှိတယ်၊ အောက်ဆုံးမှာ ကြည့်ပါ)။

> ⚠️ **ဥပမာ တန်ဖိုးများ သတိပြုရန်:** ဒီစာမျက်နှာထဲက UUID / token / password ဥပမာတွေက **ဥပမာသက်သက်ပဲ** ဖြစ်ပါတယ်။ အဲဒီအတိုင်း လုံးဝ မသုံးပါနဲ့ — လူတိုင်း သိတဲ့ တန်ဖိုး ဖြစ်သွားပြီး ကိုယ့် Worker ကို သူများ သုံးလို့ရသွားမယ်။ ကိုယ်ပိုင် random တန်ဖိုးတွေ ထုတ်ပြီး သုံးပါ။

---

## အဆင့် ၁ — Cloudflare account ဖွင့်ပါ

1. [dash.cloudflare.com](https://dash.cloudflare.com) ကို သွားပြီး account အခမဲ့ ဖွင့်ပါ (email နဲ့ password)။
2. Email verification လုပ်ပြီး dashboard ထဲ ဝင်ပါ။

Domain ဝယ်စရာ မလိုပါဘူး — Worker က `*.workers.dev` subdomain အခမဲ့ ရပါတယ်။ (ကိုယ်ပိုင် domain ရှိရင် နောက်ပိုင်း ချိတ်လို့ရတယ်၊ အဆင့် ၇ ကြည့်ပါ။)

## အဆင့် ၂ — Secret တန်ဖိုးတွေ အရင် ထုတ်ထားပါ

တန်ဖိုး ၃ ခု လိုပါတယ်:

| နာမည် | ဘာလဲ | ဘယ်လို ထုတ်ရမလဲ |
| --- | --- | --- |
| `UUID` | VLESS credential | UUID v4 အသစ် generate လုပ်ပါ |
| `TROJAN_PASSWORD` | Trojan password | ရှည်ပြီး random ဖြစ်တဲ့ စာသား |
| `SUB_TOKEN` | Subscription URL ရဲ့ လျှို့ဝှက် token | ရှည်ပြီး random ဖြစ်တဲ့ စာသား (အနည်းဆုံး စာလုံး ၃၂ လုံး) |

**UUID ထုတ်နည်း** (တစ်ခုခု သုံးပါ):

- Windows PowerShell: `[guid]::NewGuid().ToString()`
- macOS / Linux terminal: `uuidgen` (စာလုံးအသေး ပြောင်းသုံးပါ)
- Online: [uuidgenerator.net](https://www.uuidgenerator.net/) လို site မှာ generate လုပ်ပါ — ဒါပေမယ့် ကိုယ့် machine မှာ ထုတ်တာ ပိုလုံခြုံတယ်။

**Random token/password ထုတ်နည်း:**

- macOS / Linux: `openssl rand -hex 24`
- Windows PowerShell: `-join ((48..57)+(97..122) | Get-Random -Count 40 | ForEach-Object {[char]$_})`

ဥပမာ ပုံစံ (ဒါတွေ **မသုံးပါနဲ့**၊ ပုံစံပြတာပဲ):

```
UUID            = 11111111-2222-4333-8444-555555555555   ← ဥပမာသက်သက်
TROJAN_PASSWORD = example-password-do-not-use-123        ← ဥပမာသက်သက်
SUB_TOKEN       = example-token-do-not-use-abcdef        ← ဥပမာသက်သက်
```

ထုတ်ထားတဲ့ တန်ဖိုးတွေကို လုံခြုံတဲ့ နေရာ (password manager) မှာ သိမ်းထားပါ။ ဘယ်သူ့ကိုမှ မမျှဝေပါနဲ့။

## အဆင့် ၃ — Worker ဖန်တီးပြီး code deploy လုပ်ပါ

နည်းလမ်း ၂ ခု ရှိတယ်။ ကြိုက်တာ ရွေးပါ။

### နည်းလမ်း A — Dashboard ထဲ paste လုပ်ခြင်း (အလွယ်ဆုံး)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Create Worker**။
2. နာမည်ပေးပါ (ဥပမာ `solo-vpn` — ဒီနာမည်က `solo-vpn.<ကိုယ့်-subdomain>.workers.dev` ဖြစ်သွားမယ်) → **Deploy** (default code နဲ့ အရင် deploy ဖြစ်သွားမယ်)။
3. Worker code ကို file တစ်ခုတည်းအဖြစ် bundle လုပ်ထားပြီးသား [`server/worker-bundle.js`](../server/worker-bundle.js) ရှိပါတယ်။ ဒီ raw link ကို ဖွင့်ပြီး အကြောင်းအရာ အားလုံးကို copy ကူးပါ:
   <https://raw.githubusercontent.com/hidecard/solo-vpn/main/server/worker-bundle.js>
4. **Edit code** ကို နှိပ်ပြီး editor ထဲက code အားလုံး ဖျက်ကာ copy ကူးထားတဲ့ `server/worker-bundle.js` အကြောင်းအရာ အားလုံးကို paste လုပ်ပါ။ (`server/src/` ထဲက file အများကြီးကို တစ်ခုချင်း paste လုပ်စရာ မလိုပါဘူး — dashboard editor က file တစ်ခုတည်းပဲ လက်ခံပါတယ်။)
5. **Deploy** နှိပ်ပါ။

### နည်းလမ်း B — Wrangler CLI နဲ့ deploy လုပ်ခြင်း

Computer မှာ Node.js ရှိရင်:

```bash
cd server
npm install -g wrangler   # တစ်ခါပဲ install လုပ်ရ
wrangler login            # browser ပွင့်လာပြီး Cloudflare login လုပ်ရ
wrangler deploy
```

Deploy အောင်မြင်ရင် Worker URL (ဥပမာ `https://solo-vpn.<subdomain>.workers.dev`) ပြပေးမယ်။

## အဆင့် ၄ — Secret တွေ သတ်မှတ်ပါ

### Dashboard ကနေ

1. ကိုယ့် Worker → **Settings** → **Variables and Secrets**။
2. **Add** နှိပ်ပြီး တစ်ခုချင်း ထည့်ပါ — type ကို **Secret** ရွေးပါ:
   - `UUID` = အဆင့် ၂ မှာ ထုတ်ထားတဲ့ UUID
   - `TROJAN_PASSWORD` = ထုတ်ထားတဲ့ password
   - `SUB_TOKEN` = ထုတ်ထားတဲ့ token
3. **Save / Deploy** လုပ်ပါ။

### Wrangler ကနေ

```bash
cd server
wrangler secret put UUID
wrangler secret put TROJAN_PASSWORD
wrangler secret put SUB_TOKEN
```

တစ်ခုချင်းစီမှာ တန်ဖိုး paste လုပ်ပြီး Enter နှိပ်ပါ။

> Secret တွေ မသတ်မှတ်ရသေးရင် Worker က subscription မထုတ်ပေးဘူး၊ connection လည်း လက်မခံဘူး — ဒါက လုံခြုံရေးအတွက် တမင် လုပ်ထားတာပါ။

## အဆင့် ၅ — Subscription link ယူပြီး စမ်းပါ

Subscription link ပုံစံက:

```
https://<ကိုယ့်-worker-domain>/sub/<SUB_TOKEN>
```

ဥပမာ (ဥပမာသက်သက်): `https://solo-vpn.example.workers.dev/sub/example-token-do-not-use-abcdef`

Browser မှာ အဲဒီ link ကို ဖွင့်ကြည့်ပါ။ Base64 စာသားရှည်ကြီး တစ်ခု ပေါ်လာရင် အလုပ်လုပ်နေပါပြီ။ (အဲဒါက node စာရင်းကို encode လုပ်ထားတာပါ။)

တခြား format တွေ လိုရင်:

- Clash/Mihomo အတွက်: link နောက်မှာ `?format=clash` ထည့်ပါ
- sing-box အတွက်: `?format=singbox` ထည့်ပါ

Token မှားရင် error ပြမယ် — ဒါ ပုံမှန်ပါ၊ token အမှန်ပဲ အလုပ်လုပ်အောင် လုပ်ထားတာပါ။

## အဆင့် ၆ — Solo VPN app ထဲ ထည့်ပါ

1. Solo VPN app ဖွင့်ပါ။
2. **Subscription ထည့်ရန်** (Add subscription) ကို နှိပ်ပြီး အဆင့် ၅ က link ကို paste လုပ်ပါ။
3. Node စာရင်း ပေါ်လာမယ် (port အမျိုးမျိုးနဲ့ VLESS/Trojan node တွေ)။
4. **Ping** စမ်းပြီး အမြန်ဆုံး node ကို ရွေးပါ။
5. **Connect** နှိပ်ပါ။ Android ဆိုရင် VPN ခွင့်ပြုချက် dialog တက်လာမယ် — **OK / Allow** နှိပ်ပါ။ Windows ဆိုရင် service install အတွက် UAC prompt တက်နိုင်တယ် — **Yes** နှိပ်ပါ။
6. Browser မှာ ကိုယ့် IP ပြောင်းသွားလား စစ်ကြည့်ပါ (ဥပမာ `ifconfig.me` လို site)။

App ထဲမှာ subscription auto-update ကို ဖွင့်ထားရင် နောက်ပိုင်း server ဘက် ပြောင်းလဲမှုတွေ အလိုအလျောက် ရောက်လာမယ်။

## အဆင့် ၇ — (Optional) ကိုယ်ပိုင် domain ချိတ်ပါ

ကိုယ်ပိုင် domain က Cloudflare မှာ ရှိရင် Worker ကို subdomain တစ်ခု ပေးလို့ရတယ် (ဥပမာ `vpn.example.com`):

1. Worker → **Settings** → **Domains & Routes** → **Add** → **Custom Domain**။
2. Subdomain ရိုက်ထည့်ပြီး ချိတ်ပါ။ DNS record နဲ့ TLS certificate ကို Cloudflare က အလိုအလျောက် လုပ်ပေးတယ်။
3. Subscription link က `https://vpn.example.com/sub/<SUB_TOKEN>` ဖြစ်သွားမယ် — app ထဲမှာ link အသစ်နဲ့ ပြန် import လုပ်ပါ။

## အဆင့် ၈ — (Optional) PREFERRED_HOSTS နဲ့ PROXY_IP

Routing ပိုကောင်းအောင် ဒီ optional variable တွေ ထည့်လို့ရတယ် (အဆင့် ၄ လိုပဲ dashboard/Wrangler ကနေ သတ်မှတ်ပါ):

| နာမည် | အဓိပ္ပာယ် |
| --- | --- |
| `PREFERRED_HOSTS` | Node တွေမှာ သုံးမယ့် preferred Cloudflare hostname/IP စာရင်း (comma ခြား)။ ကိုယ့် ဒေသနဲ့ အနီးဆုံး/အမြန်ဆုံး host တွေ ထည့်ရင် node တွေ ပိုများလာပြီး ရွေးစရာ ပိုရတယ် |
| `PROXY_IP` | Worker ကနေ ထွက်တဲ့ traffic အတွက် သုံးမယ့် proxy IP (advanced; မသေချာရင် မထည့်ပါနဲ့) |
| `PORTS` | Node ထုတ်မယ့် port စာရင်း။ Default: `443,8443,2053,2083,2087,2096` — ပုံမှန်အားဖြင့် ပြောင်းစရာ မလိုဘူး |

Variable ပြောင်းပြီးရင် app ထဲမှာ subscription ကို refresh လုပ်ပါ (ဒါမှမဟုတ် auto-update စောင့်ပါ)။

---

## ပြဿနာ ဖြေရှင်းခြင်း (Troubleshooting)

| ပြဿနာ | စစ်ဆေးရန် |
| --- | --- |
| Subscription link ဖွင့်ရင် error / 404 | Token မှန်လား ပြန်စစ်ပါ (အပို space ပါသွားတတ်တယ်)။ Secret ၃ ခု သတ်မှတ်ပြီး deploy ပြီးပြီလား စစ်ပါ |
| Link က base64 ပေါ်တယ်၊ app မှာ node မပေါ်ဘူး | Link အပြည့်အစုံ paste လုပ်မိလား စစ်ပါ။ App မှာ subscription refresh လုပ်ကြည့်ပါ |
| Connect လုပ်ရင် ချက်ချင်း ပြတ်တယ် | `UUID` က Worker secret နဲ့ node ထဲက UUID တူလား (subscription ပြန် import လုပ်ပါ)။ တခြား port node (ဥပမာ 8443, 2053) စမ်းကြည့်ပါ |
| ချိတ်မိတယ် ဒါပေမယ့် အရမ်းနှေးတယ် | Ping အနည်းဆုံး node ရွေးပါ။ `PREFERRED_HOSTS` ထည့်ကြည့်ပါ။ Cloudflare free plan limit ထိနေလား dashboard မှာ စစ်ပါ |
| Game / voice call အလုပ်မလုပ်ဘူး | Worker ကနေ UDP က DNS ပဲ ရပါတယ် — ဒါက ကန့်သတ်ချက်ပါ၊ bug မဟုတ်ဘူး |
| Windows မှာ connect မရဘူး | UAC prompt မှာ Yes နှိပ်ခဲ့လား၊ service run နေလား စစ်ပါ။ System-proxy mode နဲ့ စမ်းကြည့်ပါ |
| macOS မှာ VPN မစဘူး | macOS က signing + NetworkExtension entitlement လိုပါတယ် — unsigned build မှာ VPN မရတာ ပုံမှန်ပါ |
| တစ်နေ့လုံး သုံးပြီးမှ ရပ်သွားတယ် | Workers free plan ရဲ့ တစ်နေ့ request limit ထိနိုင်တယ်။ နောက်နေ့ ပြန်ရမယ်၊ ဒါမှမဟုတ် Cloudflare paid plan စဉ်းစားပါ |

**Secret ပေါက်ကြားသွားရင်:** Worker မှာ `SUB_TOKEN` (လိုအပ်ရင် `UUID` နဲ့ `TROJAN_PASSWORD` ပါ) အသစ်လဲပြီး deploy လုပ်ပါ၊ ပြီးရင် app ထဲမှာ subscription link အသစ်နဲ့ ပြန် import လုပ်ပါ။ Link အဟောင်း ချက်ချင်း အလုပ်မလုပ်တော့ပါဘူး။

---

## ကန့်သတ်ချက်များ (ရိုးရိုးသားသား)

- Cloudflare Workers **free plan limit** တွေ သက်ရောက်တယ် (တစ်နေ့ request အရေအတွက်၊ CPU time)။
- **UDP က DNS ပဲ** ရတယ်။
- ဒါက **ကိုယ်ပိုင်သုံးဖို့** ဖြစ်တယ် — subscription link ကို လူအများကြီး မျှဝေရင် limit မြန်မြန် ကုန်ပြီး ကိုယ့် account ပါ ထိခိုက်နိုင်တယ်။
- Cloudflare ရဲ့ terms နဲ့ ကိုယ့်ဒေသ ဥပဒေကို လိုက်နာပါ။
