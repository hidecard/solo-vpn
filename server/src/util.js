// Small byte / string helpers shared by the protocol parsers.
// Original code written for Solo VPN.

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function encodeText(value) {
  return textEncoder.encode(value);
}

export function decodeText(bytes) {
  return textDecoder.decode(bytes);
}

/** Concatenate Uint8Array chunks into one Uint8Array. */
export function concatBytes(chunks) {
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

/** Coerce a WebSocket message payload into a Uint8Array. */
export function toBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (typeof data === 'string') return encodeText(data);
  return new Uint8Array(0);
}

/**
 * Decode base64url (with or without padding) into bytes.
 * Used for WebSocket early data carried in `sec-websocket-protocol`.
 * Returns null when the input is not valid base64url.
 */
export function decodeBase64Url(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed === '') return new Uint8Array(0);
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(trimmed)) return null;
  const base64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Encode bytes as unpadded base64url. */
export function encodeBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Encode a UTF-8 string as standard base64 (subscription body / title). */
export function encodeBase64Text(value) {
  const bytes = encodeText(value);
  let binary = '';
  // Chunked to avoid argument-count limits on large strings.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}

/** Parse a UUID string into its 16 bytes, or return null when invalid. */
export function uuidToBytes(value) {
  if (!isValidUuid(value)) return null;
  const hex = value.trim().replace(/-/g, '');
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Constant-time comparison for byte arrays of possibly different length. */
export function timingSafeEqualBytes(a, b) {
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

/** Constant-time comparison for strings (tokens, password hashes). */
export function timingSafeEqualText(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return timingSafeEqualBytes(encodeText(a), encodeText(b));
}

export function formatIpv6(bytes) {
  const groups = [];
  for (let i = 0; i < 16; i += 2) {
    groups.push(((bytes[i] << 8) | bytes[i + 1]).toString(16));
  }
  // Compress the longest run of zero groups (at least two) into "::".
  let bestStart = -1;
  let bestLength = 0;
  let runStart = -1;
  let runLength = 0;
  for (let i = 0; i < groups.length; i += 1) {
    if (groups[i] === '0') {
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
  if (bestLength < 2) return groups.join(':');
  const left = groups.slice(0, bestStart).join(':');
  const right = groups.slice(bestStart + bestLength).join(':');
  return `${left}::${right}`;
}

/**
 * Parse a protocol address field.
 *
 * `scheme` selects the address-type numbering:
 *   - 'vless':  1 = IPv4, 2 = domain, 3 = IPv6
 *   - 'trojan': 1 = IPv4, 3 = domain, 4 = IPv6 (SOCKS5 numbering)
 *
 * Returns { host, nextOffset, raw } where `raw` is the exact
 * type+address bytes (useful to echo a Trojan UDP destination back),
 * or { truncated: true }, or { invalid: true }.
 */
export function parseAddress(bytes, offset, scheme) {
  if (offset >= bytes.length) return { truncated: true };
  const type = bytes[offset];
  const domainType = scheme === 'vless' ? 2 : 3;
  const ipv6Type = scheme === 'vless' ? 3 : 4;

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
    if (host.includes('\0')) return { invalid: true };
    return { host, nextOffset: offset + 2 + length, raw: bytes.slice(offset, offset + 2 + length) };
  }
  if (type === ipv6Type) {
    if (bytes.length < offset + 17) return { truncated: true };
    const host = formatIpv6(bytes.subarray(offset + 1, offset + 17));
    return { host, nextOffset: offset + 17, raw: bytes.slice(offset, offset + 17) };
  }
  return { invalid: true };
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
