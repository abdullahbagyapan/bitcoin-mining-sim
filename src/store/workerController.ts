/**
 * Bridges simulationStore with the Mining Web Worker, OS theme preference,
 * Auto-Run step-by-step visual choreographer (with slower Slow-Mo pacing),
 * mempool inflow, active clock, and P2P ticker.
 */

import { useEffect } from 'react';
import {
  hasSavedThemePreference,
  useSimulationStore,
} from './simulationStore';
import type { WorkerCommand, WorkerEvent } from '../workers/minerProtocol';

let workerInstance: Worker | null = null;

function getOrCreateWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(
      new URL('../workers/miner.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerInstance.onmessage = (e: MessageEvent<WorkerEvent>) => {
      const evt = e.data;
      const store = useSimulationStore.getState();

      if (evt.type === 'SNAPSHOT') {
        store.applyWorkerSnapshot(evt.snapshot);
      } else if (evt.type === 'BLOCK_FOUND') {
        store.handleWorkerBlockFound({
          parentBlockId: evt.parentBlockId,
          height: evt.height,
          header: evt.header,
          round1Hex: evt.round1Hex,
          hashHex: evt.hashHex,
          prevHashHex: evt.prevHashHex,
          attempts: evt.attempts,
        });
        syncWorkerState();
      } else if (evt.type === 'EXTRA_NONCE_ROLLOVER') {
        store.handleWorkerExtraNonceRollover();
        syncWorkerState();
      }
    };
  }
  return workerInstance;
}

function postWorkerCommand(cmd: WorkerCommand): void {
  getOrCreateWorker().postMessage(cmd);
}

export function syncWorkerState(): void {
  const s = useSimulationStore.getState();
  const isWaitingForShowcase =
    s.autoFollowSteps && !s.runUntilFound && s.showcasePhase !== 'mining';

  if (!s.isRunning || s.mode === 'step' || isWaitingForShowcase) {
    postWorkerCommand({ type: 'PAUSE' });
    return;
  }

  postWorkerCommand({
    type: 'START',
    job: s.getWorkerJob(),
    isMaxSpeed: s.isMaxSpeed && !s.runUntilFound,
    mode: s.mode === 'turbo' ? 'turbo' : 'slow-mo',
  });
}

export function useSimulationEngine(): void {
  const theme = useSimulationStore((s) => s.theme);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const runUntilFound = useSimulationStore((s) => s.runUntilFound);
  const runUntilFoundRate = useSimulationStore((s) => s.runUntilFoundRate);
  const mode = useSimulationStore((s) => s.mode);
  const autoFollowSteps = useSimulationStore((s) => s.autoFollowSteps);
  const showcasePhase = useSimulationStore((s) => s.showcasePhase);
  const merkleAnimatedLevel = useSimulationStore((s) => s.merkleAnimatedLevel);
  const soloHashRate = useSimulationStore((s) => s.soloHashRate);
  const isMaxSpeed = useSimulationStore((s) => s.isMaxSpeed);
  const difficultyBits = useSimulationStore((s) => s.difficultyBits);
  const mempoolCongestion = useSimulationStore((s) => s.mempoolCongestion);
  const templateSignature = useSimulationStore(
    (s) =>
      `${s.template.parentBlockId}:${s.template.header.merkleRoot.slice(0, 8)}:${s.template.header.extraNonce}:${s.template.header.nonce === 0xfffffffc ? 'roll' : ''}`
  );

  // Sync theme class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Follow live OS color-scheme changes unless explicitly overridden
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      if (!hasSavedThemePreference()) {
        useSimulationStore.getState().setTheme(e.matches ? 'dark' : 'light', false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Auto-Run Step-by-Step Choreographer (runs in BOTH Slow-Mo and Turbo,
  // waiting for full Merkle levels AND full P2P 8/8 node arrival & verification!)
  const p2pActive = useSimulationStore((s) => s.p2p.active);
  useEffect(() => {
    if (!isRunning || runUntilFound || !autoFollowSteps || mode === 'step') return;

    const isSlow = mode === 'slow-mo';

    // In Slow-Mo Merkle phase, visibly step upward level-by-level before leaving Merkle
    if (showcasePhase === 'merkle' && isSlow) {
      const timer = setTimeout(() => {
        const store = useSimulationStore.getState();
        const advanced = store.advanceShowcaseMerkleLevel();
        if (!advanced) {
          store.setShowcasePhase('header');
        }
      }, 1250);
      return () => clearTimeout(timer);
    }

    // In P2P phase, ALWAYS wait until every single packet reaches its peer and all 8/8 nodes verify!
    if (showcasePhase === 'p2p') {
      if (p2pActive) return;
      const timer = setTimeout(() => {
        useSimulationStore.getState().setShowcasePhase('blockchain');
      }, isSlow ? 1400 : 550);
      return () => clearTimeout(timer);
    }

    const durations = isSlow
      ? {
          mempool: [3200, 'merkle'] as const,
          header: [3200, 'mining'] as const,
          'block-found': [2600, 'p2p'] as const,
          blockchain: [3200, 'mempool'] as const,
        }
      : {
          mempool: [950, 'merkle'] as const,
          merkle: [1100, 'header'] as const,
          header: [950, 'mining'] as const,
          'block-found': [1100, 'p2p'] as const,
          blockchain: [1200, 'mempool'] as const,
        };

    const next = durations[showcasePhase as keyof typeof durations];
    if (!next) return;

    const timer = setTimeout(() => {
      useSimulationStore.getState().setShowcasePhase(next[1]);
    }, next[0]);
    return () => clearTimeout(timer);
  }, [
    isRunning,
    runUntilFound,
    mode,
    autoFollowSteps,
    showcasePhase,
    merkleAnimatedLevel,
    p2pActive,
  ]);

  // Keep Web Worker in sync
  useEffect(() => {
    syncWorkerState();
  }, [
    isRunning,
    runUntilFound,
    runUntilFoundRate,
    mode,
    autoFollowSteps,
    showcasePhase,
    soloHashRate,
    isMaxSpeed,
    difficultyBits,
    templateSignature,
  ]);

  // Active simulation clock (only counts while actively hashing)
  useEffect(() => {
    const activelyHashing =
      isRunning &&
      mode !== 'step' &&
      (runUntilFound || !autoFollowSteps || showcasePhase === 'mining');

    if (!activelyHashing) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const delta = Math.min((now - last) / 1000, 0.25);
      last = now;
      useSimulationStore.getState().advanceSimClock(delta);
    }, 100);
    return () => clearInterval(id);
  }, [isRunning, runUntilFound, mode, autoFollowSteps, showcasePhase]);

  // Mempool inflow (paused while viewing Mempool stage so list stays rock-steady while reading)
  const activeTab = useSimulationStore((s) => s.activeTab);
  useEffect(() => {
    if (activeTab === 'mempool') return;
    const intervalMs =
      mempoolCongestion === 'high' ? 2000 : mempoolCongestion === 'medium' ? 3500 : 5000;
    const id = setInterval(() => {
      useSimulationStore.getState().spawnMempoolTransaction();
    }, intervalMs);
    return () => clearInterval(id);
  }, [mempoolCongestion, activeTab]);

  // Smooth P2P propagation ticker
  useEffect(() => {
    if (!p2pActive) return;
    let rafId = 0;
    const frame = () => {
      useSimulationStore.getState().tickP2PPropagation(performance.now());
      if (useSimulationStore.getState().p2p.active) {
        rafId = requestAnimationFrame(frame);
      }
    };
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [p2pActive]);
}
