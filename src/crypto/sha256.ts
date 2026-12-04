/**
 * Pure TypeScript synchronous FIPS 180-4 SHA-256 & Double SHA-256 (SHA256d)
 * implementation. Zero external dependencies, deterministic single-stepping,
 * and zero-allocation fast paths for Web Worker high-hashrate execution.
 */

const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const H_INIT = new Int32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const HEX_TABLE: string[] = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, '0')
);

const textEncoder = new TextEncoder();

export function utf8ToBytes(str: string): Uint8Array {
  return textEncoder.encode(str);
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += HEX_TABLE[bytes[i]];
  }
  return out;
}

export function bytesToHexReversed(bytes: Uint8Array): string {
  let out = '';
  for (let i = bytes.length - 1; i >= 0; i--) {
    out += HEX_TABLE[bytes[i]];
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '0' + hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function reverseBytes(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0, j = bytes.length - 1; i < bytes.length; i++, j--) {
    out[i] = bytes[j];
  }
  return out;
}

function compressBlock(
  state: Int32Array,
  block: Uint8Array,
  offset: number,
  w: Int32Array
): void {
  for (let i = 0; i < 16; i++) {
    const j = offset + i * 4;
    w[i] =
      (block[j] << 24) |
      (block[j + 1] << 16) |
      (block[j + 2] << 8) |
      block[j + 3];
  }

  for (let i = 16; i < 64; i++) {
    const w15 = w[i - 15];
    const w2 = w[i - 2];
    const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
    const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
  }

  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + S1 + ch + K[i] + w[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) | 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) | 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) | 0;
  }

  state[0] = (state[0] + a) | 0;
  state[1] = (state[1] + b) | 0;
  state[2] = (state[2] + c) | 0;
  state[3] = (state[3] + d) | 0;
  state[4] = (state[4] + e) | 0;
  state[5] = (state[5] + f) | 0;
  state[6] = (state[6] + g) | 0;
  state[7] = (state[7] + h) | 0;
}

function writeStateToBytes(state: Int32Array, out: Uint8Array): void {
  for (let i = 0; i < 8; i++) {
    const v = state[i];
    const j = i * 4;
    out[j] = (v >>> 24) & 0xff;
    out[j + 1] = (v >>> 16) & 0xff;
    out[j + 2] = (v >>> 8) & 0xff;
    out[j + 3] = v & 0xff;
  }
}

// Reusable scratch buffers for general single-threaded SHA-256 calls
const scratchState = new Int32Array(8);
const scratchW = new Int32Array(64);

/**
 * Computes standard FIPS 180-4 SHA-256 over arbitrary bytes.
 */
export function sha256(data: Uint8Array): Uint8Array {
  const len = data.length;
  // Total padded length: data + 1 byte (0x80) + 8 bytes (bit length), rounded up to 64
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data, 0);
  padded[len] = 0x80;

  // Big-endian 64-bit length in bits
  const bitLenHi = Math.floor(len / 0x20000000);
  const bitLenLo = (len << 3) >>> 0;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  scratchState.set(H_INIT);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    compressBlock(scratchState, padded, offset, scratchW);
  }

  const out = new Uint8Array(32);
  writeStateToBytes(scratchState, out);
  return out;
}

export function sha256Hex(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? utf8ToBytes(input) : input;
  return bytesToHex(sha256(bytes));
}

export interface DoubleSha256Result {
  round1: Uint8Array;
  round2: Uint8Array;
  round1Hex: string;
  /** Standard Bitcoin display hash (byte-reversed big-endian hex if reverseDisplay=true) */
  hashHex: string;
  /** Raw digest bytes in display order */
  displayBytes: Uint8Array;
}

/**
 * Computes Bitcoin Double SHA-256: SHA256(SHA256(data)).
 * Returns both intermediate Round 1 and final Round 2 digests.
 */
export function doubleSha256(
  data: Uint8Array,
  reverseDisplay = true
): DoubleSha256Result {
  const round1 = sha256(data);
  const round2 = sha256(round1);
  const displayBytes = reverseDisplay ? reverseBytes(round2) : round2;
  return {
    round1,
    round2,
    round1Hex: bytesToHex(round1),
    hashHex: bytesToHex(displayBytes),
    displayBytes,
  };
}

/**
 * High-performance reusable Double SHA-256 hasher specialized for 80-byte
 * Bitcoin block headers using midstate precomputation on bytes 0..63
 * (matching real Bitcoin mining software). Produces bit-for-bit identical
 * Round 1 and Round 2 digests as `doubleSha256(header80)`.
 */
export class FastHeaderHasher {
  private readonly midstate = new Int32Array(8);
  private readonly state = new Int32Array(8);
  private readonly w = new Int32Array(64);
  private readonly block2 = new Uint8Array(64);
  private readonly round2Block = new Uint8Array(64);
  public readonly round1Bytes = new Uint8Array(32);
  public readonly round2Bytes = new Uint8Array(32);
  public readonly displayBytes = new Uint8Array(32);

  constructor() {
    // Fixed padding for 80-byte message in block 2 (bytes 16..63):
    // 80 bytes = 640 bits = 0x0280
    this.block2[16] = 0x80;
    this.block2[62] = 0x02;
    this.block2[63] = 0x80;

    // Fixed padding for 32-byte Round 1 digest in Round 2 (bytes 32..63):
    // 32 bytes = 256 bits = 0x0100
    this.round2Block[32] = 0x80;
    this.round2Block[62] = 0x01;
    this.round2Block[63] = 0x00;
  }

  /**
   * Loads an 80-byte serialized header and precomputes the SHA-256 midstate
   * over bytes 0..63 (version + prevHash + first 28 bytes of merkleRoot).
   */
  public loadHeader(header80: Uint8Array): void {
    if (header80.length !== 80) {
      throw new Error(`Expected 80-byte Bitcoin header, got ${header80.length}`);
    }
    this.midstate.set(H_INIT);
    compressBlock(this.midstate, header80, 0, this.w);
    // Copy remaining 16 bytes (64..79) into block2[0..15]
    for (let i = 0; i < 16; i++) {
      this.block2[i] = header80[64 + i];
    }
  }

  /**
   * Updates timestamp (uint32 LE at header offset 68 -> block2 offset 4)
   * and nonce (uint32 LE at header offset 76 -> block2 offset 12), then runs
   * real SHA-256 Round 1 completion + SHA-256 Round 2.
   */
  public hashWithNonce(nonce: number, timestamp?: number): void {
    if (timestamp !== undefined) {
      const t = timestamp >>> 0;
      this.block2[4] = t & 0xff;
      this.block2[5] = (t >>> 8) & 0xff;
      this.block2[6] = (t >>> 16) & 0xff;
      this.block2[7] = (t >>> 24) & 0xff;
    }

    const n = nonce >>> 0;
    this.block2[12] = n & 0xff;
    this.block2[13] = (n >>> 8) & 0xff;
    this.block2[14] = (n >>> 16) & 0xff;
    this.block2[15] = (n >>> 24) & 0xff;

    // Finish Round 1 from midstate
    this.state.set(this.midstate);
    compressBlock(this.state, this.block2, 0, this.w);
    writeStateToBytes(this.state, this.round1Bytes);

    // Round 2: SHA-256 of 32-byte round1 digest
    this.round2Block.set(this.round1Bytes, 0);
    this.state.set(H_INIT);
    compressBlock(this.state, this.round2Block, 0, this.w);
    writeStateToBytes(this.state, this.round2Bytes);

    // Reverse into big-endian display order (Bitcoin block hash byte order)
    for (let i = 0; i < 32; i++) {
      this.displayBytes[i] = this.round2Bytes[31 - i];
    }
  }

  public getRound1Hex(): string {
    return bytesToHex(this.round1Bytes);
  }

  public getHashHex(): string {
    return bytesToHex(this.displayBytes);
  }
}
