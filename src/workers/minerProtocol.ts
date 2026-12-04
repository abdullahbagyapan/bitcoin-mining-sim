import type { BlockHeader } from '../crypto';

export interface MinerJob {
  header: BlockHeader;
  parentBlockId: string;
  height: number;
  hashRate: number;
  attemptsSoFar: number;
}

export type WorkerCommand =
  | {
      type: 'START';
      job: MinerJob;
      isMaxSpeed: boolean;
      mode: 'slow-mo' | 'turbo';
    }
  | {
      type: 'PAUSE';
    };

export interface MinerSnapshot {
  nonce: number;
  extraNonce: number;
  timestamp: number;
  round1Hex: string;
  hashHex: string;
  prevHashHex: string;
  attemptsDelta: number;
  totalAttemptsForBlock: number;
  measuredHashRate: number;
}

export type WorkerEvent =
  | {
      type: 'SNAPSHOT';
      snapshot: MinerSnapshot;
    }
  | {
      type: 'BLOCK_FOUND';
      parentBlockId: string;
      height: number;
      header: BlockHeader;
      round1Hex: string;
      hashHex: string;
      prevHashHex: string;
      attempts: number;
    }
  | {
      type: 'EXTRA_NONCE_ROLLOVER';
    };
