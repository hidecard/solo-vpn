// Trojan request-header parsing (the header a client sends first
// inside the WebSocket). Layout:
//
//   hex(SHA-224(password)) (56 ASCII characters)
//   CRLF
//   command (1 byte: 1 = TCP connect, 3 = UDP associate)
//   address type (1 byte: 1 = IPv4, 3 = domain, 4 = IPv6)
//   destination address (variable)
//   destination port (2 bytes, big-endian)
//   CRLF
//   ... payload follows ...
//
// UDP datagrams after the header are framed as:
//   address type + address + port (2) + length (2) + CRLF + payload

import { sha224Hex } from './sha224.js';
import { concatBytes, decodeText, parseAddress, timingSafeEqualText } from './util.js';

export const TROJAN_COMMAND_TCP = 1;
export const TROJAN_COMMAND_UDP = 3;

const CR = 0x0d;
const LF = 0x0a;

/**
 * True when the buffer could be the start of a Trojan header: 56 hex
 * characters followed by CRLF. Used to tell Trojan apart from VLESS on
 * the same WebSocket endpoint. A short buffer that is still a prefix
 * of that shape also returns true so the caller waits for more bytes.
 */
export function looksLikeTrojan(bytes) {
  const checked = Math.min(bytes.length, 56);
  for (let i = 0; i < checked; i += 1) {
    const byte = bytes[i];
    const isHex =
      (byte >= 0x30 && byte <= 0x39) || // 0-9
      (byte >= 0x61 && byte <= 0x66) || // a-f
      (byte >= 0x41 && byte <= 0x46); // A-F
    if (!isHex) return false;
  }
  if (bytes.length > 56 && bytes[56] !== CR) return false;
  if (bytes.length > 57 && bytes[57] !== LF) return false;
  return true;
}

/**
 * Parse and authenticate a Trojan header from the start of `bytes`.
 *
 * `password` is the configured plaintext password. When it is empty or
 * unset, Trojan is disabled and every connection is rejected.
 *
 * Returns one of:
 *   { ok: true, command, host, port, payloadOffset }
 *   { ok: false, reason: 'truncated' | 'auth' | 'invalid', message }
 */
export function parseTrojanHeader(bytes, password) {
  if (!password) {
    return { ok: false, reason: 'auth', message: 'Trojan is not configured' };
  }
  // 56 hash chars + CRLF + command + address type is the fixed prefix.
  if (bytes.length < 60) {
    return { ok: false, reason: 'truncated', message: 'header too short' };
  }
  if (bytes[56] !== CR || bytes[57] !== LF) {
    return { ok: false, reason: 'invalid', message: 'missing CRLF after password hash' };
  }
  const presentedHash = decodeText(bytes.subarray(0, 56)).toLowerCase();
  const expectedHash = sha224Hex(password);
  if (!timingSafeEqualText(presentedHash, expectedHash)) {
    return { ok: false, reason: 'auth', message: 'password hash mismatch' };
  }

  const command = bytes[58];
  if (command !== TROJAN_COMMAND_TCP && command !== TROJAN_COMMAND_UDP) {
    return { ok: false, reason: 'invalid', message: `unsupported Trojan command ${command}` };
  }
  const address = parseAddress(bytes, 59, 'trojan');
  if (address.truncated) {
    return { ok: false, reason: 'truncated', message: 'address incomplete' };
  }
  if (address.invalid) {
    return { ok: false, reason: 'invalid', message: 'bad destination address' };
  }
  // port (2 bytes) + CRLF must follow the address.
  if (bytes.length < address.nextOffset + 4) {
    return { ok: false, reason: 'truncated', message: 'header too short' };
  }
  const portOffset = address.nextOffset;
  const port = (bytes[portOffset] << 8) | bytes[portOffset + 1];
  if (bytes[portOffset + 2] !== CR || bytes[portOffset + 3] !== LF) {
    return { ok: false, reason: 'invalid', message: 'missing CRLF after destination' };
  }
  return {
    ok: true,
    command,
    host: address.host,
    port,
    payloadOffset: portOffset + 4,
  };
}

/**
 * Split a buffer of Trojan UDP frames.
 * Returns { packets, rest, invalid } where each packet is
 * { host, port, rawAddress, payload } and `rest` is the incomplete
 * tail to keep for the next chunk. `invalid` is true when a complete
 * frame header is malformed (the connection should be closed).
 */
export function extractTrojanUdpPackets(buffer) {
  const packets = [];
  let offset = 0;
  while (offset < buffer.length) {
    const address = parseAddress(buffer, offset, 'trojan');
    if (address.truncated) break;
    if (address.invalid) return { packets, rest: new Uint8Array(0), invalid: true };
    // port (2) + length (2) + CRLF (2) follow the address.
    if (buffer.length < address.nextOffset + 6) break;
    const portOffset = address.nextOffset;
    const port = (buffer[portOffset] << 8) | buffer[portOffset + 1];
    const length = (buffer[portOffset + 2] << 8) | buffer[portOffset + 3];
    if (buffer[portOffset + 4] !== CR || buffer[portOffset + 5] !== LF) {
      return { packets, rest: new Uint8Array(0), invalid: true };
    }
    const payloadOffset = portOffset + 6;
    if (buffer.length < payloadOffset + length) break;
    packets.push({
      host: address.host,
      port,
      rawAddress: address.raw,
      payload: buffer.slice(payloadOffset, payloadOffset + length),
    });
    offset = payloadOffset + length;
  }
  return { packets, rest: buffer.slice(offset), invalid: false };
}

/** Frame one UDP datagram for the Trojan UDP stream. */
export function frameTrojanUdpPacket(rawAddress, port, payload) {
  const header = new Uint8Array(6);
  header[0] = (port >> 8) & 0xff;
  header[1] = port & 0xff;
  header[2] = (payload.length >> 8) & 0xff;
  header[3] = payload.length & 0xff;
  header[4] = CR;
  header[5] = LF;
  return concatBytes([rawAddress, header, payload]);
}
