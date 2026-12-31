var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/dns.js
async function forwardDnsQuery(query, fetchImpl = fetch) {
  const response = await fetchImpl(DOH_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/dns-message",
      accept: "application/dns-message"
    },
    body: query
  });
  if (!response.ok) {
    throw new Error(`DNS-over-HTTPS resolver replied ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}
var DOH_ENDPOINT;
var init_dns = __esm({
  "src/dns.js"() {
    DOH_ENDPOINT = "https://cloudflare-dns.com/dns-query";
  }
});

// src/util.js
function encodeText(value) {
  return textEncoder.encode(value);
}
function decodeText(bytes) {
  return textDecoder.decode(bytes);
}
function concatBytes(chunks) {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
function toBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (typeof data === "string") return encodeText(data);
  return new Uint8Array(0);
}
function decodeBase64Url(input) {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (trimmed === "") return new Uint8Array(0);
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(trimmed)) return null;
  const base64 = trimmed.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}
function encodeBase64Text(value) {
  const bytes = encodeText(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  }
  return btoa(binary);
}
function isValidUuid(value) {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}
function uuidToBytes(value) {
  if (!isValidUuid(value)) return null;
  const hex = value.trim().replace(/-/g, "");
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
function timingSafeEqualBytes(a, b) {
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}
function timingSafeEqualText(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  return timingSafeEqualBytes(encodeText(a), encodeText(b));
}
function formatIpv6(bytes) {
  const groups = [];
  for (let i = 0; i < 16; i += 2) {
    groups.push((bytes[i] << 8 | bytes[i + 1]).toString(16));
  }
  let bestStart = -1;
  let bestLength = 0;
  let runStart = -1;
  let runLength = 0;
  for (let i = 0; i < groups.length; i += 1) {
    if (groups[i] === "0") {
      if (runStart === -1) runStart = i;
      runLength += 1;
      if (runLength > bestLength) {
        bestStart = runStart;
        bestLength = runLength;
      }
    } else {
      runStart = -1;
      runLength = 0;
    }
  }
  if (bestLength < 2) return groups.join(":");
  const left = groups.slice(0, bestStart).join(":");
  const right = groups.slice(bestStart + bestLength).join(":");
  return `${left}::${right}`;
}
function parseAddress(bytes, offset, scheme) {
  if (offset >= bytes.length) return { truncated: true };
  const type = bytes[offset];
  const domainType = scheme === "vless" ? 2 : 3;
  const ipv6Type = scheme === "vless" ? 3 : 4;
  if (type === 1) {
    if (bytes.length < offset + 5) return { truncated: true };
    const host = `${bytes[offset + 1]}.${bytes[offset + 2]}.${bytes[offset + 3]}.${bytes[offset + 4]}`;
    return { host, nextOffset: offset + 5, raw: bytes.slice(offset, offset + 5) };
  }
  if (type === domainType) {
    if (bytes.length < offset + 2) return { truncated: true };
    const length = bytes[offset + 1];
    if (length === 0) return { invalid: true };
    if (bytes.length < offset + 2 + length) return { truncated: true };
    const host = decodeText(bytes.subarray(offset + 2, offset + 2 + length));
    if (host.includes("\0")) return { invalid: true };
    return { host, nextOffset: offset + 2 + length, raw: bytes.slice(offset, offset + 2 + length) };
  }
  if (type === ipv6Type) {
    if (bytes.length < offset + 17) return { truncated: true };
    const host = formatIpv6(bytes.subarray(offset + 1, offset + 17));
    return { host, nextOffset: offset + 17, raw: bytes.slice(offset, offset + 17) };
  }
  return { invalid: true };
}
function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
var textEncoder, textDecoder, UUID_PATTERN;
var init_util = __esm({
  "src/util.js"() {
    textEncoder = new TextEncoder();
    textDecoder = new TextDecoder();
    UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  }
});

// src/page.js
function subscriptionSection(links) {
  const rows = links.map(
    (link) => `      <li><span>${escapeHtml(link.label)}</span><code>${escapeHtml(link.url)}</code></li>`
  ).join("\n");
  return `    <h2>Subscription links / Subscription \u101C\u1004\u1037\u103A\u1001\u103A\u1019\u103B\u102C\u1038</h2>
    <p>Copy a link into the Solo VPN app, or into a Clash / sing-box client.<br>
    \u101C\u1004\u1037\u103A\u1001\u103A\u1010\u1005\u103A\u1001\u102F\u1000\u102D\u102F Solo VPN app \u1011\u1032 (\u101E\u102D\u102F\u1037) Clash / sing-box client \u1011\u1032 \u1000\u1030\u1038\u1011\u100A\u1037\u103A\u1015\u102B\u104B</p>
    <ul class="links">
${rows}
    </ul>
    <p class="warn">Keep these links private \u2014 anyone who has one can use this server.<br>
    \u1012\u102E\u101C\u1004\u1037\u103A\u1001\u103A\u1010\u103D\u1031\u1000\u102D\u102F \u101C\u103B\u103E\u102D\u102F\u1037\u101D\u103E\u1000\u103A\u1011\u102C\u1038\u1015\u102B \u2014 \u101B\u1010\u1032\u1037\u101E\u1030\u1010\u102D\u102F\u1004\u103A\u1038 \u1012\u102E server \u1000\u102D\u102F \u101E\u102F\u1036\u1038\u1014\u102D\u102F\u1004\u103A\u1015\u102B\u1010\u101A\u103A\u104B</p>`;
}
function renderRootPage({ hostname, authorized, links = [] }) {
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
var OWNER_HINT;
var init_page = __esm({
  "src/page.js"() {
    init_util();
    OWNER_HINT = `    <p>This is a personal Solo VPN server. It is running.<br>
    \u1012\u102B\u1000 \u1000\u102D\u102F\u101A\u103A\u1015\u102D\u102F\u1004\u103A Solo VPN server \u1010\u1005\u103A\u1001\u102F\u1015\u102B\u104B \u1021\u101C\u102F\u1015\u103A\u101C\u102F\u1015\u103A\u1014\u1031\u1015\u102B\u1010\u101A\u103A\u104B</p>
    <p>If you are the owner, open this page again with your subscription
    token added (<code>/?token=YOUR_TOKEN</code>) to see your subscription
    links. The token is the <code>SUB_TOKEN</code> secret you set when
    deploying.<br>
    \u1015\u102D\u102F\u1004\u103A\u101B\u103E\u1004\u103A\u1016\u103C\u1005\u103A\u101B\u1004\u103A subscription \u101C\u1004\u1037\u103A\u1001\u103A\u1010\u103D\u1031 \u1019\u103C\u1004\u103A\u101B\u1016\u102D\u102F\u1037 \u1012\u102E\u1005\u102C\u1019\u103B\u1000\u103A\u1014\u103E\u102C\u1000\u102D\u102F token \u1011\u100A\u1037\u103A\u1015\u103C\u102E\u1038
    (<code>/?token=YOUR_TOKEN</code>) \u1015\u103C\u1014\u103A\u1016\u103D\u1004\u1037\u103A\u1015\u102B\u104B Token \u1006\u102D\u102F\u1010\u102C deploy \u101C\u102F\u1015\u103A\u1010\u102F\u1014\u103A\u1038\u1000
    \u101E\u1010\u103A\u1019\u103E\u1010\u103A\u1001\u1032\u1037\u1010\u1032\u1037 <code>SUB_TOKEN</code> secret \u1015\u102B\u104B</p>`;
  }
});

// src/subscription.js
function normalizeWsPath(value) {
  let path = typeof value === "string" && value.trim() !== "" ? value.trim() : "/";
  path = path.split("?")[0];
  if (!path.startsWith("/")) path = `/${path}`;
  return path;
}
function wsPathWithEarlyData(wsPath) {
  return `${normalizeWsPath(wsPath)}?ed=2048`;
}
function parsePreferredHosts(value, hostname) {
  const hosts = String(value ?? "").split(",").map((host) => host.trim()).filter((host) => host !== "");
  const unique = [...new Set(hosts)];
  return unique.length > 0 ? unique : [hostname];
}
function parsePorts(value) {
  const ports = String(value ?? "").split(",").map((port) => Number.parseInt(port.trim(), 10)).filter((port) => Number.isInteger(port) && port >= 1 && port <= 65535);
  const unique = [...new Set(ports)];
  if (unique.length > 0) return unique;
  return DEFAULT_PORTS.split(",").map((port) => Number.parseInt(port, 10));
}
function buildNodes(config) {
  const hostname = config.hostname;
  const hosts = Array.isArray(config.preferredHosts) ? config.preferredHosts : parsePreferredHosts(config.preferredHosts, hostname);
  const ports = Array.isArray(config.ports) ? config.ports : parsePorts(config.ports);
  const wsPath = wsPathWithEarlyData(config.wsPath);
  const nodes = [];
  for (const server of hosts) {
    for (const port of ports) {
      if (isValidUuid(config.uuid ?? "")) {
        nodes.push({
          protocol: "vless",
          name: `Solo VPN CF ${server}:${port}`,
          server,
          port,
          uuid: config.uuid.trim(),
          sni: hostname,
          hostHeader: hostname,
          wsPath
        });
      }
      if (config.trojanPassword) {
        nodes.push({
          protocol: "trojan",
          name: `Solo VPN Trojan CF ${server}:${port}`,
          server,
          port,
          password: config.trojanPassword,
          sni: hostname,
          hostHeader: hostname,
          wsPath
        });
      }
    }
  }
  return nodes;
}
function authorityHost(server) {
  return server.includes(":") && !server.startsWith("[") ? `[${server}]` : server;
}
function nodeToLink(node) {
  const params = new URLSearchParams();
  if (node.protocol === "vless") params.set("encryption", "none");
  params.set("security", "tls");
  params.set("sni", node.sni);
  params.set("host", node.hostHeader);
  params.set("type", "ws");
  params.set("path", node.wsPath);
  params.set("fp", "chrome");
  const credential = node.protocol === "vless" ? node.uuid : encodeURIComponent(node.password);
  const fragment = encodeURIComponent(node.name);
  return `${node.protocol}://${credential}@${authorityHost(node.server)}:${node.port}?${params.toString()}#${fragment}`;
}
function buildLinks(config) {
  return buildNodes(config).map(nodeToLink);
}
function buildBase64Subscription(config) {
  return encodeBase64Text(buildLinks(config).join("\n"));
}
function yamlString(value) {
  return JSON.stringify(String(value));
}
function clashProxyLines(node) {
  const lines = [
    `  - name: ${yamlString(node.name)}`,
    `    type: ${node.protocol}`,
    `    server: ${yamlString(node.server)}`,
    `    port: ${node.port}`
  ];
  if (node.protocol === "vless") {
    lines.push(`    uuid: ${yamlString(node.uuid)}`);
  } else {
    lines.push(`    password: ${yamlString(node.password)}`);
  }
  lines.push(
    "    network: ws",
    "    tls: true",
    "    udp: false",
    `    servername: ${yamlString(node.sni)}`,
    "    client-fingerprint: chrome",
    "    ws-opts:",
    `      path: ${yamlString(node.wsPath)}`,
    "      headers:",
    `        Host: ${yamlString(node.hostHeader)}`
  );
  return lines;
}
function buildClashYaml(config) {
  const nodes = buildNodes(config);
  const lines = ["proxies:"];
  if (nodes.length === 0) lines[0] = "proxies: []";
  for (const node of nodes) lines.push(...clashProxyLines(node));
  lines.push(
    "proxy-groups:",
    '  - name: "Solo VPN"',
    "    type: select",
    "    proxies:"
  );
  for (const node of nodes) lines.push(`      - ${yamlString(node.name)}`);
  lines.push("      - DIRECT", "rules:", "  - MATCH,Solo VPN", "");
  return lines.join("\n");
}
function singBoxOutbound(node) {
  const outbound = {
    type: node.protocol,
    tag: node.name,
    server: node.server,
    server_port: node.port
  };
  if (node.protocol === "vless") {
    outbound.uuid = node.uuid;
  } else {
    outbound.password = node.password;
  }
  outbound.tls = {
    enabled: true,
    server_name: node.sni,
    utls: { enabled: true, fingerprint: "chrome" }
  };
  outbound.transport = {
    type: "ws",
    path: node.wsPath,
    headers: { Host: node.hostHeader }
  };
  return outbound;
}
function buildSingBoxConfig(config) {
  const nodes = buildNodes(config);
  return {
    log: { level: "info" },
    outbounds: [
      {
        type: "selector",
        tag: "Solo VPN",
        outbounds: [...nodes.map((node) => node.name), "direct"]
      },
      ...nodes.map(singBoxOutbound),
      { type: "direct", tag: "direct" }
    ],
    route: { final: "Solo VPN" }
  };
}
function buildSingBoxJson(config) {
  return JSON.stringify(buildSingBoxConfig(config), null, 2);
}
var DEFAULT_PORTS;
var init_subscription = __esm({
  "src/subscription.js"() {
    init_util();
    DEFAULT_PORTS = "443,8443,2053,2083,2087,2096";
  }
});

// src/sha224.js
function rotateRight(value, bits) {
  return value >>> bits | value << 32 - bits;
}
function sha224Bytes(input) {
  const message = typeof input === "string" ? encodeText(input) : input;
  const bitLength = message.length * 8;
  const paddedLength = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(message);
  padded[message.length] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 4, bitLength >>> 0);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 4294967296));
  const hash = new Uint32Array(INITIAL);
  const schedule = new Uint32Array(64);
  for (let block = 0; block < paddedLength; block += 64) {
    for (let t = 0; t < 16; t += 1) {
      schedule[t] = view.getUint32(block + t * 4);
    }
    for (let t = 16; t < 64; t += 1) {
      const x = schedule[t - 15];
      const y = schedule[t - 2];
      const smallSigma0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ x >>> 3;
      const smallSigma1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ y >>> 10;
      schedule[t] = schedule[t - 16] + smallSigma0 + schedule[t - 7] + smallSigma1 | 0;
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let t = 0; t < 64; t += 1) {
      const bigSigma1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choose = e & f ^ ~e & g;
      const temp1 = h + bigSigma1 + choose + K[t] + schedule[t] | 0;
      const bigSigma0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = a & b ^ a & c ^ b & c;
      const temp2 = bigSigma0 + majority | 0;
      h = g;
      g = f;
      f = e;
      e = d + temp1 | 0;
      d = c;
      c = b;
      b = a;
      a = temp1 + temp2 | 0;
    }
    hash[0] = hash[0] + a | 0;
    hash[1] = hash[1] + b | 0;
    hash[2] = hash[2] + c | 0;
    hash[3] = hash[3] + d | 0;
    hash[4] = hash[4] + e | 0;
    hash[5] = hash[5] + f | 0;
    hash[6] = hash[6] + g | 0;
    hash[7] = hash[7] + h | 0;
  }
  const digest = new Uint8Array(28);
  const digestView = new DataView(digest.buffer);
  for (let i = 0; i < 7; i += 1) {
    digestView.setUint32(i * 4, hash[i] >>> 0);
  }
  return digest;
}
function sha224Hex(input) {
  let hex = "";
  for (const byte of sha224Bytes(input)) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}
var K, INITIAL;
var init_sha224 = __esm({
  "src/sha224.js"() {
    init_util();
    K = new Uint32Array([
      1116352408,
      1899447441,
      3049323471,
      3921009573,
      961987163,
      1508970993,
      2453635748,
      2870763221,
      3624381080,
      310598401,
      607225278,
      1426881987,
      1925078388,
      2162078206,
      2614888103,
      3248222580,
      3835390401,
      4022224774,
      264347078,
      604807628,
      770255983,
      1249150122,
      1555081692,
      1996064986,
      2554220882,
      2821834349,
      2952996808,
      3210313671,
      3336571891,
      3584528711,
      113926993,
      338241895,
      666307205,
      773529912,
      1294757372,
      1396182291,
      1695183700,
      1986661051,
      2177026350,
      2456956037,
      2730485921,
      2820302411,
      3259730800,
      3345764771,
      3516065817,
      3600352804,
      4094571909,
      275423344,
      430227734,
      506948616,
      659060556,
      883997877,
      958139571,
      1322822218,
      1537002063,
      1747873779,
      1955562222,
      2024104815,
      2227730452,
      2361852424,
      2428436474,
      2756734187,
      3204031479,
      3329325298
    ]);
    INITIAL = new Uint32Array([
      3238371032,
      914150663,
      812702999,
      4144912697,
      4290775857,
      1750603025,
      1694076839,
      3204075428
    ]);
  }
});

// src/trojan.js
function looksLikeTrojan(bytes) {
  const checked = Math.min(bytes.length, 56);
  for (let i = 0; i < checked; i += 1) {
    const byte = bytes[i];
    const isHex = byte >= 48 && byte <= 57 || // 0-9
    byte >= 97 && byte <= 102 || // a-f
    byte >= 65 && byte <= 70;
    if (!isHex) return false;
  }
  if (bytes.length > 56 && bytes[56] !== CR) return false;
  if (bytes.length > 57 && bytes[57] !== LF) return false;
  return true;
}
function parseTrojanHeader(bytes, password) {
  if (!password) {
    return { ok: false, reason: "auth", message: "Trojan is not configured" };
  }
  if (bytes.length < 60) {
    return { ok: false, reason: "truncated", message: "header too short" };
  }
  if (bytes[56] !== CR || bytes[57] !== LF) {
    return { ok: false, reason: "invalid", message: "missing CRLF after password hash" };
  }
  const presentedHash = decodeText(bytes.subarray(0, 56)).toLowerCase();
  const expectedHash = sha224Hex(password);
  if (!timingSafeEqualText(presentedHash, expectedHash)) {
    return { ok: false, reason: "auth", message: "password hash mismatch" };
  }
  const command = bytes[58];
  if (command !== TROJAN_COMMAND_TCP && command !== TROJAN_COMMAND_UDP) {
    return { ok: false, reason: "invalid", message: `unsupported Trojan command ${command}` };
  }
  const address = parseAddress(bytes, 59, "trojan");
  if (address.truncated) {
    return { ok: false, reason: "truncated", message: "address incomplete" };
  }
  if (address.invalid) {
    return { ok: false, reason: "invalid", message: "bad destination address" };
  }
  if (bytes.length < address.nextOffset + 4) {
    return { ok: false, reason: "truncated", message: "header too short" };
  }
  const portOffset = address.nextOffset;
  const port = bytes[portOffset] << 8 | bytes[portOffset + 1];
  if (bytes[portOffset + 2] !== CR || bytes[portOffset + 3] !== LF) {
    return { ok: false, reason: "invalid", message: "missing CRLF after destination" };
  }
  return {
    ok: true,
    command,
    host: address.host,
    port,
    payloadOffset: portOffset + 4
  };
}
function extractTrojanUdpPackets(buffer) {
  const packets = [];
  let offset = 0;
  while (offset < buffer.length) {
    const address = parseAddress(buffer, offset, "trojan");
    if (address.truncated) break;
    if (address.invalid) return { packets, rest: new Uint8Array(0), invalid: true };
    if (buffer.length < address.nextOffset + 6) break;
    const portOffset = address.nextOffset;
    const port = buffer[portOffset] << 8 | buffer[portOffset + 1];
    const length = buffer[portOffset + 2] << 8 | buffer[portOffset + 3];
    if (buffer[portOffset + 4] !== CR || buffer[portOffset + 5] !== LF) {
      return { packets, rest: new Uint8Array(0), invalid: true };
    }
    const payloadOffset = portOffset + 6;
    if (buffer.length < payloadOffset + length) break;
    packets.push({
      host: address.host,
      port,
      rawAddress: address.raw,
      payload: buffer.slice(payloadOffset, payloadOffset + length)
    });
    offset = payloadOffset + length;
  }
  return { packets, rest: buffer.slice(offset), invalid: false };
}
function frameTrojanUdpPacket(rawAddress, port, payload) {
  const header = new Uint8Array(6);
  header[0] = port >> 8 & 255;
  header[1] = port & 255;
  header[2] = payload.length >> 8 & 255;
  header[3] = payload.length & 255;
  header[4] = CR;
  header[5] = LF;
  return concatBytes([rawAddress, header, payload]);
}
var TROJAN_COMMAND_TCP, TROJAN_COMMAND_UDP, CR, LF;
var init_trojan = __esm({
  "src/trojan.js"() {
    init_sha224();
    init_util();
    TROJAN_COMMAND_TCP = 1;
    TROJAN_COMMAND_UDP = 3;
    CR = 13;
    LF = 10;
  }
});

// src/vless.js
function parseVlessHeader(bytes, expectedUuid) {
  const expected = uuidToBytes(expectedUuid ?? "");
  if (!expected) {
    return { ok: false, reason: "auth", message: "VLESS is not configured" };
  }
  if (bytes.length < 18) {
    return { ok: false, reason: "truncated", message: "header too short" };
  }
  const version = bytes[0];
  if (version !== 0) {
    return { ok: false, reason: "invalid", message: `unsupported VLESS version ${version}` };
  }
  const presentedUuid = bytes.subarray(1, 17);
  if (!timingSafeEqualBytes(presentedUuid, expected)) {
    return { ok: false, reason: "auth", message: "UUID mismatch" };
  }
  const addonsLength = bytes[17];
  const commandOffset = 18 + addonsLength;
  if (bytes.length < commandOffset + 4) {
    return { ok: false, reason: "truncated", message: "header too short" };
  }
  const command = bytes[commandOffset];
  if (command !== VLESS_COMMAND_TCP && command !== VLESS_COMMAND_UDP) {
    return { ok: false, reason: "invalid", message: `unsupported VLESS command ${command}` };
  }
  const port = bytes[commandOffset + 1] << 8 | bytes[commandOffset + 2];
  const address = parseAddress(bytes, commandOffset + 3, "vless");
  if (address.truncated) {
    return { ok: false, reason: "truncated", message: "address incomplete" };
  }
  if (address.invalid) {
    return { ok: false, reason: "invalid", message: "bad destination address" };
  }
  return {
    ok: true,
    version,
    command,
    host: address.host,
    port,
    payloadOffset: address.nextOffset
  };
}
function vlessResponseHeader(version = 0) {
  return new Uint8Array([version, 0]);
}
function frameVlessUdpPacket(packet) {
  const framed = new Uint8Array(2 + packet.length);
  framed[0] = packet.length >> 8 & 255;
  framed[1] = packet.length & 255;
  framed.set(packet, 2);
  return framed;
}
function extractVlessUdpPackets(buffer) {
  const packets = [];
  let offset = 0;
  while (buffer.length - offset >= 2) {
    const length = buffer[offset] << 8 | buffer[offset + 1];
    if (buffer.length - offset - 2 < length) break;
    packets.push(buffer.slice(offset + 2, offset + 2 + length));
    offset += 2 + length;
  }
  return { packets, rest: buffer.slice(offset) };
}
var VLESS_COMMAND_TCP, VLESS_COMMAND_UDP;
var init_vless = __esm({
  "src/vless.js"() {
    init_util();
    VLESS_COMMAND_TCP = 1;
    VLESS_COMMAND_UDP = 2;
  }
});

// src/handler.js
var handler_exports = {};
__export(handler_exports, {
  buildNodes: () => buildNodes,
  createHandler: () => createHandler,
  parseProxyIp: () => parseProxyIp
});
function configFromEnv(env, hostname) {
  return {
    hostname,
    uuid: env.UUID ?? "",
    trojanPassword: env.TROJAN_PASSWORD ?? "",
    subToken: env.SUB_TOKEN ?? "",
    proxyIp: env.PROXY_IP ?? "",
    preferredHosts: env.PREFERRED_HOSTS ?? "",
    ports: env.PORTS ?? "",
    wsPath: normalizeWsPath(env.WS_PATH)
  };
}
function tokenMatches(config, presented) {
  if (!config.subToken || !presented) return false;
  return timingSafeEqualText(presented, config.subToken);
}
function parseProxyIp(value) {
  const trimmed = String(value ?? "").trim();
  if (trimmed === "") return null;
  if (trimmed.startsWith("[")) {
    const closing = trimmed.indexOf("]");
    if (closing === -1) return null;
    const hostname = trimmed.slice(1, closing);
    const rest = trimmed.slice(closing + 1);
    if (rest === "") return { hostname, port: null };
    if (!rest.startsWith(":")) return null;
    const port = Number.parseInt(rest.slice(1), 10);
    return Number.isInteger(port) && port >= 1 && port <= 65535 ? { hostname, port } : null;
  }
  const colon = trimmed.lastIndexOf(":");
  if (colon > 0 && trimmed.indexOf(":") === colon) {
    const port = Number.parseInt(trimmed.slice(colon + 1), 10);
    if (Number.isInteger(port) && port >= 1 && port <= 65535) {
      return { hostname: trimmed.slice(0, colon), port };
    }
    return null;
  }
  return { hostname: trimmed, port: null };
}
function subscriptionResponse(request, config, presentedToken) {
  if (!tokenMatches(config, presentedToken)) {
    return new Response("Not Found", { status: 404 });
  }
  const format = new URL(request.url).searchParams.get("format") ?? "";
  const headers = {
    // Usage is not tracked: the zeros mean "unlimited / no expiry"
    // to clients, which matches a personal server with no quota.
    "subscription-userinfo": "upload=0; download=0; total=0; expire=0",
    "profile-title": `base64:${encodeBase64Text("Solo VPN")}`,
    "profile-update-interval": "24"
  };
  if (format === "clash") {
    headers["content-type"] = "text/yaml; charset=utf-8";
    return new Response(buildClashYaml(config), { headers });
  }
  if (format === "singbox") {
    headers["content-type"] = "application/json; charset=utf-8";
    return new Response(buildSingBoxJson(config), { headers });
  }
  headers["content-type"] = "text/plain; charset=utf-8";
  return new Response(buildBase64Subscription(config), { headers });
}
function rootResponse(request, config) {
  const url = new URL(request.url);
  const authorized = tokenMatches(config, url.searchParams.get("token"));
  const origin = `${url.protocol}//${url.host}`;
  const links = authorized ? [
    { label: "Subscription (base64)", url: `${origin}/sub/${config.subToken}` },
    { label: "Clash", url: `${origin}/sub/${config.subToken}?format=clash` },
    { label: "sing-box", url: `${origin}/sub/${config.subToken}?format=singbox` }
  ] : [];
  return new Response(renderRootPage({ hostname: config.hostname, authorized, links }), {
    headers: { "content-type": "text/html; charset=utf-8" }
  });
}
function createHandler(deps = {}) {
  const connect = deps.connect;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const createWebSocketPair = deps.createWebSocketPair ?? (() => {
    const pair = new WebSocketPair();
    return { 0: pair[0], 1: pair[1] };
  });
  const createUpgradeResponse = deps.createUpgradeResponse ?? ((webSocket) => new Response(null, { status: 101, webSocket }));
  async function handleTunnel(request, config) {
    const pair = createWebSocketPair();
    const client = pair[0];
    const server = pair[1];
    if (typeof server.accept === "function") server.accept();
    let closed = false;
    let headerBuffer = new Uint8Array(0);
    let session = null;
    let chain = Promise.resolve();
    const closeAll = () => {
      if (closed) return;
      closed = true;
      try {
        session?.writer?.close().catch(() => {
        });
      } catch {
      }
      try {
        session?.socket?.close?.();
      } catch {
      }
      try {
        server.close();
      } catch {
      }
    };
    const send = (bytes) => {
      if (closed || bytes.length === 0) return;
      try {
        server.send(bytes);
      } catch {
        closeAll();
      }
    };
    async function dial(host, port) {
      try {
        return await connect({ hostname: host, port });
      } catch (directError) {
        const proxy = parseProxyIp(config.proxyIp);
        if (!proxy) throw directError;
        return connect({ hostname: proxy.hostname, port: proxy.port ?? port });
      }
    }
    async function startTcpSession(header, firstPayload, responseHeader) {
      const socket = await dial(header.host, header.port);
      const writer = socket.writable.getWriter();
      session = { kind: "tcp", socket, writer };
      if (responseHeader) send(responseHeader);
      (async () => {
        const reader = socket.readable.getReader();
        try {
          for (; ; ) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) send(toBytes(value));
          }
        } catch {
        }
        closeAll();
      })();
      if (firstPayload.length > 0) await writer.write(firstPayload);
    }
    async function handleVlessUdpChunk(chunk) {
      session.buffer = concatBytes([session.buffer, chunk]);
      const { packets, rest } = extractVlessUdpPackets(session.buffer);
      session.buffer = rest;
      for (const packet of packets) {
        if (packet.length === 0) continue;
        const reply = await forwardDnsQuery(packet, fetchImpl);
        send(frameVlessUdpPacket(reply));
      }
    }
    async function handleTrojanUdpChunk(chunk) {
      session.buffer = concatBytes([session.buffer, chunk]);
      const { packets, rest, invalid } = extractTrojanUdpPackets(session.buffer);
      session.buffer = rest;
      if (invalid) throw new Error("malformed Trojan UDP frame");
      for (const packet of packets) {
        if (packet.port !== 53) {
          throw new Error("UDP is only supported for DNS (port 53)");
        }
        if (packet.payload.length === 0) continue;
        const reply = await forwardDnsQuery(packet.payload, fetchImpl);
        send(frameTrojanUdpPacket(packet.rawAddress, packet.port, reply));
      }
    }
    async function processChunk(chunk) {
      if (closed || chunk.length === 0) return;
      if (session) {
        if (session.kind === "tcp") {
          await session.writer.write(chunk);
        } else if (session.kind === "vless-udp") {
          await handleVlessUdpChunk(chunk);
        } else {
          await handleTrojanUdpChunk(chunk);
        }
        return;
      }
      headerBuffer = concatBytes([headerBuffer, chunk]);
      if (headerBuffer.length > MAX_HEADER_BYTES) {
        throw new Error("header too large");
      }
      const isTrojan = looksLikeTrojan(headerBuffer);
      const header = isTrojan ? parseTrojanHeader(headerBuffer, config.trojanPassword) : parseVlessHeader(headerBuffer, config.uuid);
      if (!header.ok) {
        if (header.reason === "truncated") return;
        throw new Error(header.message);
      }
      const firstPayload = headerBuffer.slice(header.payloadOffset);
      headerBuffer = new Uint8Array(0);
      if (isTrojan) {
        if (header.command === TROJAN_COMMAND_TCP) {
          await startTcpSession(header, firstPayload, null);
        } else if (header.command === TROJAN_COMMAND_UDP) {
          session = { kind: "trojan-udp", buffer: new Uint8Array(0) };
          await handleTrojanUdpChunk(firstPayload);
        }
      } else if (header.command === VLESS_COMMAND_TCP) {
        await startTcpSession(header, firstPayload, vlessResponseHeader(header.version));
      } else if (header.command === VLESS_COMMAND_UDP) {
        if (header.port !== 53) {
          throw new Error("UDP is only supported for DNS (port 53)");
        }
        session = { kind: "vless-udp", buffer: new Uint8Array(0) };
        send(vlessResponseHeader(header.version));
        await handleVlessUdpChunk(firstPayload);
      }
    }
    const enqueue = (chunk) => {
      chain = chain.then(() => processChunk(chunk)).catch(() => closeAll());
    };
    server.addEventListener("message", (event) => enqueue(toBytes(event.data)));
    server.addEventListener("close", closeAll);
    server.addEventListener("error", closeAll);
    const earlyDataHeader = request.headers.get("sec-websocket-protocol");
    if (earlyDataHeader) {
      const earlyData = decodeBase64Url(earlyDataHeader.split(",")[0]);
      if (earlyData && earlyData.length > 0) enqueue(earlyData);
    }
    return createUpgradeResponse(client);
  }
  return async function fetchHandler(request, env = {}) {
    const url = new URL(request.url);
    const config = configFromEnv(env, url.hostname);
    const upgrade = (request.headers.get("upgrade") ?? "").toLowerCase();
    if (upgrade === "websocket") {
      if (url.pathname !== config.wsPath) {
        return new Response("Not Found", { status: 404 });
      }
      if (typeof connect !== "function") {
        return new Response("Tunnel not available", { status: 500 });
      }
      return handleTunnel(request, config);
    }
    if (request.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405 });
    }
    if (url.pathname === "/") {
      return rootResponse(request, config);
    }
    if (url.pathname === "/sub") {
      return subscriptionResponse(request, config, url.searchParams.get("token"));
    }
    if (url.pathname.startsWith("/sub/")) {
      let token;
      try {
        token = decodeURIComponent(url.pathname.slice("/sub/".length));
      } catch {
        return new Response("Not Found", { status: 404 });
      }
      return subscriptionResponse(request, config, token);
    }
    return new Response("Not Found", { status: 404 });
  };
}
var MAX_HEADER_BYTES;
var init_handler = __esm({
  "src/handler.js"() {
    init_dns();
    init_page();
    init_subscription();
    init_trojan();
    init_util();
    init_vless();
    MAX_HEADER_BYTES = 8192;
  }
});

// src/worker.js
var handlerPromise = null;
async function loadHandler() {
  if (!handlerPromise) {
    handlerPromise = (async () => {
      const [{ connect }, { createHandler: createHandler2 }] = await Promise.all([
        import("cloudflare:sockets"),
        Promise.resolve().then(() => (init_handler(), handler_exports))
      ]);
      return createHandler2({ connect });
    })();
  }
  return handlerPromise;
}
var worker_default = {
  async fetch(request, env, ctx) {
    try {
      const handler = await loadHandler();
      return await handler(request, env, ctx);
    } catch (error) {
      handlerPromise = null;
      console.error("solo-vpn fetch error", error);
      const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      return new Response(`Solo VPN server error
${detail}
`, {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" }
      });
    }
  }
};
export {
  worker_default as default
};
