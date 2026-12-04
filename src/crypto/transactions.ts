/**
 * Realistic Bitcoin transaction model, deterministic serialization,
 * authentic Double SHA-256 TXID hashing, coinbase creation with ExtraNonce,
 * and configurable mempool transaction generator.
 */

import { doubleSha256, utf8ToBytes } from './sha256';

export type MempoolCongestion = 'low' | 'medium' | 'high';

export interface Transaction {
  txid: string;
  isCoinbase: boolean;
  sender: string;
  senderLabel: string;
  receiver: string;
  receiverLabel: string;
  amountBtc: number;
  vBytes: number;
  feeRateSatPerVb: number;
  feeSats: number;
  feeBtc: number;
  timestamp: number;
  /** Embedded coinbase scriptSig metadata (block height, extraNonce, miner tag) */
  coinbaseData?: string;
  /** Unique local key for React animations */
  uid: string;
}

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

const WALLET_ENTITIES = [
  { label: 'Alice', addr: 'bc1qalice7x4k9m2p5v8n3w6q0r4t8y2u5z9c3d7f' },
  { label: 'Bob', addr: 'bc1qbob2w9e4r7t0y3u6i8p2a5s7d9f1g4h6j8k2m' },
  { label: 'Carol', addr: 'bc1qcarol5n8m3v6c9x2z4l7k1j5h8g3f6d2s9a4p' },
  { label: 'Dave', addr: 'bc1qdave8t2y5u9i1o4p7a3s6d8f2g5h9j1k4l7m3' },
  { label: 'Kraken Hot', addr: 'bc1qkrakn9p4w7e2r5t8y1u3i6o0a2s5d8f4g7h9j' },
  { label: 'Coinbase Vault', addr: 'bc1qcbvlt3m6n9b2v5c8x1z4l7k0j3h6g9f2d5s8a' },
  { label: 'Lightning Ch.', addr: 'bc1qlnch4q7w2e5r8t1y4u7i0o3p6a9s2d5f8g1h4' },
  { label: 'Merchant POS', addr: 'bc1qmrch6z9x2c5v8b1n4m7q0w3e6r9t2y5u8i1o4' },
  { label: 'Cold Storage', addr: 'bc1qcold1f4g7h0j3k6l9p2o5i8u1y4t7r0e3w6q9' },
  { label: 'Satoshi Lab', addr: 'bc1qsatsh5r8t1y4u7i0o3p6a9s2d5f8g1h4j7k0l' },
  { label: 'University Node', addr: 'bc1quniv2d5f8g1h4j7k0l3z6x9c2v5b8n1m4q7w0' },
  { label: 'Hardware Sig', addr: 'bc1qhwsg7k0l3z6x9c2v5b8n1m4q7w0e3r6t9y2u5' },
];

let uidCounter = 1;

/**
 * Deterministic canonical payload for computing a transaction's authentic
 * Double SHA-256 TXID. Any edit to amount, receiver, sender, fee, or coinbaseData
 * immediately cascades into a completely different TXID and Merkle Root.
 */
export function serializeTransaction(
  tx: Omit<Transaction, 'txid' | 'uid'>
): Uint8Array {
  const canonical = [
    tx.isCoinbase ? 'COINBASE' : 'TX_V2',
    tx.sender,
    tx.receiver,
    tx.amountBtc.toFixed(8),
    String(tx.vBytes),
    String(tx.feeSats),
    String(tx.timestamp),
    tx.coinbaseData ?? '',
  ].join('|');
  return utf8ToBytes(canonical);
}

export function computeTransactionTxid(
  tx: Omit<Transaction, 'txid' | 'uid'>
): string {
  return doubleSha256(serializeTransaction(tx), true).hashHex;
}

export function createCoinbaseTransaction(params: {
  height: number;
  minerAddress: string;
  minerName: string;
  subsidyBtc: number;
  totalFeesBtc: number;
  extraNonce: number;
  timestamp: number;
  coinbaseData?: string;
}): Transaction {
  const totalReward = Number((params.subsidyBtc + params.totalFeesBtc).toFixed(8));
  const coinbaseData =
    params.coinbaseData ??
    `bip34:h=${params.height}|extraNonce=${params.extraNonce}|miner=${params.minerName}`;
  const base: Omit<Transaction, 'txid' | 'uid'> = {
    isCoinbase: true,
    sender: '0000000000000000000000000000000000000000',
    senderLabel: 'Block Reward (Coinbase)',
    receiver: params.minerAddress,
    receiverLabel: params.minerName,
    amountBtc: totalReward,
    vBytes: 185,
    feeRateSatPerVb: 0,
    feeSats: 0,
    feeBtc: 0,
    timestamp: params.timestamp,
    coinbaseData,
  };

  return {
    ...base,
    txid: computeTransactionTxid(base),
    uid: `cb-${params.height}-${params.extraNonce}-${uidCounter++}`,
  };
}

function randomBech32Suffix(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += BECH32_CHARSET[Math.floor(Math.random() * BECH32_CHARSET.length)];
  }
  return out;
}

/**
 * Generates a realistic mock Bitcoin transaction with fee rate scaled by
 * network mempool congestion and a genuine Double SHA-256 TXID.
 */
export function generateMockTransaction(
  congestion: MempoolCongestion = 'medium',
  timestamp = Math.floor(Date.now() / 1000)
): Transaction {
  const senderIdx = Math.floor(Math.random() * WALLET_ENTITIES.length);
  let receiverIdx = Math.floor(Math.random() * WALLET_ENTITIES.length);
  if (receiverIdx === senderIdx) {
    receiverIdx = (receiverIdx + 1) % WALLET_ENTITIES.length;
  }

  const senderEntity = WALLET_ENTITIES[senderIdx];
  const receiverEntity = WALLET_ENTITIES[receiverIdx];

  // Realistic virtual transaction size (P2WPKH 1-in-2-out ~141 vB up to multi-input ~380 vB)
  const vBytes = Math.round(140 + Math.random() * 240);

  // Fee rate distribution (sat/vB) driven by mempool congestion
  let minRate = 2;
  let maxRate = 18;
  if (congestion === 'medium') {
    minRate = 10;
    maxRate = 58;
  } else if (congestion === 'high') {
    minRate = 38;
    maxRate = 145;
  }
  // Right-skewed fee distribution (occasional high-priority urgent TXs)
  const skew = Math.pow(Math.random(), 1.35);
  const feeRateSatPerVb = Math.max(1, Math.round(minRate + (1 - skew) * (maxRate - minRate)));
  const feeSats = Math.round(vBytes * feeRateSatPerVb);
  const feeBtc = Number((feeSats / 1e8).toFixed(8));

  // Realistic BTC transfer amount
  const amountBtc = Number((0.005 + Math.pow(Math.random(), 2.2) * 4.5).toFixed(4));

  // Small unique salt in address suffix or timestamp ensures unique TXIDs
  const senderAddr = `${senderEntity.addr.slice(0, 14)}${randomBech32Suffix(8)}`;
  const receiverAddr = `${receiverEntity.addr.slice(0, 14)}${randomBech32Suffix(8)}`;

  const base: Omit<Transaction, 'txid' | 'uid'> = {
    isCoinbase: false,
    sender: senderAddr,
    senderLabel: senderEntity.label,
    receiver: receiverAddr,
    receiverLabel: receiverEntity.label,
    amountBtc,
    vBytes,
    feeRateSatPerVb,
    feeSats,
    feeBtc,
    timestamp,
  };

  return {
    ...base,
    txid: computeTransactionTxid(base),
    uid: `tx-${uidCounter++}`,
  };
}

/**
 * Selects highest fee-rate transactions from the mempool up to `maxBlockTxCount`
 * (excluding coinbase) and `maxBlockVBytes`, matching Bitcoin Core's greedy
 * fee-density block template construction.
 */
export function selectTransactionsForBlock(
  mempool: Transaction[],
  maxUserTxCount: number,
  maxBlockVBytes = 2400
): {
  selected: Transaction[];
  totalVBytes: number;
  totalFeesSats: number;
  totalFeesBtc: number;
} {
  const sorted = [...mempool].sort((a, b) => b.feeRateSatPerVb - a.feeRateSatPerVb);
  const selected: Transaction[] = [];
  let totalVBytes = 185; // Reserve space for coinbase TX
  let totalFeesSats = 0;

  for (const tx of sorted) {
    if (selected.length >= maxUserTxCount) break;
    if (totalVBytes + tx.vBytes > maxBlockVBytes && selected.length > 0) continue;
    selected.push(tx);
    totalVBytes += tx.vBytes;
    totalFeesSats += tx.feeSats;
  }

  return {
    selected,
    totalVBytes,
    totalFeesSats,
    totalFeesBtc: Number((totalFeesSats / 1e8).toFixed(8)),
  };
}
