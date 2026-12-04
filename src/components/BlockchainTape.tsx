import React, { useEffect, useRef } from 'react';
import { ArrowRight, Blocks, Link2, ShieldCheck } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';
import { formatCompactNumber, shortHash } from '../utils/format';

export const BlockchainTape: React.FC = () => {
  const chainBlocks = useSimulationStore((s) => s.blocks);
  const selectedBlockId = useSimulationStore((s) => s.selectedBlockId);
  const setSelectedBlockId = useSimulationStore((s) => s.setSelectedBlockId);

  const scrollRef = useRef<HTMLDivElement>(null);
  const maxHeight = chainBlocks[chainBlocks.length - 1]?.height ?? 0;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        left: scrollRef.current.scrollWidth,
        behavior: 'smooth',
      });
    }
  }, [chainBlocks.length]);

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors sm:p-6 lg:h-full dark:border-slate-800 dark:bg-obsidian-900/90">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 lg:mb-5 lg:h-14 lg:shrink-0 lg:flex-nowrap">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 font-mono text-sm font-bold text-emerald-800 sm:h-9 sm:w-9 sm:text-base dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/40">
            6
          </span>
          <div>
            <div className="flex items-center gap-2">
              <Blocks className="h-4 w-4 shrink-0 text-emerald-600 sm:h-5 sm:w-5 dark:text-emerald-400" />
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                Cryptographic Blockchain
              </h2>
            </div>
            <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Each block links via <code className="font-mono font-semibold">prevBlockHash</code> — tap any block to inspect
            </p>
          </div>
        </div>

        <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-full border border-emerald-300 bg-emerald-50 px-3 font-mono text-xs font-bold text-emerald-800 sm:h-9 sm:text-sm lg:w-40 lg:px-0 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
          {chainBlocks.length} Block{chainBlocks.length === 1 ? '' : 's'} Linked
        </span>
      </div>

      {/* Horizontal Touch-Scrollable Tape */}
      <div
        ref={scrollRef}
        className="flex min-h-[290px] items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-5 sm:px-6 lg:min-h-0 lg:flex-1 dark:border-slate-800 dark:bg-obsidian-950/75"
      >
        {chainBlocks.map((block, idx) => {
          const isSelected = selectedBlockId === block.id;
          const isTip = idx === chainBlocks.length - 1 && block.height > 0;
          const isGenesis = block.height === 0;

          return (
            <React.Fragment key={block.id}>
              {idx > 0 && (
                <div className="flex w-12 shrink-0 flex-col items-center justify-center text-emerald-600 sm:w-14 dark:text-emerald-400">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-tight">
                    prevHash
                  </span>
                  <div className="my-1.5 flex items-center">
                    <svg width="38" height="16" viewBox="0 0 42 16">
                      <line
                        x1="40"
                        y1="8"
                        x2="8"
                        y2="8"
                        stroke="#10b981"
                        strokeWidth="2.4"
                        strokeDasharray="5 3"
                        className="animate-flow-dash"
                      />
                      <polygon points="10,3 1,8 10,13" fill="#10b981" />
                    </svg>
                  </div>
                  <Link2 className="h-3.5 w-3.5 opacity-75" />
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedBlockId(block.id)}
                className={`group flex h-[220px] w-56 shrink-0 flex-col justify-between rounded-xl border p-4 text-left transition sm:h-[230px] sm:w-64 ${
                  isTip
                    ? 'border-cyan-500 bg-cyan-50/60 shadow-sm dark:border-cyan-400/80 dark:bg-cyan-950/25'
                    : isGenesis
                    ? 'border-emerald-400 bg-emerald-50/60 dark:border-emerald-500/60 dark:bg-emerald-950/20'
                    : 'border-emerald-300 bg-white hover:border-emerald-500 dark:border-emerald-500/45 dark:bg-obsidian-950/90 dark:hover:border-emerald-400'
                } ${
                  isSelected
                    ? 'ring-2 ring-cyan-500 ring-offset-2 ring-offset-white dark:ring-offset-obsidian-950'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                    Block #{block.height}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tracking-wide sm:text-[11px] ${
                      isTip
                        ? 'bg-cyan-100 text-cyan-900 dark:bg-cyan-500/25 dark:text-cyan-200'
                        : isGenesis
                        ? 'bg-emerald-200/80 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-200'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    }`}
                  >
                    {isGenesis ? 'GENESIS' : isTip ? 'LATEST' : 'CONFIRMED'}
                  </span>
                </div>

                <div className="space-y-2 font-mono text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Hash:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      {shortHash(block.hash, 7, 4)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Prev:</span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {shortHash(block.header.prevBlockHash, 7, 4)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{block.transactions.length} TXs</span>
                    <span>{formatCompactNumber(block.attempts)} H</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 font-mono text-xs text-slate-500 dark:border-slate-800">
                  <span className="truncate">N: {block.header.nonce.toLocaleString()}</span>
                  <span className="shrink-0 font-bold text-cyan-700 dark:text-cyan-400">
                    Inspect →
                  </span>
                </div>
              </button>
            </React.Fragment>
          );
        })}

        <div className="flex items-center">
          <div className="flex w-9 shrink-0 items-center justify-center text-cyan-600/60 sm:w-10 dark:text-cyan-500/60">
            <ArrowRight className="h-5 w-5 animate-pulse" />
          </div>
          <div className="flex h-[220px] w-48 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-cyan-400/60 bg-cyan-50/40 p-4 text-center sm:h-[230px] sm:w-56 dark:border-cyan-500/40 dark:bg-cyan-500/[0.04]">
            <ShieldCheck className="mb-2 h-7 w-7 text-cyan-600 dark:text-cyan-400" />
            <span className="font-mono text-sm font-bold text-cyan-800 sm:text-base dark:text-cyan-300">
              Next: Block #{maxHeight + 1}
            </span>
            <span className="mt-1 font-mono text-xs text-slate-500">
              Pending valid nonce
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
