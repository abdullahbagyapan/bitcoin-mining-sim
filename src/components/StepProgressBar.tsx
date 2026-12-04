import React from 'react';
import {
  BarChart3,
  Blocks,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Globe2,
  Sparkles,
} from 'lucide-react';
import {
  useSimulationStore,
  type CenterTab,
} from '../store/simulationStore';

const PIPELINE_STEPS: Array<{
  id: CenterTab;
  step: number;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'mempool', step: 1, label: 'Mempool', icon: <Database className="h-3.5 w-3.5" /> },
  { id: 'merkle', step: 2, label: 'Merkle Tree', icon: <GitBranch className="h-3.5 w-3.5" /> },
  { id: 'header', step: 3, label: 'Header', icon: <Code2 className="h-3.5 w-3.5" /> },
  { id: 'pow', step: 4, label: 'Proof-of-Work', icon: <Cpu className="h-3.5 w-3.5" /> },
  { id: 'p2p', step: 5, label: 'P2P Verify', icon: <Globe2 className="h-3.5 w-3.5" /> },
  { id: 'blockchain', step: 6, label: 'Blockchain', icon: <Blocks className="h-3.5 w-3.5" /> },
];

export const StepProgressBar: React.FC = () => {
  const activeTab = useSimulationStore((s) => s.activeTab);
  const setActiveTab = useSimulationStore((s) => s.setActiveTab);
  const autoFollowSteps = useSimulationStore((s) => s.autoFollowSteps);
  const setAutoFollowSteps = useSimulationStore((s) => s.setAutoFollowSteps);
  const mode = useSimulationStore((s) => s.mode);
  const telemetryCount = useSimulationStore((s) => s.telemetry.length);

  const activeIdx = PIPELINE_STEPS.findIndex((s) => s.id === activeTab);

  return (
    <div className="h-[52px] border-b border-slate-200 bg-white/80 backdrop-blur-sm transition-colors sm:h-[54px] dark:border-slate-800/80 dark:bg-obsidian-950/70">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        <nav
          aria-label="Mining pipeline steps"
          className="flex flex-1 items-center justify-between gap-1 md:flex-none md:justify-start"
        >
          {PIPELINE_STEPS.map((item, idx) => {
            const isActive = activeTab === item.id;
            const isCompleted = activeIdx > idx;

            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  onClick={() => setActiveTab(item.id, true)}
                  title={`${item.step}. ${item.label}`}
                  className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2 text-xs font-semibold transition sm:h-9 sm:px-2.5 sm:text-sm ${
                    isActive
                      ? 'border-cyan-500 bg-cyan-50 text-cyan-900 shadow-sm dark:border-cyan-400/70 dark:bg-cyan-500/20 dark:text-cyan-200'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold sm:text-xs ${
                      isActive
                        ? 'bg-cyan-600 text-white dark:bg-cyan-400 dark:text-obsidian-950'
                        : isCompleted
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {item.step}
                  </span>
                  <span className="hidden whitespace-nowrap md:inline">{item.label}</span>
                  <span className="hidden sm:inline md:hidden">{item.icon}</span>
                </button>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <span className="hidden text-sm text-slate-300 dark:text-slate-700 xl:inline">
                    ›
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setAutoFollowSteps(!autoFollowSteps)}
            title="Show every step automatically during Auto-Run"
            className={`hidden h-9 w-[132px] items-center justify-center gap-1.5 rounded-full border font-mono text-xs font-semibold transition lg:inline-flex ${
              autoFollowSteps
                ? 'border-cyan-300 bg-cyan-50 text-cyan-800 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300'
                : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-obsidian-900 dark:text-slate-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              {mode === 'slow-mo' ? 'Slow' : mode === 'turbo' ? 'Turbo' : 'Step'} ·{' '}
              {autoFollowSteps ? 'All' : 'Pin'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics', true)}
            aria-label="Live Mining Stats"
            className={`inline-flex h-8 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition sm:h-9 sm:w-[104px] sm:gap-1.5 sm:px-0 sm:text-sm ${
              activeTab === 'analytics'
                ? 'border-violet-500 bg-violet-50 text-violet-900 shadow-sm dark:border-violet-400/70 dark:bg-violet-500/20 dark:text-violet-200'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Stats</span>
            <span className="inline-block min-w-[20px] rounded-full bg-violet-100 px-1.5 text-center font-mono text-[11px] text-violet-700 sm:text-xs dark:bg-violet-500/20 dark:text-violet-300">
              {telemetryCount}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
