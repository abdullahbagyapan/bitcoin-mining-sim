/// <reference lib="webworker" />

import {
  FastHeaderHasher,
  difficultyBitsToTargetBytes,
  hashBytesMeetsTarget,
  serializeBlockHeader,
} from '../crypto';
import type { MinerJob, WorkerCommand, WorkerEvent } from './minerProtocol';

const SNAPSHOT_INTERVAL_MS = 33; // ~30 fps throttled UI snapshots
const MAX_CPU_SLICE_MS = 22;     // Keep worker responsive to pause/slider updates
const MAX_UINT32 = 0xffffffff;

const hasher = new FastHeaderHasher();

let running = false;
let isMaxSpeed = false;
let currentMode: 'slow-mo' | 'turbo' = 'slow-mo';
let activeJob: MinerJob | null = null;
let targetBytes: Uint8Array = new Uint8Array(32);

let nonce = 0;
let timestamp = 0;
let credit = 0;
let lastHashHex = '0'.repeat(64);
let prevHashHex = '0'.repeat(64);
let lastRound1Hex = '0'.repeat(64);
let attemptsThisBlock = 0;
let attemptsSinceSnapshot = 0;
let windowHashes = 0;
let measuredHashRate = 0;
let rolloverRequested = false;

let loopTimer: ReturnType<typeof setTimeout> | null = null;
let lastTickMs = 0;
let lastSnapshotMs = 0;
let lastRateCalcMs = 0;

function post(event: WorkerEvent): void {
  self.postMessage(event);
}

function clearLoop(): void {
  if (loopTimer !== null) {
    clearTimeout(loopTimer);
    loopTimer = null;
  }
}

function loadJob(job: MinerJob): void {
  const sameTemplate =
    activeJob !== null &&
    activeJob.parentBlockId === job.parentBlockId &&
    activeJob.header.merkleRoot === job.header.merkleRoot &&
    activeJob.header.extraNonce === job.header.extraNonce &&
    activeJob.header.targetHex === job.header.targetHex;

  // Allow explicit "Rollover" jump (0xFFFFFFFC) even while actively running
  const jumpToRollover =
    job.header.nonce >= 0xfffffff0 && (!sameTemplate || nonce < 0xfffffff0);

  activeJob = job;
  hasher.loadHeader(serializeBlockHeader(job.header));
  targetBytes = difficultyBitsToTargetBytes(job.header.difficultyBits);
  timestamp = job.header.timestamp >>> 0;
  rolloverRequested = false;

  if (!sameTemplate || jumpToRollover) {
    nonce = job.header.nonce >>> 0;
    if (!sameTemplate) {
      credit = 0;
      attemptsThisBlock = job.attemptsSoFar;
      attemptsSinceSnapshot = 0;
    }
  }
}

function runBatch(count: number, nowSec: number): boolean {
  if (!activeJob || count <= 0 || rolloverRequested) return false;
  timestamp = Math.max(timestamp, nowSec);

  for (let i = 0; i < count; i++) {
    const currentNonce = nonce;
    hasher.hashWithNonce(currentNonce, timestamp);
    attemptsThisBlock++;
    attemptsSinceSnapshot++;
    windowHashes++;

    // Record consecutive hashes (nonce - 1 vs nonce) for the Avalanche Bit-Diff strip
    const isNearEnd = i >= count - 2;
    const isHit = hashBytesMeetsTarget(hasher.displayBytes, targetBytes);

    if (isNearEnd || isHit) {
      prevHashHex = lastHashHex;
      lastHashHex = hasher.getHashHex();
      lastRound1Hex = hasher.getRound1Hex();
    }

    if (isHit) {
      post({
        type: 'BLOCK_FOUND',
        parentBlockId: activeJob.parentBlockId,
        height: activeJob.height,
        header: { ...activeJob.header, timestamp, nonce: currentNonce },
        round1Hex: lastRound1Hex,
        hashHex: lastHashHex,
        prevHashHex,
        attempts: attemptsThisBlock,
      });
      nonce = (currentNonce + 1) >>> 0;
      return true;
    }

    if (currentNonce === MAX_UINT32) {
      rolloverRequested = true;
      post({ type: 'EXTRA_NONCE_ROLLOVER' });
      return false;
    }

    nonce = (currentNonce + 1) >>> 0;
  }

  return false;
}

function tick(): void {
  if (!running || !activeJob) return;

  const nowMs = performance.now();
  const elapsedSec = Math.min((nowMs - lastTickMs) / 1000, 0.15);
  lastTickMs = nowMs;
  const nowSec = Math.floor(Date.now() / 1000);

  let found = false;

  if (isMaxSpeed) {
    const deadline = performance.now() + MAX_CPU_SLICE_MS;
    while (performance.now() < deadline && !found && !rolloverRequested) {
      found = runBatch(800, nowSec);
    }
  } else {
    credit += elapsedSec * activeJob.hashRate;
    const toRun = Math.min(Math.floor(credit), 25000);
    if (toRun > 0) {
      credit -= toRun;
      found = runBatch(toRun, nowSec);
    }
  }

  // Sliding window measured hash rate
  const rateElapsedSec = (nowMs - lastRateCalcMs) / 1000;
  if (rateElapsedSec >= 0.35) {
    const instant = windowHashes / rateElapsedSec;
    measuredHashRate =
      measuredHashRate === 0 ? instant : measuredHashRate * 0.4 + instant * 0.6;
    windowHashes = 0;
    lastRateCalcMs = nowMs;
  }

  // Emit throttled snapshot (max ~30 fps)
  if (attemptsSinceSnapshot > 0 && (nowMs - lastSnapshotMs >= SNAPSHOT_INTERVAL_MS || found)) {
    const delta = attemptsSinceSnapshot;
    attemptsSinceSnapshot = 0;
    post({
      type: 'SNAPSHOT',
      snapshot: {
        nonce,
        extraNonce: activeJob.header.extraNonce,
        timestamp,
        round1Hex: lastRound1Hex,
        hashHex: lastHashHex,
        prevHashHex,
        attemptsDelta: delta,
        totalAttemptsForBlock: attemptsThisBlock,
        measuredHashRate: measuredHashRate > 0 ? measuredHashRate : isMaxSpeed ? 0 : activeJob.hashRate,
      },
    });
    lastSnapshotMs = nowMs;
  }

  if (running) {
    loopTimer = setTimeout(tick, currentMode === 'slow-mo' ? 16 : 8);
  }
}

self.onmessage = (event: MessageEvent<WorkerCommand>) => {
  const cmd = event.data;

  if (cmd.type === 'START') {
    isMaxSpeed = cmd.isMaxSpeed;
    currentMode = cmd.mode;
    loadJob(cmd.job);
    if (!running) {
      running = true;
      const now = performance.now();
      lastTickMs = now;
      lastSnapshotMs = now - SNAPSHOT_INTERVAL_MS;
      lastRateCalcMs = now;
      clearLoop();
      loopTimer = setTimeout(tick, currentMode === 'slow-mo' ? 16 : 8);
    }
  } else if (cmd.type === 'PAUSE') {
    running = false;
    clearLoop();
  }
};
