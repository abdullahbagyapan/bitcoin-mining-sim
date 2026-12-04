import React from 'react';
import { ArrowLeft, ArrowRight, Play, Square, Zap } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';

export const StageFooterBar: React.FC = () => {
  const activeTab = useSimulationStore((s) => s.activeTab);
  const pipelineStage = useSimulationStore((s) => s.pipelineStage);
  const mode = useSimulationStore((s) => s.mode);
  const runUntilFound = useSimulationStore((s) => s.runUntilFound);
  const foundWin = useSimulationStore((s) => s.foundBlockWinningSnapshot);
  const stepNextOperation = useSimulationStore((s) => s.stepNextOperation);
  const stepPrevStage = useSimulationStore((s) => s.stepPrevStage);
  const hashPlusOneNonce = useSimulationStore((s) => s.hashPlusOneNonce);
  const startRunUntilFound = useSimulationStore((s) => s.startRunUntilFound);
  const stopRunUntilFound = useSimulationStore((s) => s.stopRunUntilFound);
  const setMode = useSimulationStore((s) => s.setMode);

  if (activeTab === 'analytics') return null;

  const captionByStage: Record<string, { badge: string; text: string; nextLabel: string }> = {
    mempool: {
      badge: 'Step 1 of 6 · Mempool',
      text: 'The miner selects the highest fee-rate (sat/vB) transactions and prepends the Coinbase block reward.',
      nextLabel: 'Build Merkle Tree',
    },
    merkle: {
      badge: 'Step 2 of 6 · Merkle Tree',
      text: 'Transaction IDs hash upward in pairs via SHA256d(left ‖ right) until one 64-hex Merkle Root locks.',
      nextLabel: 'Assemble Header',
    },
    header: {
      badge: 'Step 3 of 6 · Block Header',
      text: 'All 6 header fields serialize into an exact 80-byte wire header ready for Double SHA-256.',
      nextLabel: 'Start Proof-of-Work',
    },
    pow: foundWin
      ? {
          badge: `Step 4 of 6 · Valid Block #${foundWin.height} Found!`,
          text: `Nonce ${foundWin.nonce.toLocaleString()} produced a hash below Target in ${foundWin.attempts.toLocaleString()} tries.`,
          nextLabel: 'Broadcast to P2P',
        }
      : {
          badge:
            pipelineStage === 'pow-round1'
              ? 'Step 4 of 6 · SHA-256 Round 1'
              : pipelineStage === 'pow-round2'
              ? 'Step 4 of 6 · SHA-256 Round 2'
              : 'Step 4 of 6 · Target Check',
          text:
            pipelineStage === 'pow-round1'
              ? 'Round 1 hashes the 80-byte header into an intermediate 32-byte digest.'
              : pipelineStage === 'pow-round2'
              ? 'Round 2 hashes the Round 1 digest and reverses bytes to form the candidate Block Hash.'
              : 'Compare Hash ≤ Target. Click +1 Nonce for one hash, or Run Until Found to mine automatically.',
          nextLabel:
            pipelineStage === 'pow-round1'
              ? 'Run Round 2'
              : pipelineStage === 'pow-round2'
              ? 'Check Target'
              : 'Next Nonce',
        },
    p2p: {
      badge: 'Step 5 of 6 · P2P Verification',
      text: 'Global peer nodes receive the winning block and verify SHA256d + Merkle Root in milliseconds.',
      nextLabel: 'Append to Chain',
    },
    blockchain: {
      badge: 'Step 6 of 6 · Blockchain',
      text: 'Each block permanently embeds the previous block’s hash. Click any block to inspect its details.',
      nextLabel: 'Mine Next Block',
    },
  };

  const info = captionByStage[activeTab] ?? captionByStage.mempool;

  return (
    <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors lg:h-[88px] lg:flex-row lg:items-center lg:px-5 lg:py-0 dark:border-slate-800 dark:bg-obsidian-900/90">
      <div className="min-w-0 flex-1">
        <div className="truncate font-mono text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
          {info.badge}
        </div>
        <p className="mt-1 text-sm text-slate-700 lg:line-clamp-1 dark:text-slate-300 sm:text-base">
          {info.text}
        </p>
      </div>

      {/* Responsive Mobile Stack, Fixed Desktop Width Slots */}
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
        <button
          type="button"
          disabled={activeTab === 'mempool'}
          onClick={stepPrevStage}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900 disabled:hidden sm:h-11 lg:w-24 lg:flex-none lg:px-0 lg:disabled:invisible lg:disabled:inline-flex dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Back</span>
        </button>

        {activeTab === 'pow' && (
          <>
            <button
              type="button"
              disabled={runUntilFound}
              onClick={hashPlusOneNonce}
              className="hidden h-11 w-32 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 font-mono text-sm font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-40 lg:inline-flex dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <Zap className="h-4 w-4 shrink-0" />
              <span>+1 Nonce</span>
            </button>
            {runUntilFound ? (
              <button
                type="button"
                onClick={stopRunUntilFound}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 sm:h-11 lg:w-44 lg:flex-none lg:px-0 dark:text-obsidian-950"
              >
                <Square className="h-4 w-4 shrink-0 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startRunUntilFound}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-500 sm:h-11 lg:w-44 lg:flex-none lg:px-0 dark:bg-emerald-500 dark:text-obsidian-950 dark:hover:bg-emerald-400"
              >
                <Play className="h-4 w-4 shrink-0 fill-current" />
                <span>Run Until Found</span>
              </button>
            )}
          </>
        )}

        <button
          type="button"
          disabled={runUntilFound}
          onClick={() => {
            if (mode !== 'step') setMode('step');
            stepNextOperation();
          }}
          className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-40 sm:h-11 lg:w-48 lg:flex-none lg:px-0 ${
            foundWin
              ? 'bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:text-obsidian-950'
              : 'bg-cyan-600 hover:bg-cyan-500 dark:bg-cyan-500 dark:text-obsidian-950 dark:hover:bg-cyan-400'
          }`}
        >
          <span className="truncate">{info.nextLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </div>
  );
};
