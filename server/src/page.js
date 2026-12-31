// Root status page (GET /). Burmese + English.
//
// Without a correct ?token= the page is generic and reveals nothing
// about the configuration. With a correct token it lists the
// subscription URLs the owner can paste into a client.

import { escapeHtml } from './util.js';

function subscriptionSection(links) {
  const rows = links
    .map(
      (link) =>
        `      <li><span>${escapeHtml(link.label)}</span>` +
        `<code>${escapeHtml(link.url)}</code></li>`,
    )
    .join('\n');
  return `    <h2>Subscription links / Subscription လင့်ခ်များ</h2>
    <p>Copy a link into the Solo VPN app, or into a Clash / sing-box client.<br>
    လင့်ခ်တစ်ခုကို Solo VPN app ထဲ (သို့) Clash / sing-box client ထဲ ကူးထည့်ပါ။</p>
    <ul class="links">
${rows}
    </ul>
    <p class="warn">Keep these links private — anyone who has one can use this server.<br>
    ဒီလင့်ခ်တွေကို လျှို့ဝှက်ထားပါ — ရတဲ့သူတိုင်း ဒီ server ကို သုံးနိုင်ပါတယ်။</p>`;
}

const OWNER_HINT = `    <p>This is a personal Solo VPN server. It is running.<br>
    ဒါက ကိုယ်ပိုင် Solo VPN server တစ်ခုပါ။ အလုပ်လုပ်နေပါတယ်။</p>
    <p>If you are the owner, open this page again with your subscription
    token added (<code>/?token=YOUR_TOKEN</code>) to see your subscription
    links. The token is the <code>SUB_TOKEN</code> secret you set when
    deploying.<br>
    ပိုင်ရှင်ဖြစ်ရင် subscription လင့်ခ်တွေ မြင်ရဖို့ ဒီစာမျက်နှာကို token ထည့်ပြီး
    (<code>/?token=YOUR_TOKEN</code>) ပြန်ဖွင့်ပါ။ Token ဆိုတာ deploy လုပ်တုန်းက
    သတ်မှတ်ခဲ့တဲ့ <code>SUB_TOKEN</code> secret ပါ။</p>`;

/**
 * Render the root page.
 * options: { hostname, authorized, links }
 *   links (only used when authorized): [{ label, url }]
 */
export function renderRootPage({ hostname, authorized, links = [] }) {
  const body = authorized ? subscriptionSection(links) : OWNER_HINT;
  return `<!DOCTYPE html>
<html lang="my">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Solo VPN</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem auto; max-width: 42rem;
         padding: 0 1rem; line-height: 1.6; }
  h1 { font-size: 1.6rem; }
  code { background: rgba(127,127,127,.18); padding: .1rem .35rem; border-radius: .3rem;
         word-break: break-all; }
  ul.links { list-style: none; padding: 0; }
  ul.links li { margin: .8rem 0; }
  ul.links span { display: block; font-weight: 600; }
  ul.links code { display: block; padding: .5rem; }
  .warn { color: #b45309; }
  .host { opacity: .7; }
</style>
</head>
<body>
  <h1>Solo VPN</h1>
  <p class="host">${escapeHtml(hostname)}</p>
${body}
</body>
</html>
`;
}
