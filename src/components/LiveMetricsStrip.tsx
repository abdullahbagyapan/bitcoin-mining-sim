import React from 'react';
import {
  Clock,
  Coins,
  Cpu,
  Gauge,
  Hash,
  Layers,
  Percent,
  Target,
} from 'lucide-react';
import { expectedHashesForDifficulty } from '../crypto';
import { useSimulationStore } from '../store/simulationStore';
import {
  formatCompactNumber,
  formatHashRate,
  formatProbability,
  formatWinPercentage,
} from '../utils/format';

export const LiveMetricsStrip: React.FC = () => {
  const isRunning = useSimulationStore((s) => s.isRunning);
  const currentNetworkHashRate = useSimulationStore((s) => s.currentNetworkHashRate);
  const totalHashesComputed = useSimulationStore((s) => s.totalHashesComputed);
  const difficultyBits = useSimulationStore((s) => s.difficultyBits);
  const targetBlockTimeSec = useSimulationStore((s) => s.targetBlockTimeSec);
  const telemetry = useSimulationStore((s) => s.telemetry);
  const tpl = useSimulationStore((s) => s.template);
  const totalRevenue = useSimulationStore((s) => s.totalRevenueBtc);
  const canonicalHeight = useSimulationStore(
    (s) => s.blocks[s.blocks.length - 1]?.height ?? 0
  );

  const recentTimes = telemetry.slice(-10).map((t) => t.blockTimeSec);
  const avgBlockTime =
    recentTimes.length > 0
      ? recentTimes.reduce((a, b) => a + b, 0) / recentTimes.length
      : null;

  const expectedHashes = expectedHashesForDifficulty(difficultyBits);

  const metrics = [
    {
      label: 'Hash Rate',
      value: formatHashRate(isRunning ? currentNetworkHashRate : 0),
      sub: isRunning ? 'Live SHA256d/s' : 'Paused',
      icon: <Gauge className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />,
      accent: 'text-cyan-700 dark:text-cyan-300',
    },
    {
      label: 'Total Hashes',
      value: formatCompactNumber(totalHashesComputed),
      sub: `Block tries: ${formatCompactNumber(tpl.attempts)}`,
      icon: <Cpu className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
      accent: 'text-slate-900 dark:text-slate-100',
    },
    {
      label: 'Current Nonce',
      value: tpl.header.nonce.toLocaleString(),
      sub: `ExtraNonce #${tpl.header.extraNonce}`,
      icon: <Hash className="h-4 w-4 text-violet-600 dark:text-violet-400" />,
      accent: 'text-violet-700 dark:text-violet-300',
    },
    {
      label: 'Block Height',
      value: `#${canonicalHeight}`,
      sub: `Mining #${tpl.height}`,
      icon: <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
      accent: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Avg Block Time',
      value: avgBlockTime !== null ? `${avgBlockTime.toFixed(1)}s` : '—',
      sub: `Target: ${targetBlockTimeSec}s`,
      icon: <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
      accent: 'text-slate-900 dark:text-slate-100',
    },
    {
      label: 'Expected Hashes',
      value: formatCompactNumber(expectedHashes),
      sub: `2^${difficultyBits.toFixed(2)} (~${(difficultyBits / 4).toFixed(2)} hex 0s)`,
      icon: <Target className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
      accent: 'text-amber-800 dark:text-amber-200',
    },
    {
      label: 'Win Probability',
      value: formatProbability(difficultyBits),
      sub: `${formatWinPercentage(difficultyBits)} / hash`,
      icon: <Percent className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />,
      accent: 'text-cyan-800 dark:text-cyan-200',
    },
    {
      label: 'Miner Revenue',
      value: `${(tpl.subsidyBtc + tpl.totalFeesBtc).toFixed(4)} BTC`,
      sub: `Total won: ${totalRevenue.toFixed(3)} BTC`,
      icon: <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
      accent: 'text-emerald-700 dark:text-emerald-300',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {metrics.map((m) => (
        <div
          key={m.label}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-obsidian-900/90"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {m.label}
            </span>
            {m.icon}
          </div>
          <div className={`mt-1.5 truncate font-mono text-lg font-bold sm:text-xl ${m.accent}`}>
            {m.value}
          </div>
          <div className="mt-0.5 truncate font-mono text-xs text-slate-500">{m.sub}</div>
        </div>
      ))}
    </div>
  );
};
