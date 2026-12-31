import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sha224Bytes, sha224Hex } from '../src/sha224.js';

test('SHA-224 known-answer: empty string', () => {
  assert.equal(
    sha224Hex(''),
    'd14a028c2a3a2bc9476102bb288234c415a2b01f828ea62ac5b3e42f',
  );
});

test('SHA-224 known-answer: "abc"', () => {
  assert.equal(
    sha224Hex('abc'),
    '23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7',
  );
});

test('SHA-224 known-answer: multi-block FIPS example', () => {
  assert.equal(
    sha224Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    '75388b16512776cc5dba5da1fd890150b0c6455cb4f58b1952522525',
  );
});

test('SHA-224 digest is 28 bytes and hex is 56 chars', () => {
  assert.equal(sha224Bytes('solo-vpn').length, 28);
  assert.match(sha224Hex('solo-vpn'), /^[0-9a-f]{56}$/);
});
