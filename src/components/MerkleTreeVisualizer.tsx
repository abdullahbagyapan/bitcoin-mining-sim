import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, GitBranch, Lock, ShieldCheck } from 'lucide-react';
import { generateMerkleProof, verifyMerkleProof } from '../crypto';
import { useSimulationStore } from '../store/simulationStore';
import { shortHash } from '../utils/format';
import { CopyButton } from './CopyButton';

export const MerkleTreeVisualizer: React.FC = () => {
  const theme = useSimulationStore((s) => s.theme);
  const tpl = useSimulationStore((s) => s.template);
  const selectedMerkleLeafIndex = useSimulationStore((s) => s.selectedMerkleLeafIndex);
  const setSelectedMerkleLeafIndex = useSimulationStore((s) => s.setSelectedMerkleLeafIndex);
  const merkleAnimatedLevel = useSimulationStore((s) => s.merkleAnimatedLevel);
  const pipelineStage = useSimulationStore((s) => s.pipelineStage);
  const mode = useSimulationStore((s) => s.mode);

  const isDark = theme === 'dark';
  const tree = tpl.merkleTree;
  const txs = tpl.transactions;

  const safeLeafIdx =
    selectedMerkleLeafIndex !== null && selectedMerkleLeafIndex < tree.leafCount
      ? selectedMerkleLeafIndex
      : 0;

  const proof = useMemo(
    () => generateMerkleProof(tree, safeLeafIdx),
    [tree, safeLeafIdx]
  );

  const proofValid = useMemo(
    () => (proof ? verifyMerkleProof(proof) : false),
    [proof]
  );

  const pathSet = useMemo(() => new Set(proof?.pathNodeIds ?? []), [proof]);
  const siblingSet = useMemo(() => new Set(proof?.siblingNodeIds ?? []), [proof]);

  const totalLevels = tree.levels.length;
  const svgWidth = 840;
  const svgHeight = 320;
  const padTop = 36;
  const padBottom = 38;
  const rowHeight =
    totalLevels > 1 ? (svgHeight - padTop - padBottom) / (totalLevels - 1) : 0;

  const layout = useMemo(() => {
    const posMap = new Map<
      string,
      { x: number; y: number; level: number; index: number; hash: string; label?: string; isCoinbase?: boolean }
    >();

    const leafCount = Math.max(1, tree.levels[0]?.length ?? 1);
    const usableW = svgWidth - 130;

    tree.levels[0]?.forEach((node, i) => {
      const x =
        leafCount === 1 ? svgWidth / 2 : 65 + (i / (leafCount - 1)) * usableW;
      const y = padTop + (totalLevels - 1) * rowHeight;
      posMap.set(node.id, {
        x,
        y,
        level: 0,
        index: i,
        hash: node.hash,
        label: node.label,
        isCoinbase: node.isCoinbase,
      });
    });

    for (let lvl = 1; lvl < totalLevels; lvl++) {
      const row = tree.levels[lvl];
      const y = padTop + (totalLevels - 1 - lvl) * rowHeight;
      row.forEach((node, i) => {
        const leftPos = node.leftChildId ? posMap.get(node.leftChildId) : undefined;
        const rightBaseId = node.rightChildId?.replace('-dup', '');
        const rightPos =
          (node.rightChildId ? posMap.get(node.rightChildId) : undefined) ??
          (rightBaseId ? posMap.get(rightBaseId) : undefined);

        let x = svgWidth / 2;
        if (leftPos && rightPos && leftPos !== rightPos) {
          x = (leftPos.x + rightPos.x) / 2;
        } else if (leftPos) {
          x = leftPos.x;
        } else if (row.length > 1) {
          x = 65 + (i / (row.length - 1)) * usableW;
        }

        posMap.set(node.id, {
          x,
          y,
          level: lvl,
          index: i,
          hash: node.hash,
          label: node.label,
        });
      });
    }

    const edges: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      parentLevel: number;
      isPath: boolean;
      isSibling: boolean;
      isDup: boolean;
    }> = [];

    for (let lvl = 1; lvl < totalLevels; lvl++) {
      for (const node of tree.levels[lvl]) {
        const p = posMap.get(node.id);
        if (!p) continue;
        const children = [
          { id: node.leftChildId, isDup: false },
          {
            id: node.rightChildId?.replace('-dup', ''),
            isDup: Boolean(node.rightChildId?.endsWith('-dup')),
          },
        ];
        children.forEach((c, cIdx) => {
          if (!c.id) return;
          const cp = posMap.get(c.id);
          if (!cp) return;
          const isPath = pathSet.has(node.id) && pathSet.has(c.id);
          const isSibling = pathSet.has(node.id) && siblingSet.has(c.id);
          edges.push({
            id: `${node.id}-${c.id}-${cIdx}`,
            x1: cp.x,
            y1: cp.y - 20,
            x2: p.x,
            y2: p.y + 22,
            parentLevel: lvl,
            isPath,
            isSibling,
            isDup: c.isDup,
          });
        });
      }
    }

    return { posMap, edges };
  }, [tree, totalLevels, rowHeight, pathSet, siblingSet]);

  const maxVisibleLevel =
    (mode === 'step' || mode === 'slow-mo') && pipelineStage === 'merkle'
      ? merkleAnimatedLevel
      : 99;
  const rootLocked = maxVisibleLevel >= totalLevels - 1;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors sm:p-6 lg:h-full dark:border-slate-800 dark:bg-obsidian-900/90">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 lg:h-14 lg:shrink-0 lg:flex-nowrap">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-100 font-mono text-sm font-bold text-violet-800 sm:h-9 sm:w-9 sm:text-base dark:bg-violet-500/20 dark:text-violet-300 dark:ring-1 dark:ring-violet-500/40">
            2
          </span>
          <div>
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 shrink-0 text-violet-600 sm:h-5 sm:w-5 dark:text-violet-400" />
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                Merkle Tree &amp; SPV Proof
              </h2>
            </div>
            <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Tap any leaf transaction below to trace its path to the Merkle Root
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-xs sm:text-sm">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 font-semibold text-emerald-800 sm:h-9 sm:px-3 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Lock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span>Root: {shortHash(tree.root, 6, 4)}</span>
          </span>
          <CopyButton value={tree.root} label="Copy" size="sm" />
        </div>
      </div>

      {/* Legend */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-semibold lg:h-6 lg:shrink-0 sm:text-sm">
        <span className="text-slate-500">
          Level {Math.min(maxVisibleLevel + 1, totalLevels)} / {totalLevels}
        </span>
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <span className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-500" /> Path
          </span>
          <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Sibling
          </span>
          <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Root
          </span>
        </div>
      </div>

      {/* Responsive SVG Merkle Tree (Scrollable horizontally on tiny phones so nodes stay readable) */}
      <div className="h-[260px] w-full shrink-0 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 sm:h-[310px] sm:p-3 lg:h-[340px] dark:border-slate-800 dark:bg-obsidian-950/85">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full min-w-[540px]"
          role="img"
          aria-label="Interactive Bitcoin Merkle Tree"
        >
          {layout.edges.map((edge) => {
            const visible = edge.parentLevel <= maxVisibleLevel;
            const stroke = edge.isPath
              ? isDark ? '#06b6d4' : '#0284c7'
              : edge.isSibling
              ? isDark ? '#f59e0b' : '#d97706'
              : isDark ? '#334155' : '#cbd5e1';
            const strokeWidth = edge.isPath ? 3 : edge.isSibling ? 2.2 : 1.5;
            const midY = (edge.y1 + edge.y2) / 2;
            const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`;

            return (
              <motion.path
                key={edge.id}
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={edge.isDup ? '5 4' : edge.isPath ? '7 4' : undefined}
                initial={{ opacity: 0 }}
                animate={{
                  opacity: visible ? (edge.isPath || edge.isSibling ? 1 : 0.65) : 0.08,
                }}
                transition={{ duration: 0.35 }}
                className={edge.isPath ? 'animate-flow-dash' : ''}
              />
            );
          })}

          {tree.levels.map((row, lvl) => {
            const visible = lvl <= maxVisibleLevel;
            const isRootLevel = lvl === totalLevels - 1;
            return row.map((node) => {
              const pos = layout.posMap.get(node.id);
              if (!pos) return null;
              const isLeaf = lvl === 0;
              const isOnPath = pathSet.has(node.id);
              const isSibling = siblingSet.has(node.id);
              const isSelectedLeaf = isLeaf && node.index === safeLeafIdx;

              const boxW = isRootLevel ? 210 : isLeaf ? 114 : 124;
              const boxH = isRootLevel ? 44 : 40;

              let fill = isDark ? '#0f172a' : '#ffffff';
              let stroke = isDark ? '#334155' : '#cbd5e1';
              let textColor = isDark ? '#e2e8f0' : '#0f172a';
              let subColor = isDark ? '#94a3b8' : '#64748b';

              if (isRootLevel && rootLocked) {
                fill = isDark ? '#064e3b' : '#ecfdf5';
                stroke = '#10b981';
                textColor = isDark ? '#6ee7b7' : '#065f46';
                subColor = isDark ? '#a7f3d0' : '#047857';
              } else if (isSelectedLeaf || isOnPath) {
                fill = isDark ? '#083344' : '#ecfeff';
                stroke = isDark ? '#06b6d4' : '#0284c7';
                textColor = isDark ? '#67e8f9' : '#0e7490';
                subColor = isDark ? '#a5f3fc' : '#0369a1';
              } else if (isSibling) {
                fill = isDark ? '#451a03' : '#fffbeb';
                stroke = '#f59e0b';
                textColor = isDark ? '#fcd34d' : '#92400e';
                subColor = isDark ? '#fde68a' : '#b45309';
              } else if (node.isCoinbase) {
                fill = isDark ? '#1e1b4b' : '#f5f3ff';
                stroke = '#8b5cf6';
                textColor = isDark ? '#ddd6fe' : '#5b21b6';
              }

              return (
                <motion.g
                  key={node.id}
                  animate={{ opacity: visible ? 1 : 0.14 }}
                  transition={{ duration: 0.3 }}
                  onClick={() => isLeaf && setSelectedMerkleLeafIndex(node.index)}
                  className={isLeaf ? 'cursor-pointer' : ''}
                >
                  <rect
                    x={pos.x - boxW / 2}
                    y={pos.y - boxH / 2}
                    width={boxW}
                    height={boxH}
                    rx={10}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isRootLevel || isSelectedLeaf ? 2.4 : 1.5}
                  />
                  <text
                    x={pos.x}
                    y={pos.y - 3}
                    textAnchor="middle"
                    fill={textColor}
                    fontSize={isRootLevel ? 13 : 12}
                    fontWeight={700}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isRootLevel
                      ? 'MERKLE ROOT'
                      : isLeaf
                      ? node.isCoinbase
                        ? 'COINBASE'
                        : `TX #${node.index}`
                      : `SHA256d L${lvl}`}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + 12}
                    textAnchor="middle"
                    fill={subColor}
                    fontSize={11}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isRootLevel ? shortHash(node.hash, 10, 6) : node.hash.slice(0, 10) + '…'}
                  </text>
                </motion.g>
              );
            });
          })}
        </svg>
      </div>

      {/* SPV Proof Box */}
      <div className="mt-4 flex flex-col rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 lg:min-h-0 lg:flex-1 dark:border-slate-800 dark:bg-obsidian-950/75">
        {proof && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-base lg:shrink-0">
              <div className="flex min-w-0 items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-600 sm:h-5 sm:w-5 dark:text-cyan-400" />
                <span className="truncate font-bold text-slate-900 dark:text-slate-100">
                  SPV Proof:{' '}
                  <span className="font-mono text-cyan-700 dark:text-cyan-300">
                    {safeLeafIdx === 0
                      ? 'Coinbase (#0)'
                      : `TX #${safeLeafIdx} (${txs[safeLeafIdx]?.senderLabel} → ${txs[safeLeafIdx]?.receiverLabel})`}
                  </span>
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {proofValid ? `Verified (${proof.steps.length} hashes)` : 'Mismatch'}
              </span>
            </div>

            <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1 lg:min-h-0 lg:max-h-none lg:flex-1">
              {proof.steps.map((step) => (
                <div
                  key={step.level}
                  className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs sm:text-sm dark:border-slate-800 dark:bg-obsidian-900/80"
                >
                  <span className="text-slate-600 dark:text-slate-400">
                    L{step.level}→L{step.level + 1}:{' '}
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      SHA256d({step.position === 'left' ? 'sib‖cur' : 'cur‖sib'})
                    </span>
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-amber-700 dark:text-amber-200">
                      {shortHash(step.siblingHash, 5, 4)}
                    </span>
                    {' → '}
                    <span className="font-bold text-cyan-700 dark:text-cyan-300">
                      {shortHash(step.combinedHash, 5, 4)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
