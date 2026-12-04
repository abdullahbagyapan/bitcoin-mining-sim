import React from 'react';
import { ArrowRight, Coins, Database, Flame, Layers, Sparkles } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';
import { shortHash } from '../utils/format';
import { CopyButton } from './CopyButton';

export const MempoolStage: React.FC = () => {
  const mempool = useSimulationStore((s) => s.mempool);
  const mempoolCongestion = useSimulationStore((s) => s.mempoolCongestion);
  const maxBlockTxCount = useSimulationStore((s) => s.maxBlockTxCount);
  const tpl = useSimulationStore((s) => s.template);
  const setSelectedMerkleLeafIndex = useSimulationStore((s) => s.setSelectedMerkleLeafIndex);

  const coinbaseTx = tpl.transactions[0];
  const selectedTxs = tpl.transactions.slice(1);
  const selectedUids = new Set(selectedTxs.map((t) => t.uid));

  const waitingTxs = mempool.filter((tx) => !selectedUids.has(tx.uid));
  const maxVBytes = 2400;
  const fillPct = Math.min(100, Math.round((tpl.totalVBytes / maxVBytes) * 100));

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors sm:p-6 lg:h-full dark:border-slate-800 dark:bg-obsidian-900/90">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 lg:h-14 lg:shrink-0 lg:flex-nowrap">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 font-mono text-sm font-bold text-amber-800 sm:h-9 sm:w-9 sm:text-base dark:bg-amber-500/20 dark:text-amber-300 dark:ring-1 dark:ring-amber-500/40">
            1
          </span>
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 shrink-0 text-amber-600 sm:h-5 sm:w-5 dark:text-amber-400" />
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                Mempool &amp; TX Selection
              </h2>
            </div>
            <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Candidate Block #{tpl.height} · Picking highest fee-rate (sat/vB) transactions
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-xs sm:text-sm">
          <span
            className={`inline-flex h-8 items-center justify-center rounded-full border px-3 font-semibold uppercase lg:w-32 ${
              mempoolCongestion === 'high'
                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                : mempoolCongestion === 'medium'
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
            }`}
          >
            {mempoolCongestion} fees
          </span>
          <span className="font-semibold text-slate-600 lg:w-24 lg:text-right dark:text-slate-400">
            {mempool.length} pending
          </span>
        </div>
      </div>

      {/* Block Capacity Bar */}
      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 sm:px-4 lg:h-[68px] lg:shrink-0 dark:border-slate-800 dark:bg-obsidian-950/75">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1 font-mono text-xs sm:text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Selected {selectedTxs.length}/{maxBlockTxCount} user TXs + Coinbase
          </span>
          <span className="font-bold text-cyan-700 dark:text-cyan-300">
            {tpl.totalVBytes.toLocaleString()} / {maxVBytes.toLocaleString()} vB ({fillPct}%)
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-cyan-500 to-emerald-500 transition-[width] duration-300"
            style={{ width: `${fillPct}%` }}
          />
        </div>
      </div>

      {/* Coinbase Slot */}
      <div
        onClick={() => setSelectedMerkleLeafIndex(0)}
        className="mb-4 flex cursor-pointer flex-col justify-center rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 transition hover:border-amber-400 sm:px-4 lg:h-[92px] lg:shrink-0 dark:border-amber-500/45 dark:bg-gradient-to-r dark:from-amber-500/12 dark:via-obsidian-950/90 dark:to-obsidian-950/90"
      >
        {coinbaseTx && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-600 sm:h-5 sm:w-5 dark:text-amber-400" />
                <span className="font-mono text-sm font-bold text-amber-900 dark:text-amber-300 sm:text-base">
                  COINBASE TX (Leaf #0)
                </span>
                <span className="rounded-md bg-amber-200/80 px-2 py-0.5 font-mono text-xs font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                  ExtraNonce #{tpl.header.extraNonce}
                </span>
              </div>
              <span className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-300 sm:text-xl">
                +{coinbaseTx.amountBtc.toFixed(6)} BTC
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-slate-700 dark:text-slate-300 sm:text-sm">
              <span className="flex items-center gap-1.5">
                <Coins className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Subsidy <strong>{tpl.subsidyBtc}</strong> + Fees{' '}
                  <strong className="text-cyan-700 dark:text-cyan-300">
                    {tpl.totalFeesBtc.toFixed(6)}
                  </strong>
                </span>
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-semibold text-amber-800 dark:text-amber-200">
                  {shortHash(coinbaseTx.txid, 6, 4)}
                </span>
                <CopyButton value={coinbaseTx.txid} size="sm" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Selected vs Waiting Columns */}
      <div className="grid grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:gap-5">
        <div className="flex flex-col lg:min-h-0">
          <div className="mb-2 flex shrink-0 items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 sm:text-sm">
            <span className="flex items-center gap-1.5">
              <Layers className="h-4 w-4" /> Selected for Block
            </span>
            <span className="font-mono text-slate-500">{selectedTxs.length} TXs</span>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1 lg:min-h-0 lg:max-h-none lg:flex-1">
            {selectedTxs.map((tx, idx) => (
              <div
                key={tx.uid}
                onClick={() => setSelectedMerkleLeafIndex(idx + 1)}
                className="flex min-h-[64px] cursor-pointer flex-col justify-center rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 transition hover:border-cyan-400 sm:px-3.5 lg:h-[68px] dark:border-emerald-500/30 dark:bg-emerald-500/[0.06] dark:hover:border-cyan-400/60"
              >
                <div className="flex items-center justify-between gap-2 text-sm sm:text-base">
                  <div className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      #{idx + 1}
                    </span>
                    <span className="truncate">{tx.senderLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{tx.receiverLabel}</span>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-slate-900 sm:text-sm dark:text-slate-100">
                    {tx.amountBtc.toFixed(4)} BTC
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">{shortHash(tx.txid, 6, 4)}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span>{tx.vBytes} vB</span>
                    <span className="inline-flex w-[84px] items-center justify-center gap-1 rounded-md bg-emerald-100 py-0.5 font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Flame className="h-3 w-3 shrink-0" />
                      {tx.feeRateSatPerVb} s/vB
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col lg:min-h-0">
          <div className="mb-2 flex shrink-0 items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-sm">
            <span>Waiting in Mempool</span>
            <span className="font-mono">{waitingTxs.length} TXs</span>
          </div>

          <div className="max-h-60 space-y-2 overflow-y-auto pr-1 lg:min-h-0 lg:max-h-none lg:flex-1">
            {waitingTxs.slice(0, 7).map((tx) => (
              <div
                key={tx.uid}
                className="flex min-h-[64px] flex-col justify-center rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 sm:px-3.5 lg:h-[68px] dark:border-slate-800/80 dark:bg-obsidian-950/60"
              >
                <div className="flex items-center justify-between gap-2 text-sm sm:text-base">
                  <div className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <span className="truncate">{tx.senderLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                    <span className="truncate">{tx.receiverLabel}</span>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-slate-700 sm:text-sm dark:text-slate-300">
                    {tx.amountBtc.toFixed(4)} BTC
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-xs text-slate-500">
                  <span className="truncate">{shortHash(tx.txid, 6, 4)}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span>{tx.vBytes} vB</span>
                    <span className="w-[70px] text-right font-semibold text-amber-700 dark:text-amber-300/80">
                      {tx.feeRateSatPerVb} s/vB
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
