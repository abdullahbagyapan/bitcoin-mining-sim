import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { BlockchainTape } from './components/BlockchainTape';
import { BlockHeaderStage } from './components/BlockHeaderStage';
import { BlockInspectorModal } from './components/BlockInspectorModal';
import { ControlPanel } from './components/ControlPanel';
import { MempoolStage } from './components/MempoolStage';
import { MerkleTreeVisualizer } from './components/MerkleTreeVisualizer';
import { P2PNetworkStage } from './components/P2PNetworkStage';
import { PowEngineStage } from './components/PowEngineStage';
import { StageFooterBar } from './components/StageFooterBar';
import { StepProgressBar } from './components/StepProgressBar';
import { TopBar } from './components/TopBar';
import { useSimulationStore } from './store/simulationStore';
import { useSimulationEngine } from './store/workerController';

export function App() {
  useSimulationEngine();

  const activeTab = useSimulationStore((s) => s.activeTab);
  const controlsOpen = useSimulationStore((s) => s.controlsOpen);
  const setControlsOpen = useSimulationStore((s) => s.setControlsOpen);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const s = useSimulationStore.getState();
      if (s.selectedBlockId || s.runUntilFound) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (s.mode !== 'step') s.setMode('step');
        s.stepNextOperation();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        s.stepPrevStage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isPipelineStage = activeTab !== 'analytics';

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-obsidian-950 dark:text-slate-100">
      <TopBar />
      <StepProgressBar />

      {/* Centered Stage Canvas: Responsive on Mobile, Fixed Zero-Shift Height on Desktop (lg+) */}
      <main className="bg-tech-grid flex flex-1 flex-col items-center justify-start px-3 py-4 sm:px-5 sm:py-5">
        <div className="w-full max-w-6xl">
          <div className={isPipelineStage ? 'w-full lg:h-[660px]' : 'min-h-[540px] w-full lg:min-h-[660px]'}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className={isPipelineStage ? 'w-full lg:h-full' : 'w-full'}
              >
                {activeTab === 'mempool' && <MempoolStage />}
                {activeTab === 'merkle' && <MerkleTreeVisualizer />}
                {activeTab === 'header' && <BlockHeaderStage />}
                {activeTab === 'pow' && <PowEngineStage />}
                {activeTab === 'p2p' && <P2PNetworkStage />}
                {activeTab === 'blockchain' && <BlockchainTape />}
                {activeTab === 'analytics' && <AnalyticsDashboard />}
              </motion.div>
            </AnimatePresence>
          </div>

          <StageFooterBar />

          <p className="mt-3 hidden text-center font-mono text-xs text-slate-400 lg:block dark:text-slate-600">
            Real FIPS 180-4 Double SHA-256 · Tip: Use ← / → arrow keys to step between stages
          </p>
        </div>
      </main>

      {/* Slide-Over Settings Drawer */}
      <AnimatePresence>
        {controlsOpen && (
          <div
            className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[2px]"
            onClick={() => setControlsOpen(false)}
          >
            <motion.div
              initial={{ x: 380 }}
              animate={{ x: 0 }}
              exit={{ x: 380 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-[380px] flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-obsidian-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <span className="font-mono text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-cyan-300">
                  Mining Settings
                </span>
                <button
                  type="button"
                  onClick={() => setControlsOpen(false)}
                  aria-label="Close Settings"
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <ControlPanel />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <BlockInspectorModal />
    </div>
  );
}

export default App;
