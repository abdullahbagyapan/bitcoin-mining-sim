import React from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Globe2,
  Radio,
  RotateCcw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';
import { shortHash } from '../utils/format';

export const P2PNetworkStage: React.FC = () => {
  const theme = useSimulationStore((s) => s.theme);
  const mode = useSimulationStore((s) => s.mode);
  const p2p = useSimulationStore((s) => s.p2p);
  const replayP2PBroadcast = useSimulationStore((s) => s.replayP2PBroadcast);

  const isDark = theme === 'dark';
  const isSlow = mode === 'slow-mo';
  const miningMs = Math.max(1, p2p.miningTimeSec * 1000);
  const verifyMs = Math.max(0.02, p2p.avgVerifyMs);
  const asymmetryFactor = Math.round(miningMs / verifyMs);

  const nodeCoords = (idx: number) => {
    const n = p2p.nodes[idx];
    return {
      x: (n.x / 100) * 600 + 40,
      y: (n.y / 100) * 205 + 30,
    };
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors sm:p-6 lg:h-full dark:border-slate-800 dark:bg-obsidian-900/90">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 lg:h-14 lg:shrink-0 lg:flex-nowrap">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 font-mono text-sm font-bold text-emerald-800 sm:h-9 sm:w-9 sm:text-base dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/40">
            5
          </span>
          <div>
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 shrink-0 text-emerald-600 sm:h-5 sm:w-5 dark:text-emerald-400" />
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                P2P Broadcast &amp; Verification
              </h2>
            </div>
            <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Each peer receives the block, verifies SHA256d + Merkle Root, then forwards to neighbors
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={replayP2PBroadcast}
            className="inline-flex h-9 w-24 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-300 dark:hover:text-cyan-300"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Replay</span>
          </button>

          <span
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full border px-3 font-mono text-xs font-bold sm:text-sm lg:w-56 lg:px-0 ${
              p2p.active
                ? 'border-cyan-400 bg-cyan-50 text-cyan-800 dark:border-cyan-400/60 dark:bg-cyan-500/15 dark:text-cyan-200'
                : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300'
            }`}
          >
            {p2p.active ? (
              <Radio className="h-4 w-4 shrink-0 animate-pulse" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>
              #{p2p.blockHeight} · {p2p.verifiedCount}/{p2p.nodes.length} Verified
            </span>
          </span>
        </div>
      </div>

      {/* Responsive SVG P2P Mesh */}
      <div className="my-4 h-[250px] w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/90 p-2 sm:h-[340px] sm:p-3 lg:h-[410px] dark:border-slate-800 dark:bg-obsidian-950/90">
        <svg
          viewBox="0 0 680 290"
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
          role="img"
          aria-label="8-Node Bitcoin P2P Network Block Propagation"
        >
          {[72, 145, 218].map((y) => (
            <line
              key={`h-${y}`}
              x1={0}
              y1={y}
              x2={680}
              y2={y}
              stroke={isDark ? '#1e293b' : '#e2e8f0'}
              strokeWidth={1}
              strokeDasharray="4 6"
            />
          ))}

          {p2p.edges.map(([fromIdx, toIdx], idx) => {
            const from = p2p.nodes[fromIdx];
            const to = p2p.nodes[toIdx];
            if (!from || !to) return null;
            const p1 = nodeCoords(fromIdx);
            const p2 = nodeCoords(toIdx);
            const bothVerified = from.status === 'verified' && to.status === 'verified';

            return (
              <line
                key={`edge-${idx}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={
                  bothVerified ? '#10b981' : isDark ? '#1e293b' : '#cbd5e1'
                }
                strokeWidth={bothVerified ? 2 : 1.3}
                strokeOpacity={bothVerified ? 0.65 : 0.7}
              />
            );
          })}

          {p2p.packets.map((pkt) => {
            const p1 = nodeCoords(pkt.fromIdx);
            const p2 = nodeCoords(pkt.toIdx);
            const cx = p1.x + (p2.x - p1.x) * pkt.progress;
            const cy = p1.y + (p2.y - p1.y) * pkt.progress;

            return (
              <g key={pkt.id}>
                {(pkt.inFlight || pkt.arrived) && (
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={cx}
                    y2={cy}
                    stroke={
                      pkt.arrived ? '#10b981' : isDark ? '#22d3ee' : '#0284c7'
                    }
                    strokeWidth={pkt.inFlight ? 3.2 : 2.2}
                    strokeOpacity={pkt.inFlight ? 0.95 : 0.75}
                  />
                )}

                {pkt.inFlight && (
                  <>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={9}
                      fill={isDark ? '#22d3ee' : '#0284c7'}
                      fillOpacity={0.22}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5.2}
                      fill={isDark ? '#67e8f9' : '#0284c7'}
                      stroke={isDark ? '#083344' : '#ffffff'}
                      strokeWidth={1.6}
                    />
                  </>
                )}
              </g>
            );
          })}

          {p2p.nodes.map((node, idx) => {
            const { x: cx, y: cy } = nodeCoords(idx);

            let fill = isDark ? '#0f172a' : '#ffffff';
            let stroke = isDark ? '#475569' : '#94a3b8';
            let iconColor = isDark ? '#e2e8f0' : '#0f172a';
            let badgeText = 'WAITING';
            let badgeColor = isDark ? '#64748b' : '#94a3b8';

            if (node.status === 'verified') {
              fill = node.isOrigin
                ? isDark ? '#083344' : '#ecfeff'
                : isDark ? '#064e3b' : '#ecfdf5';
              stroke = node.isOrigin ? '#06b6d4' : '#10b981';
              iconColor = node.isOrigin
                ? isDark ? '#67e8f9' : '#0e7490'
                : isDark ? '#6ee7b7' : '#065f46';
              badgeText = node.isOrigin ? 'ORIGIN' : `${node.verifyMs.toFixed(2)}ms ✓`;
              badgeColor = node.isOrigin
                ? isDark ? '#67e8f9' : '#0284c7'
                : isDark ? '#6ee7b7' : '#047857';
            } else if (node.status === 'verifying') {
              fill = isDark ? '#451a03' : '#fffbeb';
              stroke = '#f59e0b';
              iconColor = isDark ? '#fcd34d' : '#92400e';
              badgeText = 'VERIFYING…';
              badgeColor = isDark ? '#fcd34d' : '#b45309';
            } else if (node.status === 'receiving') {
              fill = isDark ? '#083344' : '#ecfeff';
              stroke = '#06b6d4';
              iconColor = isDark ? '#67e8f9' : '#0e7490';
              badgeText = 'INBOUND';
              badgeColor = isDark ? '#67e8f9' : '#0284c7';
            }

            return (
              <g key={node.id}>
                {node.status === 'verifying' && (
                  <motion.circle
                    cx={cx}
                    cy={cy}
                    r={18}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    initial={{ r: 16, opacity: 0.95 }}
                    animate={{ r: 32, opacity: 0 }}
                    transition={{ duration: isSlow ? 0.9 : 0.55, repeat: Infinity }}
                  />
                )}

                <circle
                  cx={cx}
                  cy={cy}
                  r={node.isOrigin ? 19 : 16}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={2.6}
                />
                <text
                  x={cx}
                  y={cy + 4.5}
                  textAnchor="middle"
                  fill={iconColor}
                  fontSize={12}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.isOrigin ? 'M' : 'P'}
                </text>

                <text
                  x={cx}
                  y={cy + 34}
                  textAnchor="middle"
                  fill={isDark ? '#e2e8f0' : '#0f172a'}
                  fontSize={12.5}
                  fontWeight={700}
                  fontFamily="Inter, sans-serif"
                >
                  {node.label}
                </text>
                <text
                  x={cx}
                  y={cy + 48}
                  textAnchor="middle"
                  fill={badgeColor}
                  fontSize={11}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {badgeText}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Asymmetry Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:h-[86px] lg:shrink-0 lg:gap-3.5">
        <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono lg:py-0 dark:border-slate-800 dark:bg-obsidian-950/80">
          <div className="text-xs font-semibold text-slate-500">BROADCASTED BLOCK</div>
          <div className="mt-1 truncate text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
            #{p2p.blockHeight} · {shortHash(p2p.blockHash, 8, 6)}
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 font-mono lg:py-0 dark:border-amber-500/30 dark:bg-amber-500/[0.06]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
            <Zap className="h-4 w-4 shrink-0" />
            <span>MINING vs VERIFICATION</span>
          </div>
          <div className="mt-1 truncate text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
            {p2p.miningTimeSec.toFixed(2)}s{' '}
            <span className="text-slate-400">vs</span>{' '}
            <span className="text-emerald-700 dark:text-emerald-300">
              {verifyMs.toFixed(2)} ms
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 font-mono lg:py-0 dark:border-emerald-500/35 dark:bg-emerald-500/[0.08]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>POW ASYMMETRY</span>
          </div>
          <div className="mt-1 truncate text-sm font-bold text-emerald-800 sm:text-base dark:text-emerald-200">
            ~{asymmetryFactor.toLocaleString()}× faster to verify
          </div>
        </div>
      </div>
    </div>
  );
};
