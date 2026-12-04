import React from 'react';
import {
  Cpu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  StepForward,
  Sun,
} from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';
import { formatHashRate } from '../utils/format';

export const TopBar: React.FC = () => {
  const theme = useSimulationStore((s) => s.theme);
  const toggleTheme = useSimulationStore((s) => s.toggleTheme);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const mode = useSimulationStore((s) => s.mode);
  const controlsOpen = useSimulationStore((s) => s.controlsOpen);
  const currentNetworkHashRate = useSimulationStore((s) => s.currentNetworkHashRate);
  const soloHashRate = useSimulationStore((s) => s.soloHashRate);
  const difficultyBits = useSimulationStore((s) => s.difficultyBits);
  const canonicalHeight = useSimulationStore(
    (s) => s.blocks[s.blocks.length - 1]?.height ?? 0
  );

  const toggleRunning = useSimulationStore((s) => s.toggleRunning);
  const setMode = useSimulationStore((s) => s.setMode);
  const stepNextOperation = useSimulationStore((s) => s.stepNextOperation);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);
  const setControlsOpen = useSimulationStore((s) => s.setControlsOpen);

  const displayRate = isRunning
    ? currentNetworkHashRate > 0
      ? currentNetworkHashRate
      : soloHashRate
    : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md transition-colors lg:h-[62px] dark:border-slate-800 dark:bg-obsidian-950/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6 lg:h-full lg:flex-nowrap lg:py-0">
        {/* Left: Brand + Desktop Status Pill */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-50 text-cyan-700 sm:h-9 sm:w-9 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-400">
              <Cpu className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <span className="whitespace-nowrap font-mono text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
              Bitcoin Mining
            </span>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-300 lg:flex">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isRunning ? 'animate-pulse bg-emerald-500' : 'bg-cyan-500'
              }`}
            />
            <span className="w-[74px] whitespace-nowrap">Block #{canonicalHeight}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="w-[62px] whitespace-nowrap text-center">
              {difficultyBits.toFixed(1)} bits
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="w-[82px] whitespace-nowrap text-right text-cyan-700 dark:text-cyan-300">
              {formatHashRate(displayRate)}
            </span>
          </div>
        </div>

        {/* Right Utility Buttons on Mobile (Settings + Theme), stays on Right on Desktop */}
        <div className="flex items-center gap-1.5 lg:order-3 lg:gap-2">
          <button
            type="button"
            onClick={() => setControlsOpen(!controlsOpen)}
            aria-label="Open Mining Settings"
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-semibold transition sm:h-10 sm:w-28 sm:px-0 ${
              controlsOpen
                ? 'border-cyan-500 bg-cyan-50 text-cyan-900 dark:bg-cyan-500/15 dark:text-cyan-200'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:h-10 sm:w-24 sm:px-0 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 shrink-0 text-indigo-600" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>

        {/* Center Transport Controls: Clean Full-Width Row on Mobile, Centered Fixed Width on Desktop */}
        <div className="flex w-full items-center justify-between gap-2 lg:order-2 lg:w-auto lg:justify-center">
          <button
            type="button"
            onClick={() => {
              if (mode !== 'step') setMode('step');
              stepNextOperation();
            }}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-600 text-xs font-bold text-white shadow-sm transition hover:bg-cyan-500 sm:h-10 sm:text-sm lg:w-32 lg:flex-none dark:bg-cyan-500 dark:text-obsidian-950 dark:hover:bg-cyan-400"
          >
            <StepForward className="h-4 w-4 shrink-0" />
            <span>Next Step</span>
          </button>

          <button
            type="button"
            onClick={toggleRunning}
            className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition sm:h-10 sm:text-sm lg:w-32 lg:flex-none ${
              isRunning
                ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-300'
                : 'border-slate-300 bg-white text-slate-800 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-obsidian-900 dark:text-slate-200 dark:hover:text-emerald-300'
            }`}
          >
            {isRunning ? (
              <Pause className="h-4 w-4 shrink-0" />
            ) : (
              <Play className="h-4 w-4 shrink-0" />
            )}
            <span>{isRunning ? 'Pause' : 'Auto-Run'}</span>
          </button>

          <button
            type="button"
            onClick={resetSimulation}
            title="Reset Blockchain to Genesis #0"
            aria-label="Reset Blockchain"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900 sm:h-10 sm:w-10 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-400 dark:hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
