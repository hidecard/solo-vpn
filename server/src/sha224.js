// SHA-224 implemented from the FIPS 180-4 specification.
//
// The Workers Web Crypto API offers SHA-256 but not SHA-224, and the
// Trojan protocol authenticates with hex(SHA-224(password)), so the
// digest is computed here in plain JavaScript. SHA-224 is the SHA-256
// compression function with its own initial hash values and the output
// truncated to the first 28 bytes (224 bits).

import { encodeText } from './util.js';

// Round constants K: first 32 bits of the fractional parts of the cube
// roots of the first 64 prime numbers (FIPS 180-4, section 4.2.2).
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

// Initial hash values for SHA-224 (FIPS 180-4, section 5.3.2): the
// second 32 bits of the fractional parts of the square roots of the
// ninth through sixteenth prime numbers.
const INITIAL = new Uint32Array([
  0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939,
  0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4,
]);

function rotateRight(value, bits) {
  return (value >>> bits) | (value << (32 - bits));
}

/** Compute the 28-byte SHA-224 digest of a string or Uint8Array. */
export function sha224Bytes(input) {
  const message = typeof input === 'string' ? encodeText(input) : input;

  // Padding (FIPS 180-4, section 5.1.1): append a 1 bit, then zeros,
  // then the 64-bit big-endian message length in bits, so the total
  // length is a multiple of 64 bytes.
  const bitLength = message.length * 8;
  const paddedLength = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 4, bitLength >>> 0);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000));

  const hash = new Uint32Array(INITIAL);
  const schedule = new Uint32Array(64);

  for (let block = 0; block < paddedLength; block += 64) {
    for (let t = 0; t < 16; t += 1) {
      schedule[t] = view.getUint32(block + t * 4);
    }
    for (let t = 16; t < 64; t += 1) {
      const x = schedule[t - 15];
      const y = schedule[t - 2];
      const smallSigma0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ (x >>> 3);
      const smallSigma1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ (y >>> 10);
      schedule[t] = (schedule[t - 16] + smallSigma0 + schedule[t - 7] + smallSigma1) | 0;
    }

    let [a, b, c, d, e, f, g, h] = hash;
    for (let t = 0; t < 64; t += 1) {
      const bigSigma1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choose = (e & f) ^ (~e & g);
      const temp1 = (h + bigSigma1 + choose + K[t] + schedule[t]) | 0;
      const bigSigma0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (bigSigma0 + majority) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    hash[0] = (hash[0] + a) | 0;
    hash[1] = (hash[1] + b) | 0;
    hash[2] = (hash[2] + c) | 0;
    hash[3] = (hash[3] + d) | 0;
    hash[4] = (hash[4] + e) | 0;
    hash[5] = (hash[5] + f) | 0;
    hash[6] = (hash[6] + g) | 0;
    hash[7] = (hash[7] + h) | 0;
  }

  // SHA-224 output is the first seven hash words (28 bytes).
  const digest = new Uint8Array(28);
  const digestView = new DataView(digest.buffer);
  for (let i = 0; i < 7; i += 1) {
    digestView.setUint32(i * 4, hash[i] >>> 0);
  }
  return digest;
}

/** Lowercase hex SHA-224 digest (56 characters), as Trojan sends it. */
export function sha224Hex(input) {
  let hex = '';
  for (const byte of sha224Bytes(input)) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}
