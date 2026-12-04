import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Clock, Flame, TrendingUp } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';
import { formatCompactNumber, formatHashRate } from '../utils/format';
import { LiveMetricsStrip } from './LiveMetricsStrip';

export const AnalyticsDashboard: React.FC = () => {
  const theme = useSimulationStore((s) => s.theme);
  const telemetry = useSimulationStore((s) => s.telemetry);
  const targetBlockTimeSec = useSimulationStore((s) => s.targetBlockTimeSec);

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisStroke = '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#090e1a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#cbd5e1',
    color: isDark ? '#e2e8f0' : '#0f172a',
    fontSize: '13px',
    fontFamily: 'JetBrains Mono, monospace',
    borderRadius: '10px',
  };

  const emptyPlaceholder = (label: string) => (
    <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center font-mono text-sm text-slate-500 dark:border-slate-800 dark:bg-obsidian-950/60">
      {label}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-obsidian-900/90">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="h-5 w-5 text-violet-600 dark:text-cyan-400" />
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Live Mining Telemetry &amp; Stats
          </h2>
        </div>
        <span className="font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
          {telemetry.length} mined block{telemetry.length === 1 ? '' : 's'} recorded
        </span>
      </div>

      <LiveMetricsStrip />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Chart 1: Block Time vs. Target Time */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-obsidian-900/90">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Clock className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              <span>Block Time vs. Target</span>
            </div>
            <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
              Target = {targetBlockTimeSec}s
            </span>
          </div>

          {telemetry.length === 0 ? (
            emptyPlaceholder('Mine a few blocks to plot inter-block arrival times.')
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={telemetry} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="height"
                    tickFormatter={(v) => `#${v}`}
                    stroke={axisStroke}
                    fontSize={12}
                  />
                  <YAxis
                    stroke={axisStroke}
                    fontSize={12}
                    tickFormatter={(v) => `${v}s`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number, name: string) => [
                      `${Number(value).toFixed(2)}s`,
                      name === 'blockTimeSec' ? 'Actual Block Time' : 'Target',
                    ]}
                    labelFormatter={(h) => `Block #${h}`}
                  />
                  <ReferenceLine
                    y={targetBlockTimeSec}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                  />
                  <Bar dataKey="blockTimeSec" name="Actual Block Time" radius={[6, 6, 0, 0]}>
                    {telemetry.map((entry, idx) => (
                      <Cell
                        key={`bt-${idx}`}
                        fill={
                          entry.blockTimeSec <= entry.targetTimeSec
                            ? '#06b6d4'
                            : entry.blockTimeSec <= entry.targetTimeSec * 1.6
                            ? '#f59e0b'
                            : '#f43f5e'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 2: Attempts per Block vs Expected 2^d */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-obsidian-900/90">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Flame className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Hashes per Block vs. Expected (2^d)</span>
            </div>
            <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
              PoW Luck
            </span>
          </div>

          {telemetry.length === 0 ? (
            emptyPlaceholder('Shows real SHA256d attempts required per block vs 2^d average.')
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={telemetry} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="height"
                    tickFormatter={(v) => `#${v}`}
                    stroke={axisStroke}
                    fontSize={12}
                  />
                  <YAxis
                    stroke={axisStroke}
                    fontSize={12}
                    tickFormatter={(v) => formatCompactNumber(v)}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number, name: string) => [
                      Number(value).toLocaleString() + ' hashes',
                      name === 'attempts' ? 'Actual Attempts' : 'Expected (2^d)',
                    ]}
                    labelFormatter={(h) => `Block #${h}`}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="attempts"
                    name="Actual Attempts"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    opacity={0.88}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="expectedAttempts"
                    name="Expected (2^d)"
                    stroke="#f59e0b"
                    strokeWidth={2.4}
                    strokeDasharray="5 3"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 3: Difficulty & Hash Rate History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-obsidian-900/90">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Difficulty (Bits) &amp; Hash Rate History</span>
            </div>
            <span className="font-mono text-xs text-slate-500">Across Mined Blocks</span>
          </div>

          {telemetry.length === 0 ? (
            emptyPlaceholder('Difficulty and hash rate trends will appear here as blocks are mined.')
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={telemetry} margin={{ top: 8, right: 16, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="height"
                    tickFormatter={(v) => `#${v}`}
                    stroke={axisStroke}
                    fontSize={12}
                  />
                  <YAxis
                    yAxisId="left"
                    stroke="#d97706"
                    fontSize={12}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => `${Number(v).toFixed(1)}b`}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#0284c7"
                    fontSize={12}
                    tickFormatter={(v) => formatCompactNumber(v)}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number, name: string) =>
                      name === 'difficultyBits'
                        ? [`${Number(value).toFixed(2)} bits`, 'Difficulty']
                        : [formatHashRate(Number(value)), 'Hash Rate']
                    }
                    labelFormatter={(h) => `Block #${h}`}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    yAxisId="left"
                    type="stepAfter"
                    dataKey="difficultyBits"
                    name="Difficulty (bits)"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#f59e0b' }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="networkHashRate"
                    name="Hash Rate (H/s)"
                    stroke="#06b6d4"
                    strokeWidth={2.2}
                    dot={{ r: 3, fill: '#06b6d4' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
