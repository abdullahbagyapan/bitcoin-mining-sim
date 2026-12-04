/**
 * 256-bit Avalanche Effect Bit-Diff Calculator.
 * Compares two 64-character hex SHA-256 hashes bit-by-bit to visualize
 * the cryptographic avalanche effect (~50% bits flipped for a +1 nonce delta).
 */

export interface BitDiffResult {
  prevBits: Uint8Array;
  currBits: Uint8Array;
  /** 1 if bit flipped between prev and curr, 0 if unchanged (length 256) */
  flippedMask: Uint8Array;
  flippedCount: number;
  flipPercentage: number;
}

export function hexTo256Bits(hex: string): Uint8Array {
  const bits = new Uint8Array(256);
  const padded = hex.padStart(64, '0');
  for (let i = 0; i < 64; i++) {
    const nibble = parseInt(padded[i], 16) || 0;
    const base = i * 4;
    bits[base] = (nibble >>> 3) & 1;
    bits[base + 1] = (nibble >>> 2) & 1;
    bits[base + 2] = (nibble >>> 1) & 1;
    bits[base + 3] = nibble & 1;
  }
  return bits;
}

export function computeBitDiff(prevHashHex: string, currHashHex: string): BitDiffResult {
  const prevBits = hexTo256Bits(prevHashHex);
  const currBits = hexTo256Bits(currHashHex);
  const flippedMask = new Uint8Array(256);
  let flippedCount = 0;

  for (let i = 0; i < 256; i++) {
    const diff = prevBits[i] ^ currBits[i];
    flippedMask[i] = diff;
    flippedCount += diff;
  }

  return {
    prevBits,
    currBits,
    flippedMask,
    flippedCount,
    flipPercentage: (flippedCount / 256) * 100,
  };
}
