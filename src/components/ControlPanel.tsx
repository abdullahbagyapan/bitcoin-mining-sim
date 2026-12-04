import React from 'react';
import {
  Activity,
  Coins,
  FastForward,
  Gauge,
  StepForward,
  Target,
} from 'lucide-react';
import {
  MAX_DIFFICULTY_BITS,
  MIN_DIFFICULTY_BITS,
  type MempoolCongestion,
  difficultyBitsToCompactBits,
  expectedHashesForDifficulty,
  formatCompactBits,
} from '../crypto';
import {
  computeSubsidyForHeight,
  useSimulationStore,
  type ExecutionMode,
} from '../store/simulationStore';
import {
  formatCompactNumber,
  formatHashRate,
  hashRateToSlider,
  sliderToHashRate,
} from '../utils/format';

export const ControlPanel: React.FC = () => {
  const mode = useSimulationStore((s) => s.mode);
  const setMode = useSimulationStore((s) => s.setMode);
  const autoFollowSteps = useSimulationStore((s) => s.autoFollowSteps);
  const setAutoFollowSteps = useSimulationStore((s) => s.setAutoFollowSteps);
  const soloHashRate = useSimulationStore((s) => s.soloHashRate);
  const isMaxSpeed = useSimulationStore((s) => s.isMaxSpeed);
  const difficultyBits = useSimulationStore((s) => s.difficultyBits);
  const autoRetarget = useSimulationStore((s) => s.autoRetarget);
  const retargetInterval = useSimulationStore((s) => s.retargetInterval);
  const targetBlockTimeSec = useSimulationStore((s) => s.targetBlockTimeSec);
  const initialSubsidyBtc = useSimulationStore((s) => s.initialSubsidyBtc);
  const halvingInterval = useSimulationStore((s) => s.halvingInterval);
  const mempoolCongestion = useSimulationStore((s) => s.mempoolCongestion);
  const maxBlockTxCount = useSimulationStore((s) => s.maxBlockTxCount);
  const lastRetargetEvent = useSimulationStore((s) => s.lastRetargetEvent);
  const canonicalHeight = useSimulationStore(
    (s) => s.blocks[s.blocks.length - 1]?.height ?? 0
  );

  const setSoloHashRate = useSimulationStore((s) => s.setSoloHashRate);
  const setDifficultyBits = useSimulationStore((s) => s.setDifficultyBits);
  const setAutoRetarget = useSimulationStore((s) => s.setAutoRetarget);
  const setRetargetInterval = useSimulationStore((s) => s.setRetargetInterval);
  const setTargetBlockTimeSec = useSimulationStore((s) => s.setTargetBlockTimeSec);
  const setHalvingInterval = useSimulationStore((s) => s.setHalvingInterval);
  const setMempoolCongestion = useSimulationStore((s) => s.setMempoolCongestion);
  const setMaxBlockTxCount = useSimulationStore((s) => s.setMaxBlockTxCount);

  const sliderPos = hashRateToSlider(soloHashRate, isMaxSpeed);
  const currentSubsidy = computeSubsidyForHeight(
    canonicalHeight + 1,
    initialSubsidyBtc,
    halvingInterval
  );
  const nextSubsidy = computeSubsidyForHeight(
    canonicalHeight + 1 + halvingInterval,
    initialSubsidyBtc,
    halvingInterval
  );
  const blocksInHalvingEpoch = canonicalHeight % halvingInterval;
  const blocksUntilHalving = halvingInterval - blocksInHalvingEpoch;
  const blocksUntilRetarget = retargetInterval - (canonicalHeight % retargetInterval);

  return (
    <div className="flex h-full w-full flex-col gap-4 overflow-y-auto bg-slate-50 p-4 dark:bg-obsidian-900">
      {/* Execution Speed Mode (Independent of Miner Hash Rate) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-obsidian-950/75">
        <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Execution Speed Mode
        </div>
        <p className="mb-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          Controls stage &amp; animation pacing independently from Miner Hash Rate.
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'step', label: 'Step', icon: <StepForward className="h-3.5 w-3.5" /> },
              { id: 'slow-mo', label: 'Slow-Mo', icon: <Activity className="h-3.5 w-3.5" /> },
              { id: 'turbo', label: 'Turbo', icon: <FastForward className="h-3.5 w-3.5" /> },
            ] as Array<{ id: ExecutionMode; label: string; icon: React.ReactNode }>
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold transition ${
                mode === m.id
                  ? 'border-cyan-500 bg-cyan-50 text-cyan-900 dark:bg-cyan-500/20 dark:text-cyan-200'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-400'
              }`}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        <label className="mt-3 flex cursor-pointer items-center justify-between text-sm text-slate-700 dark:text-slate-300">
          <span>Auto-switch screen on every step</span>
          <input
            type="checkbox"
            checked={autoFollowSteps}
            onChange={(e) => setAutoFollowSteps(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-cyan-600"
          />
        </label>
      </section>

      {/* Hash Rate Control */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-obsidian-950/75">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <Gauge className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            <span>Miner Hash Rate</span>
          </div>
          <span className="rounded-md bg-cyan-50 px-2.5 py-0.5 font-mono text-sm font-bold text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300">
            {isMaxSpeed ? 'MAX' : formatHashRate(soloHashRate)}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={sliderPos}
          onChange={(e) => {
            const { rate, isMax } = sliderToHashRate(Number(e.target.value));
            setSoloHashRate(rate, isMax);
          }}
          className="sim-slider w-full"
        />

        <div className="mt-2.5 grid grid-cols-5 gap-1.5">
          {[
            { label: '1 H/s', rate: 1, max: false },
            { label: '3 H/s', rate: 3, max: false },
            { label: '15 H/s', rate: 15, max: false },
            { label: '2K', rate: 2000, max: false },
            { label: 'MAX', rate: 100000, max: true },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => setSoloHashRate(q.rate, q.max)}
              className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                (q.max && isMaxSpeed) || (!q.max && !isMaxSpeed && soloHashRate === q.rate)
                  ? 'border-cyan-500 bg-cyan-50 font-bold text-cyan-900 dark:bg-cyan-500/20 dark:text-cyan-200'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-400'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </section>

      {/* Mining Difficulty & Auto-Retargeting */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-obsidian-950/75">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <Target className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Mining Difficulty</span>
          </div>
          <span className="rounded-md bg-amber-50 px-2.5 py-0.5 font-mono text-sm font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            {difficultyBits.toFixed(2)} bits
          </span>
        </div>

        <input
          type="range"
          min={MIN_DIFFICULTY_BITS}
          max={MAX_DIFFICULTY_BITS}
          step={0.25}
          value={difficultyBits}
          onChange={(e) => setDifficultyBits(Number(e.target.value))}
          className="sim-slider sim-slider-amber w-full"
        />

        <div className="mt-2 flex items-center justify-between font-mono text-xs text-slate-500 dark:text-slate-400">
          <span>≈ {(difficultyBits / 4).toFixed(2)} hex 0s</span>
          <span>
            2^d = {formatCompactNumber(expectedHashesForDifficulty(difficultyBits))} ·{' '}
            {formatCompactBits(difficultyBitsToCompactBits(difficultyBits))}
          </span>
        </div>

        <div className="mt-3.5 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Auto-Adjust Difficulty
            </span>
            <button
              type="button"
              onClick={() => setAutoRetarget(!autoRetarget)}
              className={`relative h-5 w-9 rounded-full transition ${
                autoRetarget ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${
                  autoRetarget ? 'left-[18px]' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {autoRetarget && (
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-1 flex justify-between font-mono text-xs text-slate-500">
                    <span>Target</span>
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      {targetBlockTimeSec}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={25}
                    step={1}
                    value={targetBlockTimeSec}
                    onChange={(e) => setTargetBlockTimeSec(Number(e.target.value))}
                    className="sim-slider sim-slider-amber w-full"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-mono text-xs text-slate-500">
                    <span>Epoch</span>
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      {retargetInterval} blk
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[5, 10, 20].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRetargetInterval(n)}
                        className={`rounded border py-1 font-mono text-xs ${
                          retargetInterval === n
                            ? 'border-amber-500 bg-amber-50 font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                            : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-400'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 font-mono text-xs dark:border-amber-500/30 dark:bg-amber-500/[0.06]">
                <div className="flex items-center justify-between text-amber-800 dark:text-amber-300">
                  <span className="font-bold">FORMULA</span>
                  <span>Next in {blocksUntilRetarget} blk</span>
                </div>
                <div className="mt-1 rounded bg-white px-2 py-1 text-[11px] text-slate-700 dark:bg-obsidian-950/90 dark:text-slate-300">
                  D_new = D_old × clamp(T_exp / T_act, 0.25, 4.0)
                </div>
                {lastRetargetEvent && (
                  <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Block #{lastRetargetEvent.height}: {lastRetargetEvent.oldDifficultyBits.toFixed(2)}b →{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {lastRetargetEvent.newDifficultyBits.toFixed(2)}b
                    </strong>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Block Reward & Mempool */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-obsidian-950/75">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Reward &amp; Mempool</span>
          </div>
          <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">
            {currentSubsidy} BTC
          </span>
        </div>

        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs dark:border-slate-800 dark:bg-obsidian-900/70">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span>Halving Interval</span>
            <div className="flex gap-1">
              {[5, 10, 20].map((intv) => (
                <button
                  key={intv}
                  type="button"
                  onClick={() => setHalvingInterval(intv)}
                  className={`rounded border px-2 py-0.5 text-xs ${
                    halvingInterval === intv
                      ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                      : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  {intv}b
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${(blocksInHalvingEpoch / halvingInterval) * 100}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
            <span>Halving in {blocksUntilHalving} blk</span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              → {nextSubsidy} BTC
            </span>
          </div>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as MempoolCongestion[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setMempoolCongestion(lvl)}
              className={`rounded-lg border py-1.5 font-mono text-xs font-semibold uppercase transition ${
                mempoolCongestion === lvl
                  ? lvl === 'high'
                    ? 'border-rose-400 bg-rose-50 font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                    : lvl === 'medium'
                    ? 'border-amber-400 bg-amber-50 font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                    : 'border-emerald-400 bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                  : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-400'
              }`}
            >
              {lvl} fee
            </button>
          ))}
        </div>

        <div>
          <div className="mb-1 flex justify-between font-mono text-xs text-slate-600 dark:text-slate-400">
            <span>Block Size Limit</span>
            <span className="font-bold text-cyan-700 dark:text-cyan-300">
              {maxBlockTxCount} TXs + CB
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={maxBlockTxCount}
            onChange={(e) => setMaxBlockTxCount(Number(e.target.value))}
            className="sim-slider w-full"
          />
        </div>
      </section>
    </div>
  );
};
