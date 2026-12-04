import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import {
  formatCompactBits,
  getSerializedHeaderBreakdown,
} from '../crypto';
import { useSimulationStore } from '../store/simulationStore';
import {
  formatCompactNumber,
  formatEpochTimestamp,
  shortHash,
} from '../utils/format';
import { CopyButton } from './CopyButton';

export const BlockInspectorModal: React.FC = () => {
  const selectedBlockId = useSimulationStore((s) => s.selectedBlockId);
  const setSelectedBlockId = useSimulationStore((s) => s.setSelectedBlockId);
  const blocks = useSimulationStore((s) => s.blocks);

  const block = blocks.find((b) => b.id === selectedBlockId);
  if (!block) return null;

  const raw = getSerializedHeaderBreakdown(block.header);

  const rawBlockJson = JSON.stringify(
    {
      height: block.height,
      hash: block.hash,
      round1Sha256: block.round1Hash,
      attempts: block.attempts,
      header: {
        version: `0x${block.header.version.toString(16)}`,
        prevBlockHash: block.header.prevBlockHash,
        merkleRoot: block.header.merkleRoot,
        timestamp: block.header.timestamp,
        bits: formatCompactBits(block.header.bits),
        targetHex: block.header.targetHex,
        nonce: block.header.nonce,
        extraNonce: block.header.extraNonce,
      },
      rawHeader80BytesHex: raw.fullHex,
      transactions: block.transactions.map((t) => ({
        txid: t.txid,
        isCoinbase: t.isCoinbase,
        sender: t.senderLabel,
        receiver: t.receiverLabel,
        amountBtc: t.amountBtc,
        feeSats: t.feeSats,
        vBytes: t.vBytes,
      })),
    },
    null,
    2
  );

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/50 backdrop-blur-sm"
        onClick={() => setSelectedBlockId(null)}
      >
        <motion.div
          initial={{ x: 460, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 460, opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700/90 dark:bg-obsidian-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  Block #{block.height} Details
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  {formatCompactNumber(block.attempts)} hashes · Verified in{' '}
                  {block.verifyTimeMs.toFixed(2)} ms
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CopyButton value={rawBlockJson} label="Raw JSON" size="sm" />
              <button
                type="button"
                onClick={() => setSelectedBlockId(null)}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 font-mono text-sm font-bold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <span>CRYPTOGRAPHICALLY VERIFIED PROOF-OF-WORK BLOCK</span>
            </div>

            {/* Header Card */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-obsidian-950/80">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Block Header (6 Fields)
                </h4>
                <CopyButton value={block.hash} label="Block Hash" size="sm" />
              </div>

              <div className="space-y-2 font-mono text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-obsidian-900">
                  <span className="text-slate-500">Block Hash:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {shortHash(block.hash, 16, 10)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-obsidian-900">
                  <span className="text-slate-500">Prev Hash:</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {shortHash(block.header.prevBlockHash, 16, 10)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-obsidian-900">
                  <span className="text-slate-500">Merkle Root:</span>
                  <span className="text-violet-700 dark:text-violet-300">
                    {shortHash(block.header.merkleRoot, 16, 10)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-obsidian-900">
                    <div className="text-[10px] text-slate-500">VERSION</div>
                    <div className="font-bold text-sky-700 dark:text-sky-300">
                      0x{block.header.version.toString(16)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-obsidian-900">
                    <div className="text-[10px] text-slate-500">NONCE</div>
                    <div className="font-bold text-cyan-700 dark:text-cyan-300">
                      {block.header.nonce.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-obsidian-900">
                    <div className="text-[10px] text-slate-500">DIFFICULTY</div>
                    <div className="font-bold text-amber-700 dark:text-amber-300">
                      {block.header.difficultyBits.toFixed(1)}b
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-obsidian-900">
                    <div className="text-[10px] text-slate-500">REWARD</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-300">
                      {block.totalRewardBtc.toFixed(4)} BTC
                    </div>
                  </div>
                </div>
                <div className="px-1 text-xs text-slate-500">
                  Timestamp: {block.header.timestamp} ({formatEpochTimestamp(block.header.timestamp)})
                </div>
              </div>
            </div>

            {/* Transactions */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-obsidian-950/80">
              <h4 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Included Transactions ({block.transactions.length})
              </h4>

              <div className="space-y-2.5">
                {block.transactions.map((tx, idx) => (
                  <div
                    key={`${tx.uid}-${idx}`}
                    className={`rounded-xl border p-3.5 ${
                      tx.isCoinbase
                        ? 'border-amber-200 bg-amber-50/70 dark:border-amber-500/35 dark:bg-amber-500/[0.06]'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-obsidian-900/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-sm">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          #{idx} {tx.isCoinbase ? 'COINBASE' : 'TX'}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {tx.senderLabel} →{' '}
                          <span className="text-cyan-700 dark:text-cyan-300">
                            {tx.receiverLabel}
                          </span>
                        </span>
                      </div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {tx.amountBtc.toFixed(4)} BTC
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-xs text-slate-500">
                      <span>TXID: {shortHash(tx.txid, 14, 10)}</span>
                      <span>
                        {tx.vBytes} vB · {tx.feeRateSatPerVb} sat/vB
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
