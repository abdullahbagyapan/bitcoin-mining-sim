/**
 * Authentic 80-byte Bitcoin Block Header serializer and Double SHA-256 hasher.
 *
 * Byte Layout (80 bytes total, little-endian integer fields, reversed 32-byte hashes):
 *   0..3   (4 bytes):  nVersion        (int32 LE)
 *   4..35  (32 bytes): hashPrevBlock   (internal byte order = reversed display hex)
 *   36..67 (32 bytes): hashMerkleRoot  (internal byte order = reversed display hex)
 *   68..71 (4 bytes):  nTime           (uint32 LE, Unix epoch seconds)
 *   72..75 (4 bytes):  nBits           (uint32 LE, compact target threshold)
 *   76..79 (4 bytes):  nNonce          (uint32 LE, 0..4,294,967,295)
 */

import {
  bytesToHex,
  doubleSha256,
  hexToBytes,
  reverseBytes,
} from './sha256';
import {
  difficultyBitsToCompactBits,
  difficultyBitsToTargetHex,
} from './difficulty';

export interface BlockHeader {
  version: number;
  prevBlockHash: string; // 64-char big-endian display hex
  merkleRoot: string;    // 64-char big-endian display hex
  timestamp: number;     // Unix epoch seconds (uint32)
  bits: number;          // Compact nBits target (uint32)
  nonce: number;         // uint32 (0..0xFFFFFFFF)
  extraNonce: number;    // Rolled over inside coinbase TX when nonce wraps
  difficultyBits: number;
  targetHex: string;     // Full 64-char big-endian target threshold
}

export interface SerializedHeaderBreakdown {
  rawBytes: Uint8Array;
  fullHex: string;
  versionHex: string;
  prevBlockHashHex: string;
  merkleRootHex: string;
  timestampHex: string;
  bitsHex: string;
  nonceHex: string;
}

export interface HeaderHashResult {
  headerHex: string;
  round1Hex: string;
  hashHex: string;
  round1Bytes: Uint8Array;
  displayBytes: Uint8Array;
}

export const BITCOIN_DEFAULT_VERSION = 0x20000000;

/**
 * Serializes a BlockHeader into the exact 80-byte wire format hashed by Bitcoin nodes.
 */
export function serializeBlockHeader(header: Pick<
  BlockHeader,
  'version' | 'prevBlockHash' | 'merkleRoot' | 'timestamp' | 'bits' | 'nonce'
>): Uint8Array {
  const buf = new Uint8Array(80);
  const view = new DataView(buf.buffer);

  // 0..3: Version (LE)
  view.setUint32(0, header.version >>> 0, true);

  // 4..35: Previous Block Hash (reversed from big-endian display hex to internal order)
  const prevBytes = reverseBytes(hexToBytes(header.prevBlockHash.padStart(64, '0')));
  buf.set(prevBytes.subarray(0, 32), 4);

  // 36..67: Merkle Root (reversed from big-endian display hex to internal order)
  const merkleBytes = reverseBytes(hexToBytes(header.merkleRoot.padStart(64, '0')));
  buf.set(merkleBytes.subarray(0, 32), 36);

  // 68..71: Timestamp (uint32 LE)
  view.setUint32(68, header.timestamp >>> 0, true);

  // 72..75: Compact Target Bits (uint32 LE)
  view.setUint32(72, header.bits >>> 0, true);

  // 76..79: Nonce (uint32 LE)
  view.setUint32(76, header.nonce >>> 0, true);

  return buf;
}

export function getSerializedHeaderBreakdown(
  header: Pick<
    BlockHeader,
    'version' | 'prevBlockHash' | 'merkleRoot' | 'timestamp' | 'bits' | 'nonce'
  >
): SerializedHeaderBreakdown {
  const rawBytes = serializeBlockHeader(header);
  const fullHex = bytesToHex(rawBytes);
  return {
    rawBytes,
    fullHex,
    versionHex: fullHex.slice(0, 8),
    prevBlockHashHex: fullHex.slice(8, 72),
    merkleRootHex: fullHex.slice(72, 136),
    timestampHex: fullHex.slice(136, 144),
    bitsHex: fullHex.slice(144, 152),
    nonceHex: fullHex.slice(152, 160),
  };
}

/**
 * Executes real Bitcoin Double SHA-256 on an 80-byte serialized block header.
 */
export function hashBlockHeader(
  header: Pick<
    BlockHeader,
    'version' | 'prevBlockHash' | 'merkleRoot' | 'timestamp' | 'bits' | 'nonce'
  >
): HeaderHashResult {
  const raw = serializeBlockHeader(header);
  const result = doubleSha256(raw, true);
  return {
    headerHex: bytesToHex(raw),
    round1Hex: result.round1Hex,
    hashHex: result.hashHex,
    round1Bytes: result.round1,
    displayBytes: result.displayBytes,
  };
}

export function createCandidateHeader(params: {
  prevBlockHash: string;
  merkleRoot: string;
  difficultyBits: number;
  timestamp?: number;
  nonce?: number;
  extraNonce?: number;
  version?: number;
}): BlockHeader {
  const targetHex = difficultyBitsToTargetHex(params.difficultyBits);
  const bits = difficultyBitsToCompactBits(params.difficultyBits);
  return {
    version: params.version ?? BITCOIN_DEFAULT_VERSION,
    prevBlockHash: params.prevBlockHash,
    merkleRoot: params.merkleRoot,
    timestamp: params.timestamp ?? Math.floor(Date.now() / 1000),
    bits,
    nonce: params.nonce ?? 0,
    extraNonce: params.extraNonce ?? 0,
    difficultyBits: params.difficultyBits,
    targetHex,
  };
}
