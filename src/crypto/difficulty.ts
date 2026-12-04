/**
 * Fractional / bit-level Proof-of-Work difficulty & target calculations,
 * Bitcoin compact `nBits` encoding, per-nibble target comparison, and
 * Bitcoin-accurate clamped difficulty retargeting.
 */

import { hexToBytes } from './sha256';

export const MIN_DIFFICULTY_BITS = 4.0;
export const MAX_DIFFICULTY_BITS = 24.0;

const MAX_256 = (1n << 256n) - 1n;

/**
 * Converts a fractional difficulty in bits `d` (where expected hashes = 2^d)
 * into an exact 256-bit unsigned BigInt target threshold.
 *
 * Examples:
 * - d = 8.0  -> target = 0x00ffffffff...ffff (2 leading hex zeros)
 * - d = 12.0 -> target = 0x000fffffff...ffff (3 leading hex zeros)
 * - d = 12.5 -> target = 0x000b504f33...ffff (smooth fractional threshold)
 * - d = 16.0 -> target = 0x0000ffffff...ffff (4 leading hex zeros)
 */
export function difficultyBitsToTargetBigInt(difficultyBits: number): bigint {
  const clamped = Math.max(0.25, Math.min(255, difficultyBits));
  const wholeBits = Math.floor(clamped);
  const frac = clamped - wholeBits;

  // Compute 2^(52 - frac) with full IEEE-754 mantissa precision
  const precisionShift = 52;
  const mantissa = BigInt(Math.round(Math.pow(2, precisionShift - frac)));
  const remainingShift = 256 - precisionShift - wholeBits;

  let target: bigint;
  if (remainingShift >= 0) {
    target = (mantissa << BigInt(remainingShift)) - 1n;
  } else {
    target = (mantissa >> BigInt(-remainingShift)) - 1n;
  }

  if (target < 1n) return 1n;
  if (target > MAX_256) return MAX_256;
  return target;
}

export function targetBigIntToHex(target: bigint): string {
  return target.toString(16).padStart(64, '0');
}

export function difficultyBitsToTargetHex(difficultyBits: number): string {
  return targetBigIntToHex(difficultyBitsToTargetBigInt(difficultyBits));
}

export function difficultyBitsToTargetBytes(difficultyBits: number): Uint8Array {
  return hexToBytes(difficultyBitsToTargetHex(difficultyBits));
}

/**
 * Encodes a 256-bit target into Bitcoin's 32-bit compact `nBits` representation
 * (1-byte exponent + 3-byte mantissa, matching Bitcoin Core `GetCompact`).
 */
export function targetBigIntToCompactBits(target: bigint): number {
  if (target <= 0n) return 0;
  let hex = target.toString(16);
  if (hex.length % 2 !== 0) hex = '0' + hex;
  let size = hex.length / 2;
  let compact: number;

  if (size <= 3) {
    compact = Number(target) << (8 * (3 - size));
  } else {
    const topBytes = target >> BigInt(8 * (size - 3));
    compact = Number(topBytes & 0xffffffn);
  }

  // If highest bit of mantissa is set, shift right and increment exponent
  // (Bitcoin's signed compact encoding rule)
  if ((compact & 0x00800000) !== 0) {
    compact >>>= 8;
    size += 1;
  }

  return ((size << 24) | (compact & 0x007fffff)) >>> 0;
}

export function difficultyBitsToCompactBits(difficultyBits: number): number {
  return targetBigIntToCompactBits(difficultyBitsToTargetBigInt(difficultyBits));
}

export function formatCompactBits(bits: number): string {
  return '0x' + (bits >>> 0).toString(16).padStart(8, '0');
}

/**
 * Exact unsigned 256-bit comparison: returns true iff hash <= target.
 * Works directly on lowercase 64-character big-endian hex strings.
 */
export function hashHexMeetsTarget(hashHex: string, targetHex: string): boolean {
  return hashHex <= targetHex;
}

/**
 * Zero-allocation byte-wise unsigned 256-bit comparison: hashBytes <= targetBytes.
 */
export function hashBytesMeetsTarget(
  hashBytes: Uint8Array,
  targetBytes: Uint8Array
): boolean {
  for (let i = 0; i < 32; i++) {
    const h = hashBytes[i];
    const t = targetBytes[i];
    if (h < t) return true;
    if (h > t) return false;
  }
  return true;
}

export function countLeadingZeroBits(hashHex: string): number {
  let bits = 0;
  for (let i = 0; i < hashHex.length; i++) {
    const nibble = parseInt(hashHex[i], 16);
    if (nibble === 0) {
      bits += 4;
    } else {
      bits += Math.clz32(nibble) - 28;
      break;
    }
  }
  return bits;
}

export function countLeadingZeroHex(hashHex: string): number {
  let zeros = 0;
  for (let i = 0; i < hashHex.length; i++) {
    if (hashHex[i] === '0') zeros++;
    else break;
  }
  return zeros;
}

export type HashNibbleStatus =
  | 'valid-zero'     // Leading 0 matching a required 0 in target (emerald)
  | 'valid-pass'     // First strictly-less nibble deciding hash < target (bright emerald)
  | 'valid-equal'    // Equal to non-zero target nibble before deciding digit (emerald-soft)
  | 'failing'        // First nibble strictly greater than target nibble (crimson)
  | 'trailing-valid' // Remaining nibbles after passing (emerald-muted)
  | 'trailing-fail'; // Remaining nibbles after failing (slate)

export interface HashTargetAnalysis {
  isValid: boolean;
  leadingZeroBits: number;
  leadingZeroHex: number;
  decidingIndex: number; // First index where hash[i] !== target[i], or -1 if equal
  nibbles: Array<{
    char: string;
    targetChar: string;
    status: HashNibbleStatus;
  }>;
}

/**
 * Classifies every single one of the 64 hex nibbles of `hashHex` against
 * `targetHex` for live emerald/crimson visual highlighting.
 */
export function analyzeHashAgainstTarget(
  hashHex: string,
  targetHex: string
): HashTargetAnalysis {
  const isValid = hashHexMeetsTarget(hashHex, targetHex);
  const leadingZeroBits = countLeadingZeroBits(hashHex);
  const leadingZeroHex = countLeadingZeroHex(hashHex);

  let decidingIndex = -1;
  for (let i = 0; i < 64; i++) {
    if (hashHex[i] !== targetHex[i]) {
      decidingIndex = i;
      break;
    }
  }

  const nibbles: HashTargetAnalysis['nibbles'] = [];
  for (let i = 0; i < 64; i++) {
    const char = hashHex[i] ?? '0';
    const targetChar = targetHex[i] ?? '0';
    let status: HashNibbleStatus;

    if (decidingIndex === -1) {
      // Exact equality (valid)
      status = char === '0' && targetChar === '0' ? 'valid-zero' : 'valid-equal';
    } else if (i < decidingIndex) {
      status = char === '0' && targetChar === '0' ? 'valid-zero' : 'valid-equal';
    } else if (i === decidingIndex) {
      status = isValid ? 'valid-pass' : 'failing';
    } else {
      status = isValid ? 'trailing-valid' : 'trailing-fail';
    }

    nibbles.push({ char, targetChar, status });
  }

  return {
    isValid,
    leadingZeroBits,
    leadingZeroHex,
    decidingIndex,
    nibbles,
  };
}

export interface RetargetCalculation {
  oldDifficultyBits: number;
  newDifficultyBits: number;
  oldDifficultyLinear: number;
  newDifficultyLinear: number;
  expectedEpochTimeSec: number;
  actualEpochTimeSec: number;
  rawRatio: number;
  clampedRatio: number;
  wasClamped: boolean;
}

/**
 * Bitcoin's exact retargeting equation:
 *   newDifficulty = oldDifficulty * clamp(expectedEpochTime / actualEpochTime, 0.25, 4.0)
 * where linear difficulty D = 2^(difficultyBits).
 */
export function calculateRetargetedDifficulty(
  oldDifficultyBits: number,
  expectedEpochTimeSec: number,
  actualEpochTimeSec: number
): RetargetCalculation {
  const safeActual = Math.max(actualEpochTimeSec, 0.05);
  const rawRatio = expectedEpochTimeSec / safeActual;
  const clampedRatio = Math.max(0.25, Math.min(4.0, rawRatio));
  const wasClamped = rawRatio !== clampedRatio;

  const oldDifficultyLinear = Math.pow(2, oldDifficultyBits);
  const unclampedNewBits = oldDifficultyBits + Math.log2(clampedRatio);
  // Snap cleanly to 0.05-bit precision and stay within interactive range
  const newDifficultyBits =
    Math.round(
      Math.max(MIN_DIFFICULTY_BITS, Math.min(MAX_DIFFICULTY_BITS, unclampedNewBits)) * 20
    ) / 20;
  const newDifficultyLinear = Math.pow(2, newDifficultyBits);

  return {
    oldDifficultyBits,
    newDifficultyBits,
    oldDifficultyLinear,
    newDifficultyLinear,
    expectedEpochTimeSec,
    actualEpochTimeSec: safeActual,
    rawRatio,
    clampedRatio,
    wasClamped,
  };
}

export function expectedHashesForDifficulty(difficultyBits: number): number {
  return Math.pow(2, difficultyBits);
}
