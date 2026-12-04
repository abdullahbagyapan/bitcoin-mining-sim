import React, { useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Binary,
  CheckCircle2,
  Cpu,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  XCircle,
  Zap,
} from 'lucide-react';
import { analyzeHashAgainstTarget, computeBitDiff } from '../crypto';
import { useSimulationStore } from '../store/simulationStore';
import { formatHashRate, shortHash } from '../utils/format';
import { CopyButton } from './CopyButton';

const HashStreamCanvas: React.FC<{
  active: boolean;
  hashRate: number;
  isDark: boolean;
}> = ({ active, hashRate, isDark }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rateRef = useRef(hashRate);
  rateRef.current = hashRate;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const samples = new Float32Array(64);
    let offset = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const r = rateRef.current;
      const norm = active && r > 0 ? Math.min(1, Math.log10(Math.max(4, r)) / 5.2) : 0.08;
      const pulse = active
        ? Math.max(0.18, Math.min(0.95, norm + (Math.random() - 0.5) * 0.16))
        : 0.08;
      samples[offset % samples.length] = pulse;
      offset++;

      ctx.strokeStyle = isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(203, 213, 225, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const barW = w / samples.length;
      for (let i = 0; i < samples.length; i++) {
        const val = samples[(offset + i) % samples.length];
        const barH = Math.max(2, val * (h - 6));
        const x = i * barW;
        const y = h - barH - 2;
        ctx.fillStyle = active
          ? isDark
            ? '#22d3ee'
            : '#0284c7'
          : isDark
          ? '#334155'
          : '#cbd5e1';
        ctx.fillRect(x + 0.5, y, Math.max(1.5, barW - 1.5), barH);
      }

      if (active) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [active, isDark]);

  return (
    <canvas
      ref={canvasRef}
      width={460}
      height={32}
      className="h-8 w-full rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-obsidian-950"
    />
  );
};

export const PowEngineStage: React.FC = () => {
  const theme = useSimulationStore((s) => s.theme);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const runUntilFound = useSimulationStore((s) => s.runUntilFound);
  const foundWin = useSimulationStore((s) => s.foundBlockWinningSnapshot);
  const mode = useSimulationStore((s) => s.mode);
  const pipelineStage = useSimulationStore((s) => s.pipelineStage);
  const tpl = useSimulationStore((s) => s.template);
  const startRunUntilFound = useSimulationStore((s) => s.startRunUntilFound);
  const stopRunUntilFound = useSimulationStore((s) => s.stopRunUntilFound);
  const hashPlusOneNonce = useSimulationStore((s) => s.hashPlusOneNonce);
  const triggerExtraNonceRolloverTest = useSimulationStore(
    (s) => s.triggerExtraNonceRolloverTest
  );
  const currentNetworkHashRate = useSimulationStore((s) => s.currentNetworkHashRate);

  const isDark = theme === 'dark';
  const header = tpl.header;

  const activeHeight = foundWin ? foundWin.height : tpl.height;
  const activeNonce = foundWin ? foundWin.nonce : header.nonce;
  const activeExtraNonce = foundWin ? foundWin.extraNonce : header.extraNonce;
  const activeRound1Hex = foundWin ? foundWin.round1Hex : tpl.round1Hex;
  const activeHashHex = foundWin ? foundWin.hashHex : tpl.lastHashHex;
  const activePrevHashHex = foundWin ? foundWin.prevHashHex : tpl.prevHashHex;
  const activeTargetHex = foundWin ? foundWin.targetHex : header.targetHex;
  const activeDifficultyBits = foundWin ? foundWin.difficultyBits : header.difficultyBits;
  const activeAttempts = foundWin ? foundWin.attempts : tpl.attempts;

  const targetAnalysis = useMemo(
    () => analyzeHashAgainstTarget(activeHashHex, activeTargetHex),
    [activeHashHex, activeTargetHex]
  );

  const bitDiff = useMemo(
    () => computeBitDiff(activePrevHashHex, activeHashHex),
    [activePrevHashHex, activeHashHex]
  );

  const isValidWinner = Boolean(foundWin) || targetAnalysis.isValid;
  const isRound1Step = mode === 'step' && pipelineStage === 'pow-round1' && !foundWin;
  const isRound2Step = mode === 'step' && pipelineStage === 'pow-round2' && !foundWin;
  const isTargetStep = mode === 'step' && pipelineStage === 'target-check' && !foundWin;
  const isActivelyHashing = (isRunning || runUntilFound) && !foundWin;

  return (
    <div
      className={`flex flex-col gap-3.5 rounded-2xl border bg-white p-4 shadow-sm transition-colors sm:p-6 lg:h-full lg:justify-between lg:gap-0 dark:bg-obsidian-900/90 ${
        isValidWinner
          ? 'border-emerald-400 shadow-[0_0_28px_rgba(16,185,129,0.18)]'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 lg:h-14 lg:shrink-0 lg:flex-nowrap">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 font-mono text-sm font-bold text-emerald-800 sm:h-9 sm:w-9 sm:text-base dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/40">
            4
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 shrink-0 text-cyan-600 sm:h-5 sm:w-5 dark:text-cyan-400" />
              <h2 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                Double SHA-256 Proof-of-Work
              </h2>
            </div>
            <p className="truncate text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Block #{activeHeight} · Nonce{' '}
              <span className="font-mono font-bold text-cyan-700 lg:inline-block lg:min-w-[82px] dark:text-cyan-300">
                {activeNonce.toLocaleString()}
              </span>{' '}
              · Extra #{activeExtraNonce} ·{' '}
              <span className="font-mono lg:inline-block lg:min-w-[78px]">
                {activeAttempts.toLocaleString()} tries
              </span>
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center gap-2 lg:w-auto">
          {runUntilFound ? (
            <button
              type="button"
              onClick={stopRunUntilFound}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 lg:w-44 lg:flex-none lg:px-0 dark:text-obsidian-950"
            >
              <Square className="h-4 w-4 shrink-0 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startRunUntilFound}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-500 lg:w-44 lg:flex-none lg:px-0 dark:bg-emerald-500 dark:text-obsidian-950 dark:hover:bg-emerald-400"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" />
              <span>Run Until Found</span>
            </button>
          )}

          <button
            type="button"
            disabled={runUntilFound}
            onClick={() => {
              if (isRunning) stopRunUntilFound();
              hashPlusOneNonce();
            }}
            className="inline-flex h-10 w-28 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white font-mono text-xs font-semibold text-slate-800 transition hover:border-cyan-500 hover:text-cyan-700 disabled:opacity-40 sm:text-sm dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-200 dark:hover:text-cyan-300"
          >
            <Zap className="h-4 w-4 shrink-0 text-amber-500" />
            <span>+1 Nonce</span>
          </button>

          <button
            type="button"
            disabled={runUntilFound}
            onClick={triggerExtraNonceRolloverTest}
            title="Set Nonce to 0xFFFFFFFC (4 hashes before 32-bit overflow)"
            className="hidden h-10 w-24 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-600 transition hover:border-amber-400 hover:text-amber-700 disabled:opacity-40 lg:inline-flex dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-300 dark:hover:text-amber-300"
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0" />
            <span>Rollover</span>
          </button>
        </div>
      </div>

      {/* Status & Hash Stream Slot */}
      <div
        className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 transition-colors sm:px-4 lg:h-[68px] lg:shrink-0 lg:py-0 ${
          isValidWinner
            ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-200'
            : isActivelyHashing
            ? 'border-cyan-300 bg-cyan-50/50 text-cyan-900 dark:border-cyan-500/35 dark:bg-cyan-500/10 dark:text-cyan-200'
            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-obsidian-950/80 dark:text-slate-300'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {isValidWinner ? (
            <Sparkles className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" />
          ) : (
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                isActivelyHashing ? 'animate-pulse bg-cyan-500' : 'bg-slate-400'
              }`}
            />
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-bold sm:text-base">
              {isValidWinner
                ? `Valid Block #${activeHeight} Found at Nonce ${activeNonce.toLocaleString()}!`
                : isActivelyHashing
                ? `Searching for Hash ≤ Target (${mode === 'slow-mo' ? 'Slow-Mo' : 'Worker'})…`
                : `Ready · Press +1 Nonce or Run Until Found`}
            </div>
            <div className="truncate font-mono text-xs opacity-80">
              {isValidWinner
                ? `${activeAttempts.toLocaleString()} real SHA256d hashes`
                : `Rate: ${formatHashRate(isActivelyHashing ? currentNetworkHashRate : 0)} · 0-bits: ${targetAnalysis.leadingZeroBits} / ${activeDifficultyBits.toFixed(1)}`}
            </div>
          </div>
        </div>

        <div className="hidden w-64 shrink-0 md:block">
          <HashStreamCanvas
            active={isActivelyHashing}
            hashRate={currentNetworkHashRate}
            isDark={isDark}
          />
        </div>
      </div>

      {/* 3-Step Equal-Width Pipeline: Header -> SHA-256 Round 1 -> SHA-256 Round 2 */}
      <div className="grid grid-cols-1 items-stretch gap-2.5 lg:h-[94px] lg:shrink-0 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-3">
        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-obsidian-950/90">
          <div className="flex items-center justify-between gap-2 font-mono text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            <span className="truncate">80-Byte Header</span>
            <span className="shrink-0 text-cyan-700 dark:text-cyan-400">
              #{activeNonce.toLocaleString()}
            </span>
          </div>
          <div className="mt-1 truncate font-mono text-sm font-semibold text-slate-800 lg:mt-0 dark:text-slate-200 sm:text-base">
            Ver‖Prev‖Merkle‖Time‖Bits‖
            <span className="font-bold text-cyan-700 dark:text-cyan-300">Nonce</span>
          </div>
        </div>

        <div className="hidden items-center justify-center lg:flex">
          <ArrowRight
            className={`h-5 w-5 shrink-0 ${
              isActivelyHashing || isRound1Step
                ? 'animate-pulse text-cyan-600 dark:text-cyan-400'
                : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        </div>

        <div
          className={`flex min-w-0 flex-col justify-between rounded-xl border px-4 py-3 transition ${
            isRound1Step
              ? 'border-cyan-500 bg-cyan-50 dark:border-cyan-400 dark:bg-cyan-500/15'
              : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-obsidian-950/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-mono text-xs font-bold uppercase tracking-wide">
            <span className="truncate text-cyan-700 dark:text-cyan-300">SHA-256 Round 1</span>
            <span className="shrink-0 text-slate-400">32B</span>
          </div>
          <div
            className="mt-1 truncate font-mono text-sm font-semibold text-cyan-900 lg:mt-0 dark:text-cyan-200 sm:text-base"
            title={activeRound1Hex}
          >
            {shortHash(activeRound1Hex, 12, 10)}
          </div>
        </div>

        <div className="hidden items-center justify-center lg:flex">
          <ArrowRight
            className={`h-5 w-5 shrink-0 ${
              isActivelyHashing || isRound2Step
                ? 'animate-pulse text-violet-600 dark:text-violet-400'
                : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        </div>

        <div
          className={`flex min-w-0 flex-col justify-between rounded-xl border px-4 py-3 transition ${
            isRound2Step
              ? 'border-violet-500 bg-violet-50 dark:border-violet-400 dark:bg-violet-500/15'
              : isValidWinner
              ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-500/60 dark:bg-emerald-500/10'
              : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-obsidian-950/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-mono text-xs font-bold uppercase tracking-wide">
            <span className="truncate text-violet-700 dark:text-violet-300">SHA-256 Round 2</span>
            <span className="shrink-0 text-slate-400">BE Hash</span>
          </div>
          <div
            className={`mt-1 truncate font-mono text-sm font-semibold lg:mt-0 sm:text-base ${
              isValidWinner
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-violet-900 dark:text-violet-200'
            }`}
            title={activeHashHex}
          >
            {shortHash(activeHashHex, 12, 10)}
          </div>
        </div>
      </div>

      {/* Target Threshold vs Output Hash Comparison */}
      <div
        className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors sm:p-4 lg:h-[156px] lg:shrink-0 ${
          isValidWinner
            ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-500/60 dark:bg-emerald-500/[0.08]'
            : isTargetStep
            ? 'border-rose-300 bg-rose-50/60 dark:border-rose-500/60 dark:bg-rose-500/[0.06]'
            : 'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-obsidian-950/90'
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm lg:mb-0">
          <span className="shrink-0 font-mono font-bold text-slate-800 dark:text-slate-200">
            Target Check: <span className="text-cyan-700 dark:text-cyan-300">Hash</span> ≤{' '}
            <span className="text-amber-700 dark:text-amber-300">Target</span>?
          </span>
          <div className="flex shrink-0 items-center gap-2 font-mono text-xs sm:text-sm">
            {targetAnalysis.isValid ? (
              <span className="inline-flex items-center justify-end gap-1.5 font-bold text-emerald-700 lg:w-[260px] dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>PASS — VALID BLOCK!</span>
              </span>
            ) : (
              <span className="inline-flex items-center justify-end gap-1.5 font-bold text-rose-700 lg:w-[260px] dark:text-rose-400">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>
                  FAIL digit #{targetAnalysis.decidingIndex + 1} (
                  {activeHashHex[targetAnalysis.decidingIndex]} &gt;{' '}
                  {activeTargetHex[targetAnalysis.decidingIndex]})
                </span>
              </span>
            )}
            <CopyButton value={activeHashHex} label="Copy" size="sm" />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-xs sm:px-4 sm:py-3 sm:text-base lg:text-[17px] dark:border-slate-800 dark:bg-obsidian-950">
          <div className="flex items-center gap-2.5 whitespace-nowrap sm:gap-3">
            <span className="w-14 shrink-0 text-[11px] font-bold uppercase tracking-wider text-amber-700 sm:w-20 sm:text-xs dark:text-amber-400">
              TARGET
            </span>
            <div className="inline-flex">
              {activeTargetHex.split('').map((ch, idx) => (
                <span
                  key={idx}
                  className={`inline-block w-[1.15ch] text-center ${
                    idx === targetAnalysis.decidingIndex
                      ? 'rounded bg-amber-100 font-bold text-amber-900 dark:bg-amber-500/25 dark:text-amber-200'
                      : ch === '0' && idx < Math.ceil(activeDifficultyBits / 4)
                      ? 'font-bold text-amber-700 dark:text-amber-300'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {ch}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2.5 whitespace-nowrap sm:gap-3">
            <span className="w-14 shrink-0 text-[11px] font-bold uppercase tracking-wider text-cyan-700 sm:w-20 sm:text-xs dark:text-cyan-400">
              HASH
            </span>
            <div className="inline-flex">
              {targetAnalysis.nibbles.map((n, idx) => {
                let cls = 'text-slate-400 dark:text-slate-500';
                if (n.status === 'valid-zero') {
                  cls =
                    'rounded bg-emerald-100 font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';
                } else if (n.status === 'valid-pass') {
                  cls =
                    'rounded bg-emerald-200 font-bold text-emerald-950 ring-1 ring-emerald-500 dark:bg-emerald-400/30 dark:text-emerald-200 dark:ring-emerald-400';
                } else if (n.status === 'valid-equal') {
                  cls = 'font-semibold text-emerald-700 dark:text-emerald-400/80';
                } else if (n.status === 'failing') {
                  cls =
                    'rounded bg-rose-100 font-bold text-rose-800 ring-1 ring-rose-500 dark:bg-rose-500/35 dark:text-rose-200 dark:ring-rose-500';
                } else if (n.status === 'trailing-valid') {
                  cls = 'text-emerald-700/80 dark:text-emerald-300/75';
                }
                return (
                  <span
                    key={idx}
                    className={`inline-block w-[1.15ch] text-center ${cls}`}
                  >
                    {n.char}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 256-Bit Avalanche Effect Strip (32-col on mobile, 64-col on sm+) */}
      <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4 lg:h-[138px] lg:shrink-0 lg:gap-0 dark:border-slate-800 dark:bg-obsidian-950/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Binary className="h-4 w-4 shrink-0 text-cyan-600 sm:h-5 sm:w-5 dark:text-cyan-400" />
            <span className="font-mono text-xs font-bold uppercase tracking-wide text-slate-800 sm:text-sm dark:text-slate-200">
              Avalanche 256-Bit Diff
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 font-mono text-xs sm:gap-3 sm:text-sm">
            <span className="text-slate-600 lg:w-36 lg:text-right dark:text-slate-400">
              <strong className="text-cyan-700 dark:text-cyan-300">
                {bitDiff.flippedCount} / 256
              </strong>{' '}
              bits
            </span>
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-center font-bold lg:w-36 lg:px-0 ${
                bitDiff.flippedCount === 0
                  ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  : 'bg-cyan-100 text-cyan-900 dark:bg-cyan-500/20 dark:text-cyan-200 dark:ring-1 dark:ring-cyan-500/40'
              }`}
            >
              {bitDiff.flipPercentage.toFixed(1)}% flipped
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[repeat(32,minmax(0,1fr))] gap-[2px] sm:grid-cols-[repeat(64,minmax(0,1fr))]">
          {Array.from(bitDiff.flippedMask).map((flipped, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-[2px] sm:h-2.5 ${
                flipped === 1
                  ? idx < Math.ceil(activeDifficultyBits)
                    ? 'bg-amber-500 dark:bg-amber-400'
                    : 'bg-cyan-500 dark:bg-cyan-400'
                  : 'bg-slate-200 dark:bg-slate-800/90'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 sm:text-xs">
          <span>Bit 0 (MSB)</span>
          <span className="flex items-center gap-3 sm:gap-4">
            <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" /> Flipped
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" /> Same
            </span>
          </span>
          <span>Bit 255 (LSB)</span>
        </div>
      </div>
    </div>
  );
};
