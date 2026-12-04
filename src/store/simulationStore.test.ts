import { beforeEach, describe, expect, it } from 'vitest';
import {
  FastHeaderHasher,
  computeBitDiff,
  difficultyBitsToTargetBytes,
  hashBytesMeetsTarget,
  serializeBlockHeader,
} from '../crypto';
import {
  computeSubsidyForHeight,
  useSimulationStore,
  verifyBlockCrypto,
} from './simulationStore';

function solveCurrentTemplateAndSubmit(simSecAdvance = 1.5) {
  const store = useSimulationStore.getState();
  store.advanceSimClock(simSecAdvance);

  const tpl = useSimulationStore.getState().template;
  const hasher = new FastHeaderHasher();
  hasher.loadHeader(serializeBlockHeader(tpl.header));
  const targetBytes = difficultyBitsToTargetBytes(tpl.header.difficultyBits);

  let nonce = tpl.header.nonce;
  let attempts = 0;
  let prevHash = tpl.lastHashHex;
  while (attempts < 2_000_000) {
    hasher.hashWithNonce(nonce, tpl.header.timestamp);
    attempts++;
    if (hashBytesMeetsTarget(hasher.displayBytes, targetBytes)) {
      const hashHex = hasher.getHashHex();
      const round1Hex = hasher.getRound1Hex();
      useSimulationStore.getState().handleWorkerBlockFound({
        parentBlockId: tpl.parentBlockId,
        height: tpl.height,
        header: { ...tpl.header, nonce },
        round1Hex,
        hashHex,
        prevHashHex: prevHash,
        attempts,
      });
      return { hashHex, attempts, nonce };
    }
    prevHash = hasher.getHashHex();
    nonce = (nonce + 1) >>> 0;
  }
  throw new Error('Failed to solve block within attempt cap');
}

describe('Bitcoin Mining Simulation Store', () => {
  beforeEach(() => {
    useSimulationStore.getState().resetSimulation();
  });

  it('initializes with a cryptographically valid Genesis Block #0 and distraction-free defaults', () => {
    const s = useSimulationStore.getState();
    expect(s.blocks).toHaveLength(1);
    expect(s.activeTab).toBe('mempool');
    expect(s.controlsOpen).toBe(false);

    const genesis = s.blocks[0];
    expect(genesis.height).toBe(0);
    const verified = verifyBlockCrypto(genesis);
    expect(verified.valid).toBe(true);
    expect(verified.hashHex).toBe(genesis.hash);
  });

  it('advances single-screen stages smoothly in Step-by-Step mode and computes Avalanche Bit-Diff', () => {
    expect(useSimulationStore.getState().activeTab).toBe('mempool');

    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().activeTab).toBe('merkle');

    let guard = 0;
    while (useSimulationStore.getState().pipelineStage === 'merkle' && guard++ < 10) {
      useSimulationStore.getState().stepNextOperation();
    }
    expect(useSimulationStore.getState().activeTab).toBe('header');

    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().activeTab).toBe('pow');
    expect(useSimulationStore.getState().pipelineStage).toBe('pow-round1');

    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().pipelineStage).toBe('pow-round2');

    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().pipelineStage).toBe('target-check');

    // +1 Nonce computes real Double SHA-256 and flips ~50% of bits
    useSimulationStore.getState().hashPlusOneNonce();
    useSimulationStore.getState().hashPlusOneNonce();
    const tpl = useSimulationStore.getState().template;
    expect(tpl.lastHashHex).not.toBe(tpl.prevHashHex);
    const diff = computeBitDiff(tpl.prevHashHex, tpl.lastHashHex);
    expect(diff.flippedCount).toBeGreaterThan(70);
    expect(diff.flippedCount).toBeLessThan(190);
  });

  it('runs Proof-of-Work until a valid block is found, freezes on winning hash, then advances P2P → Blockchain', () => {
    useSimulationStore.getState().setDifficultyBits(7.0);
    useSimulationStore.getState().startRunUntilFound();
    expect(useSimulationStore.getState().runUntilFound).toBe(true);
    expect(useSimulationStore.getState().isRunning).toBe(true);
    expect(useSimulationStore.getState().activeTab).toBe('pow');

    solveCurrentTemplateAndSubmit(1.2);
    const afterWin = useSimulationStore.getState();
    expect(afterWin.isRunning).toBe(false);
    expect(afterWin.runUntilFound).toBe(false);
    expect(afterWin.activeTab).toBe('pow');
    expect(afterWin.pipelineStage).toBe('block-found');
    expect(afterWin.foundBlockWinningSnapshot).not.toBeNull();
    expect(afterWin.blocks).toHaveLength(2);

    // Next Step -> P2P Broadcast -> Blockchain -> Mempool
    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().activeTab).toBe('p2p');
    expect(useSimulationStore.getState().foundBlockWinningSnapshot).toBeNull();

    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().activeTab).toBe('blockchain');

    useSimulationStore.getState().stepNextOperation();
    expect(useSimulationStore.getState().activeTab).toBe('mempool');
  });

  it('walks through every step in Auto-Run including Slow-Mo Merkle level progression and winner hold', () => {
    useSimulationStore.getState().setDifficultyBits(7.0);
    useSimulationStore.getState().setRunning(true);

    let s = useSimulationStore.getState();
    expect(s.isRunning).toBe(true);
    expect(s.mode).toBe('slow-mo');
    expect(s.autoFollowSteps).toBe(true);
    expect(s.showcasePhase).toBe('mempool');
    expect(s.activeTab).toBe('mempool');

    // Step through Slow-Mo Merkle levels -> Header -> Mining
    s.setShowcasePhase('merkle');
    expect(useSimulationStore.getState().activeTab).toBe('merkle');
    expect(useSimulationStore.getState().merkleAnimatedLevel).toBe(0);
    while (useSimulationStore.getState().advanceShowcaseMerkleLevel()) {
      // advance through every level
    }
    useSimulationStore.getState().setShowcasePhase('header');
    expect(useSimulationStore.getState().activeTab).toBe('header');

    useSimulationStore.getState().setShowcasePhase('mining');
    expect(useSimulationStore.getState().activeTab).toBe('pow');

    // Solving a block during Auto-Run holds cleanly on winning hash ('block-found') before P2P -> Blockchain
    solveCurrentTemplateAndSubmit(1.2);
    s = useSimulationStore.getState();
    expect(s.showcasePhase).toBe('block-found');
    expect(s.activeTab).toBe('pow');
    expect(s.foundBlockWinningSnapshot).not.toBeNull();

    s.setShowcasePhase('p2p');
    expect(useSimulationStore.getState().activeTab).toBe('p2p');
    expect(useSimulationStore.getState().foundBlockWinningSnapshot).toBeNull();

    useSimulationStore.getState().setShowcasePhase('blockchain');
    expect(useSimulationStore.getState().activeTab).toBe('blockchain');
  });

  it('keeps Miner Hash Rate and Execution Speed Mode completely independent', () => {
    const store = useSimulationStore.getState();
    store.setMode('slow-mo');
    store.setSoloHashRate(5000, false);
    expect(useSimulationStore.getState().mode).toBe('slow-mo');
    expect(useSimulationStore.getState().soloHashRate).toBe(5000);

    store.setSoloHashRate(100000, true);
    expect(useSimulationStore.getState().mode).toBe('slow-mo');
    expect(useSimulationStore.getState().isMaxSpeed).toBe(true);

    store.setMode('turbo');
    expect(useSimulationStore.getState().isMaxSpeed).toBe(true);
    expect(useSimulationStore.getState().soloHashRate).toBe(100000);

    store.setSoloHashRate(2, false);
    expect(useSimulationStore.getState().mode).toBe('turbo');
    expect(useSimulationStore.getState().soloHashRate).toBe(2);

    store.setMode('slow-mo');
    expect(useSimulationStore.getState().soloHashRate).toBe(2);
  });

  it('synchronizes P2P packets hop-by-hop so nodes wait until packets physically reach them', () => {
    useSimulationStore.getState().setMode('step');
    useSimulationStore.getState().setActiveTab('p2p', true);

    let p2p = useSimulationStore.getState().p2p;
    expect(p2p.active).toBe(true);
    expect(p2p.verifiedCount).toBe(1);
    const start = p2p.startedAtMs;

    // Mid-flight during Hop 1 (step timing: intro=280, travel~650 -> at +550ms packet is halfway)
    useSimulationStore.getState().tickP2PPropagation(start + 550);
    p2p = useSimulationStore.getState().p2p;
    const hop1Pkt = p2p.packets.find((p) => p.fromIdx === 0 && p.toIdx === 1)!;
    const hop2Pkt = p2p.packets.find((p) => p.fromIdx === 1 && p.toIdx === 5)!;
    expect(hop1Pkt.inFlight).toBe(true);
    expect(hop1Pkt.progress).toBeGreaterThan(0);
    expect(hop1Pkt.progress).toBeLessThan(1);
    // Node 1 must NOT verify before packet arrives, and Hop 2 must NOT depart yet
    expect(p2p.nodes[1].status).toBe('receiving');
    expect(hop2Pkt.inFlight).toBe(false);
    expect(hop2Pkt.progress).toBe(0);

    // After Hop 1 arrives at Node 1 (280 + 650*0.92 = 878ms) -> Node 1 verifies (878..1258ms)
    useSimulationStore.getState().tickP2PPropagation(start + 960);
    p2p = useSimulationStore.getState().p2p;
    expect(p2p.nodes[1].status).toBe('verifying');

    // After all 3 hops finish (~3600ms in step mode), all 8/8 nodes are verified and active turns false
    useSimulationStore.getState().tickP2PPropagation(start + 4500);
    p2p = useSimulationStore.getState().p2p;
    expect(p2p.verifiedCount).toBe(8);
    expect(p2p.active).toBe(false);
  });

  it('handles 32-bit Nonce exhaustion by rolling over ExtraNonce & mutating Merkle Root', () => {
    const origMerkle = useSimulationStore.getState().template.header.merkleRoot;
    useSimulationStore.getState().triggerExtraNonceRolloverTest();
    expect(useSimulationStore.getState().template.header.nonce).toBe(0xfffffffc);

    for (let i = 0; i < 6; i++) {
      useSimulationStore.getState().hashPlusOneNonce();
    }
    const updated = useSimulationStore.getState().template;
    expect(updated.header.extraNonce).toBeGreaterThanOrEqual(1);
    expect(updated.header.merkleRoot).not.toBe(origMerkle);
  });

  it('automatically adjusts difficulty at retargeting epoch boundaries', () => {
    useSimulationStore.getState().setDifficultyBits(7.0);
    useSimulationStore.getState().setRetargetInterval(5);
    useSimulationStore.getState().setTargetBlockTimeSec(8);
    useSimulationStore.getState().setAutoRetarget(true);

    // Mine 5 fast blocks (1s each vs 8s target -> difficulty increases)
    for (let h = 1; h <= 5; h++) {
      solveCurrentTemplateAndSubmit(1.0);
    }

    const s = useSimulationStore.getState();
    expect(s.lastRetargetEvent?.height).toBe(5);
    expect(s.difficultyBits).toBeGreaterThan(7.0);
  });

  it('halves block subsidy accurately across halving intervals and preserves theme on reset', () => {
    expect(computeSubsidyForHeight(1, 3.125, 10)).toBe(3.125);
    expect(computeSubsidyForHeight(10, 3.125, 10)).toBe(1.5625);
    expect(computeSubsidyForHeight(20, 3.125, 10)).toBe(0.78125);

    useSimulationStore.getState().setTheme('dark');
    expect(useSimulationStore.getState().theme).toBe('dark');
    useSimulationStore.getState().resetSimulation();
    expect(useSimulationStore.getState().theme).toBe('dark');
    useSimulationStore.getState().toggleTheme();
    expect(useSimulationStore.getState().theme).toBe('light');
  });
});
