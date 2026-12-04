import React, { useMemo } from 'react';
import { Code2, RefreshCw } from 'lucide-react';
import {
  formatCompactBits,
  getSerializedHeaderBreakdown,
} from '../crypto';
import { useSimulationStore } from '../store/simulationStore';
import { formatEpochTimestamp, shortHash } from '../utils/format';
import { CopyButton } from './CopyButton';

export const BlockHeaderStage: React.FC = () => {
  const tpl = useSimulationStore((s) => s.template);
  const extraNonceRolloverFlash = useSimulationStore((s) => s.extraNonceRolloverFlash);
  const triggerExtraNonceRolloverTest = useSimulationStore(
    (s) => s.triggerExtraNonceRolloverTest
  );

  const header = tpl.header;
  const rawBreakdown = useMemo(
    () => getSerializedHeaderBreakdown(header),
    [header]
  );

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors sm:p-6 lg:h-full dark:border-slate-800 dark:bg-obsidian-900/90">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 lg:h-14 lg:shrink-0 lg:flex-nowrap">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-100 font-mono text-sm font-bold text-cyan-800 sm:h-9 sm:w-9 sm:text-base dark:bg-cyan-500/20 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-500/40">
            3
          </span>
          <div>
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 shrink-0 text-cyan-600 sm:h-5 sm:w-5 dark:text-cyan-400" />
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                Block Header (80 Bytes)
              </h2>
            </div>
            <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Candidate Block #{tpl.height} · 6 fields serialized for Double SHA-256
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={triggerExtraNonceRolloverTest}
          title="Set Nonce to 0xFFFFFFFC (4 hashes before 32-bit overflow)"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 font-mono text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:h-10 sm:px-3.5 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Test Rollover</span>
        </button>
      </div>

      {/* 6-Field Header Grid */}
      <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:my-5 lg:grid-cols-3 lg:gap-4">
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4 lg:h-[132px] dark:border-slate-800 dark:bg-obsidian-950/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>1. Version (4B)</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">BIP9</span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold text-sky-700 sm:text-xl dark:text-sky-300">
            0x{header.version.toString(16).padStart(8, '0')}
          </div>
          <div className="mt-1 text-xs text-slate-500">Protocol rules &amp; signaling</div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4 lg:h-[132px] dark:border-slate-800 dark:bg-obsidian-950/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>2. Prev Hash (32B)</span>
            <CopyButton value={header.prevBlockHash} />
          </div>
          <div className="mt-1.5 truncate font-mono text-lg font-bold text-emerald-700 sm:text-xl dark:text-emerald-300">
            {shortHash(header.prevBlockHash, 8, 6)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Links to Block #{tpl.height - 1}</div>
        </div>

        <div
          className={`flex flex-col justify-between rounded-xl border p-3.5 transition sm:p-4 lg:h-[132px] ${
            extraNonceRolloverFlash
              ? 'border-amber-400 bg-amber-50 dark:bg-amber-500/15'
              : 'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-obsidian-950/80'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>3. Merkle Root (32B)</span>
            <CopyButton value={header.merkleRoot} />
          </div>
          <div className="mt-1.5 truncate font-mono text-lg font-bold text-violet-700 sm:text-xl dark:text-violet-300">
            {shortHash(header.merkleRoot, 8, 6)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Commits to all {tpl.transactions.length} transactions
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4 lg:h-[132px] dark:border-slate-800 dark:bg-obsidian-950/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>4. Timestamp (4B)</span>
            <span className="font-mono">Unix Epoch</span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold text-slate-900 sm:text-xl dark:text-slate-100">
            {header.timestamp}
          </div>
          <div className="mt-1 truncate font-mono text-xs text-slate-500">
            {formatEpochTimestamp(header.timestamp)}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4 lg:h-[132px] dark:border-slate-800 dark:bg-obsidian-950/80">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>5. Target / nBits</span>
            <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
              {header.difficultyBits.toFixed(1)}b
            </span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold text-amber-700 sm:text-xl dark:text-amber-300">
            {formatCompactBits(header.bits)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            ≈ {(header.difficultyBits / 4).toFixed(2)} leading hex zeros
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-cyan-300 bg-cyan-50/70 p-3.5 sm:p-4 lg:h-[132px] dark:border-cyan-500/40 dark:bg-cyan-500/[0.08]">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300">
            <span>6. Nonce (uint32)</span>
            <span className="rounded bg-white px-2 py-0.5 font-mono text-xs text-slate-700 shadow-sm dark:bg-slate-800 dark:text-amber-200">
              Extra #{header.extraNonce}
            </span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold text-cyan-900 sm:text-xl dark:text-cyan-200">
            {header.nonce.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-xs text-cyan-700/80 dark:text-slate-400">
            0x{(header.nonce >>> 0).toString(16).padStart(8, '0')} · Iterated each hash
          </div>
        </div>
      </div>

      {/* Serialized 80-Byte Hex Box */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4 lg:h-[142px] lg:shrink-0 dark:border-slate-800 dark:bg-obsidian-950">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Serialized 80-Byte Header (160 Hex Chars)
          </span>
          <CopyButton value={rawBreakdown.fullHex} label="Copy 80B" size="sm" />
        </div>
        <div className="break-all font-mono text-xs leading-relaxed sm:text-base">
          <span className="font-semibold text-sky-700 dark:text-sky-300">
            {rawBreakdown.versionHex}
          </span>
          <span className="text-emerald-700 dark:text-emerald-300">
            {rawBreakdown.prevBlockHashHex}
          </span>
          <span className="text-violet-700 dark:text-violet-300">
            {rawBreakdown.merkleRootHex}
          </span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {rawBreakdown.timestampHex}
          </span>
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            {rawBreakdown.bitsHex}
          </span>
          <span className="rounded bg-cyan-200/80 px-1 font-bold text-cyan-950 dark:bg-cyan-500/25 dark:text-cyan-200">
            {rawBreakdown.nonceHex}
          </span>
        </div>
      </div>
    </div>
  );
};
