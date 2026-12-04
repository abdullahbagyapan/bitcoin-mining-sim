export function formatHashRate(hps: number): string {
  if (!Number.isFinite(hps) || hps <= 0) return '0 H/s';
  if (hps >= 1_000_000) return `${(hps / 1_000_000).toFixed(2)} MH/s`;
  if (hps >= 10_000) return `${(hps / 1_000).toFixed(1)} KH/s`;
  if (hps >= 1_000) return `${(hps / 1_000).toFixed(2)} KH/s`;
  if (hps >= 100) return `${Math.round(hps)} H/s`;
  if (hps >= 10) return `${hps.toFixed(1)} H/s`;
  return `${hps.toFixed(1)} H/s`;
}

export function formatCompactNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.round(n).toLocaleString();
}

export function shortHash(hash: string, head = 8, tail = 6): string {
  if (!hash) return '';
  if (hash.length <= head + tail + 1) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function formatProbability(difficultyBits: number): string {
  const expected = Math.pow(2, difficultyBits);
  if (expected >= 1_000_000) {
    return `1 / ${(expected / 1_000_000).toFixed(2)}M`;
  }
  if (expected >= 1_000) {
    return `1 / ${(expected / 1_000).toFixed(1)}K`;
  }
  return `1 / ${Math.round(expected).toLocaleString()}`;
}

export function formatWinPercentage(difficultyBits: number): string {
  const pct = Math.pow(2, -difficultyBits) * 100;
  if (pct >= 1) return `${pct.toFixed(2)}%`;
  if (pct >= 0.01) return `${pct.toFixed(4)}%`;
  return `${pct.toExponential(2)}%`;
}

export function formatEpochTimestamp(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

/**
 * Logarithmic slider mapping for Hash Rate:
 * Slider value [0 .. 100]:
 *   0..95 maps logarithmically from 1 H/s to 50,000 H/s
 *   96..100 represents "Max Worker Speed"
 */
export function sliderToHashRate(pos: number): { rate: number; isMax: boolean } {
  if (pos >= 97) {
    return { rate: 100_000, isMax: true };
  }
  const minLog = Math.log10(1);
  const maxLog = Math.log10(50_000);
  const t = Math.max(0, Math.min(1, pos / 96));
  const raw = Math.pow(10, minLog + t * (maxLog - minLog));
  if (raw < 30) return { rate: Math.max(1, Math.round(raw)), isMax: false };
  if (raw < 200) return { rate: Math.round(raw / 5) * 5, isMax: false };
  if (raw < 2000) return { rate: Math.round(raw / 50) * 50, isMax: false };
  return { rate: Math.round(raw / 250) * 250, isMax: false };
}

export function hashRateToSlider(rate: number, isMax: boolean): number {
  if (isMax) return 100;
  const clamped = Math.max(1, Math.min(50_000, rate));
  const maxLog = Math.log10(50_000);
  return Math.round((Math.log10(clamped) / maxLog) * 96);
}
