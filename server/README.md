# Solo VPN — Server (Cloudflare Worker)
Production deploy: Cloudflare Workers Builds from main (root directory: server, deploy command: npx wrangler deploy).


A personal VPN server that runs on your own Cloudflare Worker. It speaks
**VLESS over WebSocket** and **Trojan over WebSocket** on the same endpoint,
and serves subscription links (base64, Clash, sing-box) that you paste into
the Solo VPN app or another compatible client.

This is for **your own personal use on your own Cloudflare account**. It is
free to run within Cloudflare's plan limits, and there is no selling, admin
panel, payment, or licence system. Keep your secrets private: anyone who
learns your UUID, Trojan password, or subscription token can use your server.

> မြန်မာလို ဖတ်ချင်ရင် [README_MM.md](README_MM.md) ကို ကြည့်ပါ။

## What it does

- **VLESS + WebSocket + TLS** (TCP), with WebSocket early data (`?ed=2048`).
- **Trojan + WebSocket + TLS** (TCP) in the same Worker, when
  `TROJAN_PASSWORD` is set.
- **UDP is DNS-only**: UDP to port 53 is forwarded through
  DNS-over-HTTPS (`https://cloudflare-dns.com/dns-query`). All other UDP
  (games, voice calls, QUIC, …) is rejected — Workers cannot send raw UDP.
  This applies to both VLESS and Trojan.
- **Subscriptions** at `/sub/<token>`: default base64 link list,
  `?format=clash` for Clash YAML, `?format=singbox` for sing-box JSON.
  Nodes are generated for every `PREFERRED_HOSTS` × `PORTS` combination.
- **Status page** at `/`: generic for visitors; open `/?token=<SUB_TOKEN>`
  to see your subscription links.
- No open proxy: without a valid `UUID`, VLESS is rejected; without
  `TROJAN_PASSWORD`, Trojan is disabled; without the correct `SUB_TOKEN`,
  `/sub` returns a plain 404 and the status page shows nothing private.

## Configuration

| Name | Required | Secret? | Meaning |
|---|---|---|---|
| `UUID` | Yes, for VLESS | Yes | VLESS user UUID. |
| `SUB_TOKEN` | Yes, for subscriptions | Yes | Token in the `/sub/<token>` URL. Use a long random string. |
| `TROJAN_PASSWORD` | No | Yes | Enables Trojan with this password. Unset = Trojan disabled. |
| `WS_PATH` | No | No | WebSocket path clients dial. Default `/`. |
| `PREFERRED_HOSTS` | No | No | Comma-separated preferred IPs/domains used as the node address in subscriptions. Default: the Worker's own hostname only. |
| `PORTS` | No | No | Comma-separated ports offered in subscriptions. Default `443,8443,2053,2083,2087,2096` (Cloudflare HTTPS ports). |
| `PROXY_IP` | No | No | Fallback relay `host` or `host:port`, dialled when a direct connection to the destination fails. See below. |

Example values in this README and in `.dev.vars.example` (for example the
UUID `11111111-2222-4333-8444-555555555555` — **EXAMPLE ONLY**) are
placeholders. Never deploy with them; generate your own.

### About `PROXY_IP`

Some destinations cannot be reached directly from Cloudflare. If you set
`PROXY_IP`, then when the direct TCP connection fails the Worker retries by
dialling that host instead (using the destination port, unless you write
`host:port`) and sends your original payload unchanged. That only helps when
the relay endpoint routes traffic by the TLS SNI / HTTP Host inside the
payload, which is how such relay IPs are normally used. It is not a general
SOCKS/HTTP proxy, and it does nothing while direct connections succeed.
Leave it unset unless you have a relay you trust — that relay can see the
destination names of the connections it carries.

### About preferred hosts

A preferred host is just the address the client dials first; the TLS SNI and
WebSocket Host header still point at your Worker domain, so Cloudflare routes
the connection to your Worker. Adding known-fast Cloudflare IPs/domains for
your network can improve speed, but a stale or wrong entry simply won't
connect — the default (your Worker's own hostname) always works.

## Deploy option A: Wrangler CLI (recommended)

You need Node.js 20+ and a Cloudflare account.

1. Install Wrangler and log in:

   ```bash
   npm install -g wrangler   # or use npx wrangler everywhere below
   wrangler login
   ```

2. Generate a UUID and a subscription token:

   ```bash
   node -e "console.log(crypto.randomUUID())"          # UUID
   node -e "console.log(crypto.randomBytes(24).toString('hex'))"  # SUB_TOKEN idea
   ```

   (On Windows PowerShell, `[guid]::NewGuid()` also prints a UUID.)

3. From this `server/` folder, deploy once so the Worker exists:

   ```bash
   npx wrangler deploy
   ```

4. Set the secrets (you will be prompted to paste each value):

   ```bash
   npx wrangler secret put UUID
   npx wrangler secret put SUB_TOKEN
   npx wrangler secret put TROJAN_PASSWORD   # optional, enables Trojan
   ```

5. Deploy again so everything is live with the secrets in place:

   ```bash
   npx wrangler deploy
   ```

   Wrangler prints your Worker URL, like
   `https://solo-vpn.<your-subdomain>.workers.dev`.

Optional non-secret variables (`WS_PATH`, `PREFERRED_HOSTS`, `PORTS`,
`PROXY_IP`) can be uncommented under `[vars]` in `wrangler.toml`, or set in
the dashboard under **Settings → Variables and Secrets**.

## Deploy option B: Cloudflare dashboard (paste)

The source in `src/` is several ES modules, and the dashboard editor takes
one file — so a ready-made single-file bundle is committed in this repo as
[`worker-bundle.js`](worker-bundle.js). You do not need to build anything:
open its raw link and copy the whole contents:

<https://raw.githubusercontent.com/hidecard/solo-vpn/main/server/worker-bundle.js>

Then:

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Worker**,
   name it `solo-vpn`, and deploy the starter.
2. Open **Edit code**, delete the starter code, paste the whole contents of
   `server/worker-bundle.js` (from the raw link above — not the multi-file
   `src/`), and click **Deploy**.
3. Go to the Worker's **Settings → Variables and Secrets** and add the
   secrets `UUID` and `SUB_TOKEN` (and optionally `TROJAN_PASSWORD`),
   choosing the **Secret** type for each. Add any optional variables as
   plain text variables.
4. Redeploy if the dashboard asks you to.

Whenever you update the code in `src/`, regenerate the bundle with
`npm run bundle` (in this `server/` folder), commit the updated
`worker-bundle.js`, and paste it again (or switch to Wrangler, which does
this for you).

## Custom domain (optional)

In the dashboard, open the Worker → **Settings → Domains & Routes** and add a
custom domain or route on a zone in your account. Nothing in the code needs
changing: subscription links, SNI, and the Host header are generated from
whatever hostname the request arrived on, so fetch the subscription through
the custom domain once and the nodes will point at it.

## Get your subscription link

Open your Worker URL with your token:

```text
https://solo-vpn.<your-subdomain>.workers.dev/?token=YOUR_SUB_TOKEN
```

The page lists three links:

- **Subscription (base64)** — paste into the Solo VPN app, or any client
  that accepts a base64 subscription.
- **Clash** (`?format=clash`) — Clash / Mihomo profile URL.
- **sing-box** (`?format=singbox`) — sing-box config URL.

The same links work directly:

```text
https://solo-vpn.<your-subdomain>.workers.dev/sub/YOUR_SUB_TOKEN
https://solo-vpn.<your-subdomain>.workers.dev/sub/YOUR_SUB_TOKEN?format=clash
https://solo-vpn.<your-subdomain>.workers.dev/sub/YOUR_SUB_TOKEN?format=singbox
```

Each node looks like `Solo VPN CF <host>:<port>` (and
`Solo VPN Trojan CF <host>:<port>` when Trojan is enabled). In the client,
pick a node and connect; try another port/host if one is slow or blocked on
your network.

Subscription responses include `subscription-userinfo` with zeros and
`profile-update-interval: 24`. Usage is not tracked — the zeros mean
"unlimited, no expiry" to clients, which is the truth for a personal server
with no quota. There is no traffic accounting and no expiry date.

## Local development and tests

```bash
cp .dev.vars.example .dev.vars   # then replace every EXAMPLE value
npm test                          # node --test, no network needed
npm run dev                       # npx wrangler dev
```

Tests import the pure modules and the handler with a mocked `connect()`;
they never load `cloudflare:sockets`. They cover the VLESS/Trojan header
parsers, SHA-224 known-answer vectors, subscription generation, the token
gate, early-data decoding, TCP relaying, the `PROXY_IP` fallback, and
DNS-over-HTTPS forwarding.

## Project layout

```text
src/worker.js        Worker entry point (wires cloudflare:sockets)
src/handler.js       Routes + WebSocket tunnel sessions (deps injected)
src/vless.js         VLESS header parse + UDP length framing
src/trojan.js        Trojan header parse + UDP framing
src/sha224.js        SHA-224 from FIPS 180-4 (Workers has no SHA-224)
src/subscription.js  Node list + base64 / Clash / sing-box generators
src/page.js          Root status page (Burmese + English)
src/dns.js           DNS-over-HTTPS forwarding for UDP DNS
src/util.js          Byte/base64/UUID/address helpers
test/                node --test suites
wrangler.toml        Worker name, entry, compatibility date
.dev.vars.example    EXAMPLE local variables (copy to .dev.vars)
```

## Honest limits

- **Cloudflare plan limits apply.** The Workers free plan has daily request
  and CPU limits (check Cloudflare's current pricing page for the numbers);
  a long-lived WebSocket tunnel is one request, but heavy use can still hit
  plan limits, and then connections stop until the limit resets or you
  upgrade. This server does not try to evade those limits.
- **No real UDP.** Only DNS (port 53) works, via DNS-over-HTTPS. Games,
  calls, and other UDP traffic will not work through this server.
- **Some destinations are unreachable from Cloudflare.** A site may block
  Cloudflare IP ranges, or a direct connection may fail for other reasons.
  `PROXY_IP` is the only fallback, and only with a relay that routes by
  SNI/Host.
- **Speed depends on Cloudflare routing** between you, the preferred host
  you dial, and the destination. It is not a guarantee of any speed.
- **Terms of service:** run this on your own Cloudflare account, for your
  own personal use, and follow Cloudflare's terms. Do not resell access or
  share your secrets publicly — that risks your account and turns your
  Worker into someone else's open proxy.
- If a secret leaks, rotate it (`wrangler secret put` again / edit it in the
  dashboard) and fetch a fresh subscription; old links stop working.
