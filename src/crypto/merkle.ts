/**
 * Authentic Bitcoin Merkle Tree constructor & SPV inclusion proof engine.
 *
 * Implements Bitcoin Core's exact rules:
 * 1. Leaves are transaction hashes (TXIDs) converted to internal little-endian
 *    byte order before hashing pairs.
 * 2. Each parent node is SHA256(SHA256(leftInternal || rightInternal)).
 * 3. If a tree level has an odd count (> 1), the last node is duplicated.
 * 4. The final single root node is converted back to big-endian display hex.
 */

import { doubleSha256, hexToBytes, reverseBytes } from './sha256';
import type { Transaction } from './transactions';

export interface MerkleNode {
  id: string;
  level: number; // 0 = leaf TXs, levels.length - 1 = root
  index: number;
  hash: string; // 64-char big-endian display hex
  leftChildId?: string;
  rightChildId?: string;
  isDuplicate?: boolean;
  isCoinbase?: boolean;
  label?: string;
  txid?: string;
}

export interface MerkleTreeResult {
  root: string;
  /** levels[0] = transaction leaves, levels[levels.length - 1] = [rootNode] */
  levels: MerkleNode[][];
  leafCount: number;
}

export interface MerkleProofStep {
  level: number;
  siblingHash: string;
  siblingNodeId: string;
  position: 'left' | 'right'; // whether the sibling sits on the left or right
  combinedHash: string;
  parentNodeId: string;
}

export interface MerkleProof {
  leafIndex: number;
  leafHash: string;
  leafNodeId: string;
  root: string;
  steps: MerkleProofStep[];
  pathNodeIds: string[];
  siblingNodeIds: string[];
}

/**
 * Hashes two 64-char display-order hex hashes into their Bitcoin Merkle parent
 * using internal (reversed) byte concatenation: SHA256d(rev(left) || rev(right)).
 */
export function hashMerklePair(leftDisplayHex: string, rightDisplayHex: string): string {
  const leftInternal = reverseBytes(hexToBytes(leftDisplayHex));
  const rightInternal = reverseBytes(hexToBytes(rightDisplayHex));
  const concat = new Uint8Array(64);
  concat.set(leftInternal, 0);
  concat.set(rightInternal, 32);
  return doubleSha256(concat, true).hashHex;
}

export function buildMerkleTreeFromHashes(
  hashes: string[],
  labels?: string[],
  coinbaseFlags?: boolean[]
): MerkleTreeResult {
  if (hashes.length === 0) {
    const emptyHash = '0'.repeat(64);
    const rootNode: MerkleNode = {
      id: 'L0-0',
      level: 0,
      index: 0,
      hash: emptyHash,
      label: 'Empty Block',
    };
    return { root: emptyHash, levels: [[rootNode]], leafCount: 0 };
  }

  const levels: MerkleNode[][] = [];

  // Level 0: Transaction leaves
  const leafNodes: MerkleNode[] = hashes.map((h, i) => ({
    id: `L0-${i}`,
    level: 0,
    index: i,
    hash: h,
    txid: h,
    isCoinbase: coinbaseFlags ? coinbaseFlags[i] : i === 0,
    label: labels ? labels[i] : i === 0 ? 'Coinbase' : `TX #${i}`,
  }));
  levels.push(leafNodes);

  let currentLevel = leafNodes;
  let levelNum = 0;

  while (currentLevel.length > 1) {
    const workingLevel = [...currentLevel];
    // Bitcoin rule: duplicate last node if odd count
    if (workingLevel.length % 2 === 1) {
      const last = workingLevel[workingLevel.length - 1];
      workingLevel.push({
        ...last,
        id: `L${levelNum}-${workingLevel.length}-dup`,
        index: workingLevel.length,
        isDuplicate: true,
        label: `${last.label ?? 'Node'} (dup)`,
      });
    }

    const nextLevel: MerkleNode[] = [];
    const nextLevelNum = levelNum + 1;

    for (let i = 0; i < workingLevel.length; i += 2) {
      const left = workingLevel[i];
      const right = workingLevel[i + 1];
      const parentHash = hashMerklePair(left.hash, right.hash);
      nextLevel.push({
        id: `L${nextLevelNum}-${i / 2}`,
        level: nextLevelNum,
        index: i / 2,
        hash: parentHash,
        leftChildId: left.id,
        rightChildId: right.id,
        label:
          workingLevel.length === 2
            ? 'Merkle Root'
            : `H(${left.index},${right.isDuplicate ? left.index : right.index})`,
      });
    }

    levels.push(nextLevel);
    currentLevel = nextLevel;
    levelNum = nextLevelNum;
  }

  return {
    root: currentLevel[0].hash,
    levels,
    leafCount: hashes.length,
  };
}

export function buildMerkleTree(transactions: Transaction[]): MerkleTreeResult {
  const hashes = transactions.map((tx) => tx.txid);
  const labels = transactions.map((tx, idx) =>
    tx.isCoinbase ? 'Coinbase TX' : `${tx.senderLabel} → ${tx.receiverLabel} (#${idx})`
  );
  const coinbaseFlags = transactions.map((tx) => tx.isCoinbase);
  return buildMerkleTreeFromHashes(hashes, labels, coinbaseFlags);
}

/**
 * Generates an SPV Merkle inclusion proof for the transaction at `leafIndex`.
 */
export function generateMerkleProof(
  tree: MerkleTreeResult,
  leafIndex: number
): MerkleProof | null {
  if (tree.levels.length === 0 || leafIndex < 0 || leafIndex >= tree.levels[0].length) {
    return null;
  }

  const leafNode = tree.levels[0][leafIndex];
  const steps: MerkleProofStep[] = [];
  const pathNodeIds: string[] = [leafNode.id];
  const siblingNodeIds: string[] = [];

  let idx = leafIndex;

  for (let level = 0; level < tree.levels.length - 1; level++) {
    const row = tree.levels[level];
    const isRightChild = idx % 2 === 1;
    const siblingIdx = isRightChild ? idx - 1 : idx + 1;

    // If odd row and we are the last element, sibling is a duplicate of self
    const siblingNode =
      siblingIdx < row.length ? row[siblingIdx] : row[idx];
    const parentIdx = Math.floor(idx / 2);
    const parentNode = tree.levels[level + 1][parentIdx];

    steps.push({
      level,
      siblingHash: siblingNode.hash,
      siblingNodeId: siblingNode.id,
      position: isRightChild ? 'left' : 'right',
      combinedHash: parentNode.hash,
      parentNodeId: parentNode.id,
    });

    siblingNodeIds.push(siblingNode.id);
    pathNodeIds.push(parentNode.id);
    idx = parentIdx;
  }

  return {
    leafIndex,
    leafHash: leafNode.hash,
    leafNodeId: leafNode.id,
    root: tree.root,
    steps,
    pathNodeIds,
    siblingNodeIds,
  };
}

/**
 * Cryptographically verifies an SPV Merkle proof by re-hashing from leaf to root.
 */
export function verifyMerkleProof(proof: MerkleProof): boolean {
  let currentHash = proof.leafHash;
  for (const step of proof.steps) {
    currentHash =
      step.position === 'left'
        ? hashMerklePair(step.siblingHash, currentHash)
        : hashMerklePair(currentHash, step.siblingHash);
    if (currentHash !== step.combinedHash) {
      return false;
    }
  }
  return currentHash === proof.root;
}
