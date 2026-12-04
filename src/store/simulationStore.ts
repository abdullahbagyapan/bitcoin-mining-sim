import { create } from 'zustand';
import {
  FastHeaderHasher,
  type BlockHeader,
  type MempoolCongestion,
  type MerkleTreeResult,
  type Transaction,
  buildMerkleTree,
  calculateRetargetedDifficulty,
  createCandidateHeader,
  createCoinbaseTransaction,
  difficultyBitsToTargetBytes,
  expectedHashesForDifficulty,
  generateMockTransaction,
  hashBlockHeader,
  hashBytesMeetsTarget,
  hashHexMeetsTarget,
  selectTransactionsForBlock,
  serializeBlockHeader,
} from '../crypto';
import type { MinerJob, MinerSnapshot } from '../workers/minerProtocol';

export type ExecutionMode = 'step' | 'slow-mo' | 'turbo';
export type ThemeMode = 'light' | 'dark';

export type PipelineStage =
  | 'mempool'
  | 'merkle'
  | 'header'
  | 'pow-round1'
  | 'pow-round2'
  | 'target-check'
  | 'block-found'
  | 'p2p-propagate'
  | 'blockchain-append';

export type CenterTab =
  | 'mempool'
  | 'merkle'
  | 'header'
  | 'pow'
  | 'p2p'
  | 'blockchain'
  | 'analytics';

export type ShowcasePhase =
  | 'idle'
  | 'mempool'
  | 'merkle'
  | 'header'
  | 'mining'
  | 'block-found'
  | 'p2p'
  | 'blockchain';

export interface MinedBlock {
  id: string;
  height: number;
  header: BlockHeader;
  hash: string;
  round1Hash: string;
  transactions: Transaction[];
  merkleTree: MerkleTreeResult;
  subsidyBtc: number;
  feesBtc: number;
  totalRewardBtc: number;
  attempts: number;
  expectedAttempts: number;
  miningTimeSec: number;
  minedAtSimSec: number;
  verifyTimeMs: number;
}

export interface CandidateTemplate {
  parentBlockId: string;
  height: number;
  transactions: Transaction[];
  merkleTree: MerkleTreeResult;
  header: BlockHeader;
  totalVBytes: number;
  totalFeesBtc: number;
  subsidyBtc: number;
  attempts: number;
  round1Hex: string;
  lastHashHex: string;
  prevHashHex: string;
  startedAtSimSec: number;
}

export interface WinningHashSnapshot {
  height: number;
  nonce: number;
  extraNonce: number;
  round1Hex: string;
  hashHex: string;
  prevHashHex: string;
  targetHex: string;
  difficultyBits: number;
  attempts: number;
  miningTimeSec: number;
}

export interface P2PNode {
  id: string;
  label: string;
  x: number;
  y: number;
  status: 'idle' | 'receiving' | 'verifying' | 'verified';
  verifyMs: number;
  isOrigin?: boolean;
}

export interface P2PPacket {
  id: string;
  fromIdx: number;
  toIdx: number;
  /** 0..1 exact interpolation along edge (fromIdx -> toIdx) */
  progress: number;
  inFlight: boolean;
  arrived: boolean;
}

export interface P2PPropagationState {
  active: boolean;
  blockHeight: number;
  blockHash: string;
  miningTimeSec: number;
  avgVerifyMs: number;
  startedAtMs: number;
  nodes: P2PNode[];
  edges: Array<[number, number]>;
  packets: P2PPacket[];
  verifiedCount: number;
}

export interface RetargetEvent {
  height: number;
  oldDifficultyBits: number;
  newDifficultyBits: number;
  expectedEpochTimeSec: number;
  actualEpochTimeSec: number;
  clampedRatio: number;
  wasClamped: boolean;
}

export interface TelemetryPoint {
  height: number;
  blockTimeSec: number;
  targetTimeSec: number;
  difficultyBits: number;
  networkHashRate: number;
  attempts: number;
  expectedAttempts: number;
}

const MINER_NAME = 'Miner';
const MINER_ADDRESS = 'bc1qminer7x4k9m2p5v8n3w6q0r4t8y2';
const THEME_STORAGE_KEY = 'btc-sim-theme';

const DEFAULT_P2P_NODES: P2PNode[] = [
  { id: 'n0', label: 'Miner Origin', x: 12, y: 50, status: 'idle', verifyMs: 0, isOrigin: true },
  { id: 'n1', label: 'New York', x: 34, y: 20, status: 'idle', verifyMs: 0 },
  { id: 'n2', label: 'Frankfurt', x: 38, y: 78, status: 'idle', verifyMs: 0 },
  { id: 'n3', label: 'London', x: 54, y: 42, status: 'idle', verifyMs: 0 },
  { id: 'n4', label: 'Zurich', x: 64, y: 80, status: 'idle', verifyMs: 0 },
  { id: 'n5', label: 'Reykjavik', x: 70, y: 18, status: 'idle', verifyMs: 0 },
  { id: 'n6', label: 'Singapore', x: 86, y: 66, status: 'idle', verifyMs: 0 },
  { id: 'n7', label: 'Tokyo', x: 90, y: 30, status: 'idle', verifyMs: 0 },
];

const DEFAULT_P2P_EDGES: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3],
  [1, 3], [1, 5],
  [2, 3], [2, 4],
  [3, 4], [3, 5], [3, 6],
  [4, 6],
  [5, 7],
  [6, 7],
];

/**
 * Primary directed spanning gossip hops ensuring every packet physically departs
 * from a verified peer and reaches its destination BEFORE that peer starts verifying.
 */
const P2P_DELIVERY_HOPS: Array<{
  id: string;
  fromIdx: number;
  toIdx: number;
  travelFactor: number;
}> = [
  // Hop 1: Miner Origin -> New York, Frankfurt, London
  { id: 'p-0-1', fromIdx: 0, toIdx: 1, travelFactor: 0.92 },
  { id: 'p-0-2', fromIdx: 0, toIdx: 2, travelFactor: 1.0 },
  { id: 'p-0-3', fromIdx: 0, toIdx: 3, travelFactor: 1.12 },
  // Hop 2: Verified Hop-1 peers -> Reykjavik, Zurich, Singapore
  { id: 'p-1-5', fromIdx: 1, toIdx: 5, travelFactor: 0.96 },
  { id: 'p-2-4', fromIdx: 2, toIdx: 4, travelFactor: 1.0 },
  { id: 'p-3-6', fromIdx: 3, toIdx: 6, travelFactor: 1.08 },
  // Hop 3: Verified Hop-2 peers -> Tokyo
  { id: 'p-5-7', fromIdx: 5, toIdx: 7, travelFactor: 1.0 },
  { id: 'p-6-7', fromIdx: 6, toIdx: 7, travelFactor: 0.95 },
];

function getP2PTiming(mode: ExecutionMode) {
  if (mode === 'slow-mo') {
    return { introMs: 360, baseTravelMs: 1050, verifyMs: 600 };
  }
  if (mode === 'turbo') {
    return { introMs: 160, baseTravelMs: 360, verifyMs: 220 };
  }
  // Step mode: crisp, clearly visible wave after page fade-in finishes (~280ms)
  return { introMs: 280, baseTravelMs: 650, verifyMs: 380 };
}

function createFreshP2PWave(
  prev: P2PPropagationState,
  overrides?: {
    blockHeight?: number;
    blockHash?: string;
    miningTimeSec?: number;
    avgVerifyMs?: number;
  }
): P2PPropagationState {
  const avgVerifyMs = overrides?.avgVerifyMs ?? prev.avgVerifyMs;
  return {
    active: true,
    blockHeight: overrides?.blockHeight ?? prev.blockHeight,
    blockHash: overrides?.blockHash ?? prev.blockHash,
    miningTimeSec: overrides?.miningTimeSec ?? prev.miningTimeSec,
    avgVerifyMs,
    startedAtMs: performance.now(),
    nodes: DEFAULT_P2P_NODES.map((n) => ({
      ...n,
      status: n.isOrigin ? 'verified' : 'idle',
      verifyMs: Number((avgVerifyMs * (0.85 + Math.random() * 0.35)).toFixed(2)),
    })),
    edges: DEFAULT_P2P_EDGES,
    packets: P2P_DELIVERY_HOPS.map((h) => ({
      id: h.id,
      fromIdx: h.fromIdx,
      toIdx: h.toIdx,
      progress: 0,
      inFlight: false,
      arrived: false,
    })),
    verifiedCount: 1,
  };
}

let blockIdCounter = 1;

export function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage access errors
  }
  return getSystemTheme();
}

export function hasSavedThemePreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark';
  } catch {
    return false;
  }
}

export function computeSubsidyForHeight(
  height: number,
  initialSubsidyBtc: number,
  halvingInterval: number
): number {
  const halvings = Math.floor(height / Math.max(1, halvingInterval));
  if (halvings >= 32) return 0;
  return Number((initialSubsidyBtc / Math.pow(2, halvings)).toFixed(8));
}

export function verifyBlockCrypto(block: {
  header: BlockHeader;
  transactions: Transaction[];
}): { valid: boolean; hashHex: string; merkleRoot: string; verifyMs: number } {
  const t0 = performance.now();
  const tree = buildMerkleTree(block.transactions);
  const hashed = hashBlockHeader(block.header);
  const valid =
    tree.root === block.header.merkleRoot &&
    hashHexMeetsTarget(hashed.hashHex, block.header.targetHex);
  const verifyMs = Math.max(0.02, performance.now() - t0);
  return { valid, hashHex: hashed.hashHex, merkleRoot: tree.root, verifyMs };
}

function buildGenesisBlock(initialSubsidyBtc: number): MinedBlock {
  const timestamp = 1231006505;
  const coinbase = createCoinbaseTransaction({
    height: 0,
    minerAddress: 'bc1qgenesis0satoshi0nakamoto0000000',
    minerName: 'Satoshi (Genesis)',
    subsidyBtc: initialSubsidyBtc,
    totalFeesBtc: 0,
    extraNonce: 0,
    timestamp,
    coinbaseData: 'The Times 03/Jan/2009 Chancellor on brink of second bailout for banks',
  });
  const transactions = [coinbase];
  const merkleTree = buildMerkleTree(transactions);
  const difficultyBits = 8.0;

  const baseHeader = createCandidateHeader({
    prevBlockHash: '0'.repeat(64),
    merkleRoot: merkleTree.root,
    difficultyBits,
    timestamp,
    nonce: 0,
    extraNonce: 0,
    version: 1,
  });

  const hasher = new FastHeaderHasher();
  hasher.loadHeader(serializeBlockHeader(baseHeader));
  const targetBytes = difficultyBitsToTargetBytes(difficultyBits);

  let nonce = 0;
  let attempts = 0;
  while (nonce < 100000) {
    hasher.hashWithNonce(nonce, timestamp);
    attempts++;
    if (hashBytesMeetsTarget(hasher.displayBytes, targetBytes)) break;
    nonce++;
  }

  const header: BlockHeader = { ...baseHeader, nonce };
  const hash = hasher.getHashHex();
  const round1Hash = hasher.getRound1Hex();
  const verify = verifyBlockCrypto({ header, transactions });

  return {
    id: 'genesis-0',
    height: 0,
    header,
    hash,
    round1Hash,
    transactions,
    merkleTree,
    subsidyBtc: initialSubsidyBtc,
    feesBtc: 0,
    totalRewardBtc: initialSubsidyBtc,
    attempts,
    expectedAttempts: expectedHashesForDifficulty(difficultyBits),
    miningTimeSec: 0,
    minedAtSimSec: 0,
    verifyTimeMs: verify.verifyMs,
  };
}

function createInitialMempool(congestion: MempoolCongestion, count = 14): Transaction[] {
  const nowSec = Math.floor(Date.now() / 1000);
  return Array.from({ length: count }, (_, i) =>
    generateMockTransaction(congestion, nowSec - (count - i) * 3)
  ).sort((a, b) => b.feeRateSatPerVb - a.feeRateSatPerVb);
}

function buildCandidateTemplate(params: {
  parent: MinedBlock;
  mempool: Transaction[];
  maxBlockTxCount: number;
  difficultyBits: number;
  initialSubsidyBtc: number;
  halvingInterval: number;
  extraNonce?: number;
  startNonce?: number;
  simSec: number;
}): CandidateTemplate {
  const height = params.parent.height + 1;
  const timestamp = Math.floor(Date.now() / 1000);
  const extraNonce = params.extraNonce ?? 0;
  const subsidyBtc = computeSubsidyForHeight(
    height,
    params.initialSubsidyBtc,
    params.halvingInterval
  );
  const { selected, totalVBytes, totalFeesBtc } = selectTransactionsForBlock(
    params.mempool,
    params.maxBlockTxCount
  );

  const coinbase = createCoinbaseTransaction({
    height,
    minerAddress: MINER_ADDRESS,
    minerName: MINER_NAME,
    subsidyBtc,
    totalFeesBtc,
    extraNonce,
    timestamp,
  });

  const transactions = [coinbase, ...selected];
  const merkleTree = buildMerkleTree(transactions);
  const header = createCandidateHeader({
    prevBlockHash: params.parent.hash,
    merkleRoot: merkleTree.root,
    difficultyBits: params.difficultyBits,
    timestamp,
    nonce: params.startNonce ?? 0,
    extraNonce,
  });

  const initialHash = hashBlockHeader(header);

  return {
    parentBlockId: params.parent.id,
    height,
    transactions,
    merkleTree,
    header,
    totalVBytes,
    totalFeesBtc,
    subsidyBtc,
    attempts: 0,
    round1Hex: initialHash.round1Hex,
    lastHashHex: initialHash.hashHex,
    prevHashHex: initialHash.hashHex,
    startedAtSimSec: params.simSec,
  };
}

export interface SimulationState {
  theme: ThemeMode;
  isRunning: boolean;
  runUntilFound: boolean;
  runUntilFoundRate: number;
  foundBlockWinningSnapshot: WinningHashSnapshot | null;
  mode: ExecutionMode;
  activeTab: CenterTab;
  controlsOpen: boolean;
  autoFollowSteps: boolean;
  showcasePhase: ShowcasePhase;

  soloHashRate: number;
  isMaxSpeed: boolean;
  difficultyBits: number;
  autoRetarget: boolean;
  retargetInterval: number;
  targetBlockTimeSec: number;

  initialSubsidyBtc: number;
  halvingInterval: number;
  mempoolCongestion: MempoolCongestion;
  maxBlockTxCount: number;

  blocks: MinedBlock[];
  mempool: Transaction[];
  template: CandidateTemplate;
  selectedBlockId: string | null;
  selectedMerkleLeafIndex: number | null;

  pipelineStage: PipelineStage;
  merkleAnimatedLevel: number;
  extraNonceRolloverFlash: boolean;

  totalHashesComputed: number;
  totalRevenueBtc: number;
  currentNetworkHashRate: number;
  activeSimTimeSec: number;
  lastRetargetEvent: RetargetEvent | null;
  telemetry: TelemetryPoint[];
  p2p: P2PPropagationState;

  // Actions
  setTheme: (theme: ThemeMode, persist?: boolean) => void;
  toggleTheme: () => void;
  setRunning: (running: boolean) => void;
  toggleRunning: () => void;
  startRunUntilFound: () => void;
  stopRunUntilFound: () => void;
  setMode: (mode: ExecutionMode) => void;
  setActiveTab: (tab: CenterTab, manual?: boolean) => void;
  setAutoFollowSteps: (enabled: boolean) => void;
  setShowcasePhase: (phase: ShowcasePhase) => void;
  advanceShowcaseMerkleLevel: () => boolean;
  setControlsOpen: (open: boolean) => void;

  setSoloHashRate: (rate: number, isMax?: boolean) => void;
  setDifficultyBits: (bits: number) => void;
  setAutoRetarget: (enabled: boolean) => void;
  setRetargetInterval: (interval: number) => void;
  setTargetBlockTimeSec: (sec: number) => void;
  setHalvingInterval: (interval: number) => void;
  setMempoolCongestion: (congestion: MempoolCongestion) => void;
  setMaxBlockTxCount: (count: number) => void;

  setSelectedBlockId: (blockId: string | null) => void;
  setSelectedMerkleLeafIndex: (idx: number | null) => void;

  spawnMempoolTransaction: () => void;
  advanceSimClock: (deltaSec: number) => void;
  tickP2PPropagation: (nowMs: number) => void;
  replayP2PBroadcast: () => void;

  stepNextOperation: () => void;
  stepPrevStage: () => void;
  hashPlusOneNonce: () => void;
  triggerExtraNonceRolloverTest: () => void;

  getWorkerJob: () => MinerJob;
  applyWorkerSnapshot: (snapshot: MinerSnapshot) => void;
  handleWorkerBlockFound: (payload: {
    parentBlockId: string;
    height: number;
    header: BlockHeader;
    round1Hex: string;
    hashHex: string;
    prevHashHex: string;
    attempts: number;
  }) => void;
  handleWorkerExtraNonceRollover: () => void;
  resetSimulation: () => void;
}

function buildInitialState(preserveTheme?: ThemeMode) {
  const initialSubsidyBtc = 3.125;
  const halvingInterval = 10;
  const difficultyBits = 8.5;
  const maxBlockTxCount = 5;
  const mempoolCongestion: MempoolCongestion = 'medium';

  const genesis = buildGenesisBlock(initialSubsidyBtc);
  const mempool = createInitialMempool(mempoolCongestion, 14);
  const template = buildCandidateTemplate({
    parent: genesis,
    mempool,
    maxBlockTxCount,
    difficultyBits,
    initialSubsidyBtc,
    halvingInterval,
    simSec: 0,
  });

  return {
    theme: preserveTheme ?? readInitialTheme(),
    isRunning: false,
    runUntilFound: false,
    runUntilFoundRate: 250,
    foundBlockWinningSnapshot: null as WinningHashSnapshot | null,
    mode: 'step' as ExecutionMode,
    activeTab: 'mempool' as CenterTab,
    controlsOpen: false,
    autoFollowSteps: true,
    showcasePhase: 'idle' as ShowcasePhase,

    soloHashRate: 3,
    isMaxSpeed: false,
    difficultyBits,
    autoRetarget: true,
    retargetInterval: 5,
    targetBlockTimeSec: 8,

    initialSubsidyBtc,
    halvingInterval,
    mempoolCongestion,
    maxBlockTxCount,

    blocks: [genesis],
    mempool,
    template,
    selectedBlockId: null as string | null,
    selectedMerkleLeafIndex: 0 as number | null,

    pipelineStage: 'mempool' as PipelineStage,
    merkleAnimatedLevel: 0,
    extraNonceRolloverFlash: false,

    totalHashesComputed: genesis.attempts,
    totalRevenueBtc: 0,
    currentNetworkHashRate: 0,
    activeSimTimeSec: 0,
    lastRetargetEvent: null as RetargetEvent | null,
    telemetry: [] as TelemetryPoint[],

    p2p: {
      active: false,
      blockHeight: 0,
      blockHash: genesis.hash,
      miningTimeSec: 0.01,
      avgVerifyMs: genesis.verifyTimeMs,
      startedAtMs: 0,
      nodes: DEFAULT_P2P_NODES.map((n) => ({
        ...n,
        status: 'verified' as const,
        verifyMs: genesis.verifyTimeMs,
      })),
      edges: DEFAULT_P2P_EDGES,
      packets: P2P_DELIVERY_HOPS.map((h) => ({
        id: h.id,
        fromIdx: h.fromIdx,
        toIdx: h.toIdx,
        progress: 1,
        inFlight: false,
        arrived: true,
      })),
      verifiedCount: DEFAULT_P2P_NODES.length,
    },
  };
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  ...buildInitialState(),

  setTheme: (theme, persist = true) => {
    if (persist && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // ignore
      }
    }
    set({ theme });
  },

  toggleTheme: () => {
    get().setTheme(get().theme === 'dark' ? 'light' : 'dark', true);
  },

  setRunning: (running) =>
    set((s) => {
      const nextMode = running && s.mode === 'step' ? 'slow-mo' : s.mode;
      if (!running) {
        return { isRunning: false, runUntilFound: false, showcasePhase: 'idle' };
      }

      // If currently on Analytics tab, mine cleanly in background without stealing tab
      if (s.activeTab === 'analytics') {
        return {
          isRunning: true,
          runUntilFound: false,
          foundBlockWinningSnapshot: null,
          mode: nextMode,
          autoFollowSteps: false,
          showcasePhase: 'mining',
          merkleAnimatedLevel: 99,
        };
      }

      // Auto-Run ALWAYS shows every step from the current or first stage
      const startPhase: ShowcasePhase =
        s.activeTab === 'merkle'
          ? 'merkle'
          : s.activeTab === 'header'
          ? 'header'
          : s.activeTab === 'pow'
          ? 'mining'
          : 'mempool';

      return {
        isRunning: true,
        runUntilFound: false,
        foundBlockWinningSnapshot: null,
        mode: nextMode,
        autoFollowSteps: true,
        showcasePhase: startPhase,
        activeTab: startPhase === 'mining' ? 'pow' : startPhase,
        pipelineStage:
          startPhase === 'mining'
            ? 'pow-round2'
            : startPhase === 'mempool'
            ? 'mempool'
            : startPhase === 'merkle'
            ? 'merkle'
            : 'header',
        merkleAnimatedLevel: startPhase === 'merkle' && nextMode === 'slow-mo' ? 0 : 99,
      };
    }),

  toggleRunning: () => {
    get().setRunning(!get().isRunning);
  },

  startRunUntilFound: () =>
    set((s) => {
      const expected = expectedHashesForDifficulty(s.difficultyBits);
      const idealRate = Math.max(25, Math.min(12000, Math.round(expected / 2.0)));
      return {
        isRunning: true,
        runUntilFound: true,
        runUntilFoundRate: idealRate,
        foundBlockWinningSnapshot: null,
        mode: idealRate > 25 ? 'turbo' : 'slow-mo',
        activeTab: 'pow',
        pipelineStage: 'pow-round2',
        showcasePhase: 'mining',
        merkleAnimatedLevel: 99,
      };
    }),

  stopRunUntilFound: () =>
    set({
      isRunning: false,
      runUntilFound: false,
      showcasePhase: 'idle',
      mode: 'step',
      pipelineStage: 'target-check',
    }),

  setMode: (mode) =>
    set((s) => {
      if (mode === 'step') {
        return {
          mode: 'step',
          isRunning: false,
          runUntilFound: false,
          autoFollowSteps: true,
          showcasePhase: 'idle',
          currentNetworkHashRate: 0,
        };
      }
      if (mode === 'slow-mo') {
        return {
          mode: 'slow-mo',
          merkleAnimatedLevel: s.activeTab === 'merkle' ? 0 : 99,
          pipelineStage: s.isRunning ? s.pipelineStage : 'pow-round1',
          showcasePhase: s.isRunning
            ? s.autoFollowSteps && s.showcasePhase === 'idle'
              ? 'mempool'
              : s.showcasePhase
            : 'idle',
        };
      }
      return {
        mode: 'turbo',
        merkleAnimatedLevel: 99,
        pipelineStage: s.isRunning ? s.pipelineStage : 'pow-round1',
        showcasePhase: s.isRunning
          ? s.autoFollowSteps && s.showcasePhase === 'idle'
            ? 'mempool'
            : s.showcasePhase
          : 'idle',
      };
    }),

  setActiveTab: (activeTab, manual = true) =>
    set((s) => {
      const stageForTab: Record<CenterTab, PipelineStage> = {
        mempool: 'mempool',
        merkle: 'merkle',
        header: 'header',
        pow: 'pow-round1',
        p2p: 'p2p-propagate',
        blockchain: 'blockchain-append',
        analytics: s.pipelineStage,
      };
      return {
        activeTab,
        pipelineStage: stageForTab[activeTab],
        merkleAnimatedLevel:
          activeTab === 'merkle' && s.mode === 'step' ? s.merkleAnimatedLevel : 99,
        autoFollowSteps: manual && s.isRunning ? false : s.autoFollowSteps,
        showcasePhase: manual && s.isRunning ? 'mining' : s.showcasePhase,
        // Replay P2P broadcast animation cleanly whenever user switches directly to Stage 5
        p2p: activeTab === 'p2p' ? createFreshP2PWave(s.p2p) : s.p2p,
      };
    }),

  setAutoFollowSteps: (autoFollowSteps) =>
    set((s) => ({
      autoFollowSteps,
      showcasePhase:
        autoFollowSteps && s.isRunning
          ? 'mempool'
          : s.isRunning
          ? 'mining'
          : 'idle',
      activeTab:
        autoFollowSteps && s.isRunning ? 'mempool' : s.activeTab,
    })),

  setShowcasePhase: (showcasePhase) =>
    set((s) => {
      if (showcasePhase === 'mempool') {
        return {
          showcasePhase,
          activeTab: 'mempool',
          pipelineStage: 'mempool',
          foundBlockWinningSnapshot: null,
          merkleAnimatedLevel: 0,
        };
      }
      if (showcasePhase === 'merkle') {
        return {
          showcasePhase,
          activeTab: 'merkle',
          pipelineStage: 'merkle',
          merkleAnimatedLevel: s.mode === 'slow-mo' ? 0 : 99,
        };
      }
      if (showcasePhase === 'header') {
        return {
          showcasePhase,
          activeTab: 'header',
          pipelineStage: 'header',
          merkleAnimatedLevel: 99,
        };
      }
      if (showcasePhase === 'mining') {
        return {
          showcasePhase,
          activeTab: 'pow',
          pipelineStage: 'pow-round2',
          foundBlockWinningSnapshot: null,
          merkleAnimatedLevel: 99,
        };
      }
      if (showcasePhase === 'block-found') {
        return {
          showcasePhase,
          activeTab: 'pow',
          pipelineStage: 'block-found',
        };
      }
      if (showcasePhase === 'p2p') {
        return {
          showcasePhase,
          activeTab: 'p2p',
          pipelineStage: 'p2p-propagate',
          foundBlockWinningSnapshot: null,
          p2p: createFreshP2PWave(s.p2p),
        };
      }
      if (showcasePhase === 'blockchain') {
        return {
          showcasePhase,
          activeTab: 'blockchain',
          pipelineStage: 'blockchain-append',
        };
      }
      return { showcasePhase, activeTab: s.activeTab };
    }),

  advanceShowcaseMerkleLevel: () => {
    const s = get();
    const maxLvl = Math.max(0, s.template.merkleTree.levels.length - 1);
    if (s.merkleAnimatedLevel < maxLvl) {
      set({ merkleAnimatedLevel: s.merkleAnimatedLevel + 1 });
      return true;
    }
    return false;
  },

  setControlsOpen: (controlsOpen) => set({ controlsOpen }),

  // Completely independent of Execution Speed Mode (Step / Slow-Mo / Turbo)
  setSoloHashRate: (rate, isMax = false) =>
    set({
      soloHashRate: Math.max(1, Math.round(rate)),
      isMaxSpeed: isMax,
    }),

  setDifficultyBits: (bits) =>
    set((s) => {
      const clamped = Math.round(Math.max(4, Math.min(24, bits)) * 20) / 20;
      const header = createCandidateHeader({
        prevBlockHash: s.template.header.prevBlockHash,
        merkleRoot: s.template.header.merkleRoot,
        difficultyBits: clamped,
        timestamp: s.template.header.timestamp,
        nonce: s.template.header.nonce,
        extraNonce: s.template.header.extraNonce,
      });
      return { difficultyBits: clamped, template: { ...s.template, header } };
    }),

  setAutoRetarget: (autoRetarget) => set({ autoRetarget }),
  setRetargetInterval: (retargetInterval) => set({ retargetInterval }),
  setTargetBlockTimeSec: (targetBlockTimeSec) => set({ targetBlockTimeSec }),

  setHalvingInterval: (halvingInterval) =>
    set((s) => ({
      halvingInterval,
      template: buildCandidateTemplate({
        parent: s.blocks[s.blocks.length - 1],
        mempool: s.mempool,
        maxBlockTxCount: s.maxBlockTxCount,
        difficultyBits: s.difficultyBits,
        initialSubsidyBtc: s.initialSubsidyBtc,
        halvingInterval,
        simSec: s.activeSimTimeSec,
      }),
    })),

  setMempoolCongestion: (mempoolCongestion) =>
    set((s) => {
      const extra = Array.from({ length: 5 }, () =>
        generateMockTransaction(mempoolCongestion)
      );
      const mempool = [...extra, ...s.mempool]
        .slice(0, 22)
        .sort((a, b) => b.feeRateSatPerVb - a.feeRateSatPerVb);
      return { mempoolCongestion, mempool };
    }),

  setMaxBlockTxCount: (maxBlockTxCount) =>
    set((s) => {
      const clamped = Math.max(2, Math.min(8, maxBlockTxCount));
      return {
        maxBlockTxCount: clamped,
        template: buildCandidateTemplate({
          parent: s.blocks[s.blocks.length - 1],
          mempool: s.mempool,
          maxBlockTxCount: clamped,
          difficultyBits: s.difficultyBits,
          initialSubsidyBtc: s.initialSubsidyBtc,
          halvingInterval: s.halvingInterval,
          simSec: s.activeSimTimeSec,
        }),
      };
    }),

  setSelectedBlockId: (selectedBlockId) => set({ selectedBlockId }),
  setSelectedMerkleLeafIndex: (selectedMerkleLeafIndex) =>
    set({ selectedMerkleLeafIndex }),

  spawnMempoolTransaction: () =>
    set((s) => {
      if (s.mempool.length >= 24) return s;
      const tx = generateMockTransaction(s.mempoolCongestion);
      return {
        mempool: [...s.mempool, tx].sort((a, b) => b.feeRateSatPerVb - a.feeRateSatPerVb),
      };
    }),

  advanceSimClock: (deltaSec) =>
    set((s) => ({ activeSimTimeSec: s.activeSimTimeSec + deltaSec })),

  replayP2PBroadcast: () =>
    set((s) => ({
      p2p: createFreshP2PWave(s.p2p),
    })),

  tickP2PPropagation: (nowMs) =>
    set((s) => {
      if (!s.p2p.active) return s;
      const { introMs, baseTravelMs, verifyMs } = getP2PTiming(s.mode);
      const elapsed = nowMs - s.p2p.startedAtMs;

      // Deterministically compute exact depart / arrival / verified timestamps per node
      // in topological hop order so NO node begins verifying before a packet physically arrives!
      const verifiedAt: number[] = new Array(s.p2p.nodes.length).fill(Infinity);
      const arrivedAt: number[] = new Array(s.p2p.nodes.length).fill(Infinity);
      const startedReceivingAt: number[] = new Array(s.p2p.nodes.length).fill(Infinity);

      // Origin node (0) starts verified at t = 0 and dispatches Hop 1 at t = introMs
      verifiedAt[0] = 0;
      arrivedAt[0] = 0;
      startedReceivingAt[0] = 0;

      const packets: P2PPacket[] = P2P_DELIVERY_HOPS.map((hop) => {
        const departMs = hop.fromIdx === 0 ? introMs : verifiedAt[hop.fromIdx];
        const travelMs = baseTravelMs * hop.travelFactor;
        const arriveMs = departMs + travelMs;

        if (departMs < startedReceivingAt[hop.toIdx]) {
          startedReceivingAt[hop.toIdx] = departMs;
        }
        if (arriveMs < arrivedAt[hop.toIdx]) {
          arrivedAt[hop.toIdx] = arriveMs;
          verifiedAt[hop.toIdx] = arriveMs + verifyMs;
        }

        const rawProg = (elapsed - departMs) / travelMs;
        const progress = Math.max(0, Math.min(1, rawProg));
        return {
          id: hop.id,
          fromIdx: hop.fromIdx,
          toIdx: hop.toIdx,
          progress,
          inFlight: elapsed >= departMs && elapsed < arriveMs,
          arrived: elapsed >= arriveMs,
        };
      });

      let verifiedCount = 0;
      const nodes: P2PNode[] = s.p2p.nodes.map((node, idx) => {
        if (node.isOrigin || elapsed >= verifiedAt[idx]) {
          verifiedCount++;
          return { ...node, status: 'verified' };
        }
        if (elapsed >= arrivedAt[idx]) {
          return { ...node, status: 'verifying' };
        }
        if (elapsed >= startedReceivingAt[idx]) {
          return { ...node, status: 'receiving' };
        }
        return { ...node, status: 'idle' };
      });

      const allVerified = verifiedCount === nodes.length;
      return {
        p2p: {
          ...s.p2p,
          nodes,
          packets,
          verifiedCount,
          active: !allVerified,
        },
      };
    }),

  stepNextOperation: () => {
    const s = get();
    const tpl = s.template;
    const maxMerkleLevel = Math.max(0, tpl.merkleTree.levels.length - 1);

    switch (s.pipelineStage) {
      case 'mempool': {
        const freshTemplate = buildCandidateTemplate({
          parent: s.blocks[s.blocks.length - 1],
          mempool: s.mempool,
          maxBlockTxCount: s.maxBlockTxCount,
          difficultyBits: s.difficultyBits,
          initialSubsidyBtc: s.initialSubsidyBtc,
          halvingInterval: s.halvingInterval,
          simSec: s.activeSimTimeSec,
        });
        set({
          template: freshTemplate,
          pipelineStage: 'merkle',
          activeTab: 'merkle',
          merkleAnimatedLevel: 0,
        });
        break;
      }

      case 'merkle': {
        if (s.merkleAnimatedLevel < maxMerkleLevel) {
          set({ merkleAnimatedLevel: s.merkleAnimatedLevel + 1, activeTab: 'merkle' });
        } else {
          set({ pipelineStage: 'header', activeTab: 'header' });
        }
        break;
      }

      case 'header': {
        const header = { ...tpl.header, timestamp: Math.floor(Date.now() / 1000) };
        const res = hashBlockHeader(header);
        set({
          template: { ...tpl, header, round1Hex: res.round1Hex },
          pipelineStage: 'pow-round1',
          activeTab: 'pow',
        });
        break;
      }

      case 'pow-round1': {
        const res = hashBlockHeader(tpl.header);
        set({
          template: {
            ...tpl,
            round1Hex: res.round1Hex,
            prevHashHex: tpl.lastHashHex,
            lastHashHex: res.hashHex,
            attempts: tpl.attempts + 1,
          },
          totalHashesComputed: s.totalHashesComputed + 1,
          pipelineStage: 'pow-round2',
          activeTab: 'pow',
        });
        break;
      }

      case 'pow-round2': {
        set({ pipelineStage: 'target-check', activeTab: 'pow' });
        break;
      }

      case 'target-check': {
        if (hashHexMeetsTarget(tpl.lastHashHex, tpl.header.targetHex)) {
          get().handleWorkerBlockFound({
            parentBlockId: tpl.parentBlockId,
            height: tpl.height,
            header: tpl.header,
            round1Hex: tpl.round1Hex,
            hashHex: tpl.lastHashHex,
            prevHashHex: tpl.prevHashHex,
            attempts: Math.max(1, tpl.attempts),
          });
          set({ pipelineStage: 'p2p-propagate', activeTab: 'p2p' });
        } else {
          if (tpl.header.nonce === 0xffffffff) {
            get().handleWorkerExtraNonceRollover();
            set({ pipelineStage: 'merkle', activeTab: 'merkle', merkleAnimatedLevel: 0 });
            return;
          }
          const nextHeader = {
            ...tpl.header,
            nonce: (tpl.header.nonce + 1) >>> 0,
            timestamp: Math.floor(Date.now() / 1000),
          };
          const res = hashBlockHeader(nextHeader);
          set({
            template: { ...tpl, header: nextHeader, round1Hex: res.round1Hex },
            pipelineStage: 'pow-round1',
            activeTab: 'pow',
          });
        }
        break;
      }

      case 'block-found': {
        set({
          foundBlockWinningSnapshot: null,
          pipelineStage: 'p2p-propagate',
          activeTab: 'p2p',
          p2p: createFreshP2PWave(s.p2p),
        });
        break;
      }

      case 'p2p-propagate': {
        set({ pipelineStage: 'blockchain-append', activeTab: 'blockchain' });
        break;
      }

      case 'blockchain-append': {
        set({
          foundBlockWinningSnapshot: null,
          pipelineStage: 'mempool',
          activeTab: 'mempool',
          merkleAnimatedLevel: 0,
        });
        break;
      }
    }
  },

  stepPrevStage: () => {
    const order: CenterTab[] = ['mempool', 'merkle', 'header', 'pow', 'p2p', 'blockchain'];
    const idx = order.indexOf(get().activeTab);
    get().setActiveTab(idx > 0 ? order[idx - 1] : 'mempool', false);
  },

  hashPlusOneNonce: () => {
    const s = get();
    const tpl = s.template;

    if (tpl.header.nonce === 0xffffffff) {
      get().handleWorkerExtraNonceRollover();
      return;
    }

    const nextNonce =
      tpl.attempts === 0 ? tpl.header.nonce : (tpl.header.nonce + 1) >>> 0;
    const nextHeader: BlockHeader = {
      ...tpl.header,
      nonce: nextNonce,
      timestamp: Math.floor(Date.now() / 1000),
    };
    const res = hashBlockHeader(nextHeader);
    const nextAttempts = tpl.attempts + 1;

    set({
      template: {
        ...tpl,
        header: nextHeader,
        round1Hex: res.round1Hex,
        prevHashHex: tpl.lastHashHex,
        lastHashHex: res.hashHex,
        attempts: nextAttempts,
      },
      totalHashesComputed: s.totalHashesComputed + 1,
      merkleAnimatedLevel: 99,
      pipelineStage: 'target-check',
      activeTab: 'pow',
      foundBlockWinningSnapshot: null,
    });

    if (hashHexMeetsTarget(res.hashHex, nextHeader.targetHex)) {
      get().handleWorkerBlockFound({
        parentBlockId: tpl.parentBlockId,
        height: tpl.height,
        header: nextHeader,
        round1Hex: res.round1Hex,
        hashHex: res.hashHex,
        prevHashHex: tpl.lastHashHex,
        attempts: nextAttempts,
      });
    }
  },

  triggerExtraNonceRolloverTest: () =>
    set((s) => ({
      template: {
        ...s.template,
        header: { ...s.template.header, nonce: 0xfffffffc },
      },
    })),

  getWorkerJob: () => {
    const s = get();
    return {
      header: s.template.header,
      parentBlockId: s.template.parentBlockId,
      height: s.template.height,
      hashRate: s.runUntilFound ? s.runUntilFoundRate : s.soloHashRate,
      attemptsSoFar: s.template.attempts,
    };
  },

  applyWorkerSnapshot: (sn) =>
    set((s) => ({
      template: {
        ...s.template,
        header: { ...s.template.header, nonce: sn.nonce, timestamp: sn.timestamp },
        round1Hex: sn.round1Hex,
        lastHashHex: sn.hashHex,
        prevHashHex: sn.prevHashHex,
        attempts: sn.totalAttemptsForBlock,
      },
      currentNetworkHashRate: sn.measuredHashRate,
      totalHashesComputed: s.totalHashesComputed + sn.attemptsDelta,
      pipelineStage: 'pow-round2',
    })),

  handleWorkerExtraNonceRollover: () =>
    set((s) => {
      const parent = s.blocks[s.blocks.length - 1];
      const fresh = buildCandidateTemplate({
        parent,
        mempool: s.mempool,
        maxBlockTxCount: s.maxBlockTxCount,
        difficultyBits: s.difficultyBits,
        initialSubsidyBtc: s.initialSubsidyBtc,
        halvingInterval: s.halvingInterval,
        extraNonce: s.template.header.extraNonce + 1,
        startNonce: 0,
        simSec: s.template.startedAtSimSec,
      });
      return {
        template: { ...fresh, attempts: s.template.attempts },
        extraNonceRolloverFlash: true,
      };
    }),

  handleWorkerBlockFound: (payload) => {
    const s = get();
    const tip = s.blocks[s.blocks.length - 1];
    if (tip.id !== payload.parentBlockId) return;

    const verify = verifyBlockCrypto({
      header: payload.header,
      transactions: s.template.transactions,
    });
    if (!verify.valid) return;

    const blockTimeSec = Math.max(
      0.08,
      Number((s.activeSimTimeSec - s.template.startedAtSimSec).toFixed(2))
    );
    const totalRewardBtc = Number(
      (s.template.subsidyBtc + s.template.totalFeesBtc).toFixed(8)
    );

    const newBlock: MinedBlock = {
      id: `blk-${payload.height}-${blockIdCounter++}`,
      height: payload.height,
      header: payload.header,
      hash: payload.hashHex,
      round1Hash: payload.round1Hex,
      transactions: s.template.transactions,
      merkleTree: s.template.merkleTree,
      subsidyBtc: s.template.subsidyBtc,
      feesBtc: s.template.totalFeesBtc,
      totalRewardBtc,
      attempts: payload.attempts,
      expectedAttempts: expectedHashesForDifficulty(payload.header.difficultyBits),
      miningTimeSec: blockTimeSec,
      minedAtSimSec: s.activeSimTimeSec,
      verifyTimeMs: verify.verifyMs,
    };

    const nextBlocks = [...s.blocks, newBlock];

    // Remove confirmed non-coinbase TXs from mempool & replenish
    const confirmedUids = new Set(
      newBlock.transactions.filter((t) => !t.isCoinbase).map((t) => t.uid)
    );
    let nextMempool = s.mempool.filter((tx) => !confirmedUids.has(tx.uid));
    while (nextMempool.length < 14) {
      nextMempool.push(generateMockTransaction(s.mempoolCongestion));
    }
    nextMempool = nextMempool.sort((a, b) => b.feeRateSatPerVb - a.feeRateSatPerVb);

    // Auto-difficulty retargeting at epoch boundary
    let nextDifficultyBits = s.difficultyBits;
    let nextLastRetarget = s.lastRetargetEvent;
    if (s.autoRetarget && newBlock.height > 0 && newBlock.height % s.retargetInterval === 0) {
      const epochStart =
        nextBlocks[Math.max(0, nextBlocks.length - 1 - s.retargetInterval)];
      const actualEpochTimeSec = Math.max(
        0.2,
        newBlock.minedAtSimSec - epochStart.minedAtSimSec
      );
      const expectedEpochTimeSec = s.targetBlockTimeSec * s.retargetInterval;
      const calc = calculateRetargetedDifficulty(
        s.difficultyBits,
        expectedEpochTimeSec,
        actualEpochTimeSec
      );
      nextDifficultyBits = calc.newDifficultyBits;
      nextLastRetarget = {
        height: newBlock.height,
        oldDifficultyBits: calc.oldDifficultyBits,
        newDifficultyBits: calc.newDifficultyBits,
        expectedEpochTimeSec,
        actualEpochTimeSec,
        clampedRatio: calc.clampedRatio,
        wasClamped: calc.wasClamped,
      };
    }

    const nextTemplate = buildCandidateTemplate({
      parent: newBlock,
      mempool: nextMempool,
      maxBlockTxCount: s.maxBlockTxCount,
      difficultyBits: nextDifficultyBits,
      initialSubsidyBtc: s.initialSubsidyBtc,
      halvingInterval: s.halvingInterval,
      simSec: s.activeSimTimeSec,
    });

    const nextTelemetry: TelemetryPoint[] = [
      ...s.telemetry,
      {
        height: newBlock.height,
        blockTimeSec,
        targetTimeSec: s.targetBlockTimeSec,
        difficultyBits: newBlock.header.difficultyBits,
        networkHashRate: Math.round(
          s.currentNetworkHashRate > 0 ? s.currentNetworkHashRate : s.soloHashRate
        ),
        attempts: newBlock.attempts,
        expectedAttempts: Math.round(newBlock.expectedAttempts),
      },
    ].slice(-40);

    const nextP2P = createFreshP2PWave(s.p2p, {
      blockHeight: newBlock.height,
      blockHash: newBlock.hash,
      miningTimeSec: blockTimeSec,
      avgVerifyMs: newBlock.verifyTimeMs,
    });

    const hitRunUntilFound = s.runUntilFound;
    const isAutoShowcase = !hitRunUntilFound && s.isRunning && s.autoFollowSteps;
    const shouldHoldWinner = hitRunUntilFound || isAutoShowcase;
    const shouldJumpStepP2P = !hitRunUntilFound && !s.isRunning && s.mode === 'step';

    const winningSnapshot: WinningHashSnapshot | null = shouldHoldWinner
      ? {
          height: newBlock.height,
          nonce: payload.header.nonce,
          extraNonce: payload.header.extraNonce,
          round1Hex: payload.round1Hex,
          hashHex: payload.hashHex,
          prevHashHex: payload.prevHashHex,
          targetHex: payload.header.targetHex,
          difficultyBits: payload.header.difficultyBits,
          attempts: payload.attempts,
          miningTimeSec: blockTimeSec,
        }
      : null;

    set({
      blocks: nextBlocks,
      mempool: nextMempool,
      template: nextTemplate,
      difficultyBits: nextDifficultyBits,
      lastRetargetEvent: nextLastRetarget,
      telemetry: nextTelemetry,
      totalRevenueBtc: Number((s.totalRevenueBtc + totalRewardBtc).toFixed(6)),
      extraNonceRolloverFlash: false,
      p2p: nextP2P,
      isRunning: hitRunUntilFound ? false : s.isRunning,
      runUntilFound: hitRunUntilFound ? false : s.runUntilFound,
      mode: hitRunUntilFound ? 'step' : s.mode,
      foundBlockWinningSnapshot: winningSnapshot,
      activeTab: shouldHoldWinner
        ? 'pow'
        : shouldJumpStepP2P
        ? 'p2p'
        : s.activeTab,
      pipelineStage: shouldHoldWinner
        ? 'block-found'
        : shouldJumpStepP2P
        ? 'p2p-propagate'
        : s.pipelineStage,
      showcasePhase: hitRunUntilFound
        ? 'idle'
        : isAutoShowcase
        ? 'block-found'
        : s.showcasePhase,
    });
  },

  resetSimulation: () => {
    set(buildInitialState(get().theme));
  },
}));
