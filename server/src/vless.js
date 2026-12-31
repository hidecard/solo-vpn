// VLESS request-header parsing (the header a client sends first inside
// the WebSocket). Layout:
//
//   version (1 byte, currently 0)
//   UUID (16 bytes)
//   addons length (1 byte) + addons (that many bytes)
//   command (1 byte: 1 = TCP, 2 = UDP, 3 = mux)
//   destination port (2 bytes, big-endian)
//   address type (1 byte: 1 = IPv4, 2 = domain, 3 = IPv6)
//   destination address (variable)
//   ... payload follows ...
//
// For UDP, each datagram after the header is framed with a 2-byte
// big-endian length prefix.

import { parseAddress, timingSafeEqualBytes, uuidToBytes } from './util.js';

export const VLESS_COMMAND_TCP = 1;
export const VLESS_COMMAND_UDP = 2;

/**
 * Parse and authenticate a VLESS header from the start of `bytes`.
 *
 * `expectedUuid` is the configured UUID string. When it is missing or
 * invalid every connection is rejected (no open proxy).
 *
 * Returns one of:
 *   { ok: true, version, command, host, port, payloadOffset }
 *   { ok: false, reason: 'truncated' | 'auth' | 'invalid', message }
 * 'truncated' means more bytes could complete the header; the other
 * reasons are final rejections.
 */
export function parseVlessHeader(bytes, expectedUuid) {
  const expected = uuidToBytes(expectedUuid ?? '');
  if (!expected) {
    return { ok: false, reason: 'auth', message: 'VLESS is not configured' };
  }
  // version + UUID + addons-length is the fixed 18-byte prefix.
  if (bytes.length < 18) {
    return { ok: false, reason: 'truncated', message: 'header too short' };
  }
  const version = bytes[0];
  if (version !== 0) {
    return { ok: false, reason: 'invalid', message: `unsupported VLESS version ${version}` };
  }
  const presentedUuid = bytes.subarray(1, 17);
  if (!timingSafeEqualBytes(presentedUuid, expected)) {
    return { ok: false, reason: 'auth', message: 'UUID mismatch' };
  }

  const addonsLength = bytes[17];
  const commandOffset = 18 + addonsLength;
  // command + port (2) + address type (1) must be present.
  if (bytes.length < commandOffset + 4) {
    return { ok: false, reason: 'truncated', message: 'header too short' };
  }
  const command = bytes[commandOffset];
  if (command !== VLESS_COMMAND_TCP && command !== VLESS_COMMAND_UDP) {
    // Command 3 (mux) and anything else is not supported by Solo VPN.
    return { ok: false, reason: 'invalid', message: `unsupported VLESS command ${command}` };
  }
  const port = (bytes[commandOffset + 1] << 8) | bytes[commandOffset + 2];
  const address = parseAddress(bytes, commandOffset + 3, 'vless');
  if (address.truncated) {
    return { ok: false, reason: 'truncated', message: 'address incomplete' };
  }
  if (address.invalid) {
    return { ok: false, reason: 'invalid', message: 'bad destination address' };
  }
  return {
    ok: true,
    version,
    command,
    host: address.host,
    port,
    payloadOffset: address.nextOffset,
  };
}

/** The 2-byte VLESS response header sent back before the payload. */
export function vlessResponseHeader(version = 0) {
  return new Uint8Array([version, 0]);
}

/** Frame one UDP datagram for the VLESS UDP stream (length prefix). */
export function frameVlessUdpPacket(packet) {
  const framed = new Uint8Array(2 + packet.length);
  framed[0] = (packet.length >> 8) & 0xff;
  framed[1] = packet.length & 0xff;
  framed.set(packet, 2);
  return framed;
}

/**
 * Split a buffer of length-prefixed VLESS UDP packets.
 * Returns { packets, rest } where `rest` is the incomplete tail that
 * must be kept and prepended to the next chunk.
 */
export function extractVlessUdpPackets(buffer) {
  const packets = [];
  let offset = 0;
  while (buffer.length - offset >= 2) {
    const length = (buffer[offset] << 8) | buffer[offset + 1];
    if (buffer.length - offset - 2 < length) break;
    packets.push(buffer.slice(offset + 2, offset + 2 + length));
    offset += 2 + length;
  }
  return { packets, rest: buffer.slice(offset) };
}
