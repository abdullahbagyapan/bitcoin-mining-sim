import { describe, expect, it } from 'vitest';
import {
  FastHeaderHasher,
  analyzeHashAgainstTarget,
  buildMerkleTree,
  buildMerkleTreeFromHashes,
  calculateRetargetedDifficulty,
  computeBitDiff,
  createCandidateHeader,
  createCoinbaseTransaction,
  difficultyBitsToTargetHex,
  doubleSha256,
  generateMerkleProof,
  generateMockTransaction,
  hashBlockHeader,
  hashBytesMeetsTarget,
  hashHexMeetsTarget,
  serializeBlockHeader,
  sha256Hex,
  utf8ToBytes,
  verifyMerkleProof,
} from './index';

describe('SHA-256 (NIST FIPS 180-4 test vectors)', () => {
  it('hashes empty string accurately', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
  });

  it('hashes "abc" accurately', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('hashes 56-byte boundary vector accurately', () => {
    expect(
      sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')
    ).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });

  it('hashes 112-byte multi-block vector accurately', () => {
    expect(
      sha256Hex(
        'abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu'
      )
    ).toBe('cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1');
  });

  it('computes Double SHA-256 accurately', () => {
    const res = doubleSha256(utf8ToBytes('hello'), false);
    // SHA256("hello") = 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
    expect(res.round1Hex).toBe(
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
    );
    // SHA256(SHA256("hello")) = 9595c9df90075148eb06860365df33584b75bff782a510c6cd4883a419833d50
    expect(res.hashHex).toBe(
      '9595c9df90075148eb06860365df33584b75bff782a510c6cd4883a419833d50'
    );
  });
});

describe('Bitcoin Block Header Serialization & Double SHA-256', () => {
  it('reproduces the REAL Bitcoin Genesis Block (#0) hash bit-for-bit', () => {
    const genesisHeader = {
      version: 1,
      prevBlockHash: '0'.repeat(64),
      merkleRoot:
        '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
      timestamp: 1231006505,
      bits: 0x1d00ffff,
      nonce: 2083236893,
    };

    const result = hashBlockHeader(genesisHeader);
    expect(result.hashHex).toBe(
      '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f'
    );

    // Verify FastHeaderHasher midstate path produces identical Round 1 & Round 2 digests
    const raw80 = serializeBlockHeader(genesisHeader);
    const fast = new FastHeaderHasher();
    fast.loadHeader(raw80);
    fast.hashWithNonce(genesisHeader.nonce, genesisHeader.timestamp);
    expect(fast.getRound1Hex()).toBe(result.round1Hex);
    expect(fast.getHashHex()).toBe(result.hashHex);
  });

  it('FastHeaderHasher matches full hashBlockHeader across arbitrary nonces', () => {
    const header = createCandidateHeader({
      prevBlockHash: '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f',
      merkleRoot: 'a'.repeat(64),
      difficultyBits: 12,
      timestamp: 1700000000,
      nonce: 0,
    });
    const fast = new FastHeaderHasher();
    fast.loadHeader(serializeBlockHeader(header));

    for (const nonce of [0, 1, 42, 65535, 0xdeadbeef]) {
      fast.hashWithNonce(nonce, header.timestamp + (nonce % 5));
      const direct = hashBlockHeader({
        ...header,
        nonce,
        timestamp: header.timestamp + (nonce % 5),
      });
      expect(fast.getRound1Hex()).toBe(direct.round1Hex);
      expect(fast.getHashHex()).toBe(direct.hashHex);
    }
  });
});

describe('Merkle Tree & SPV Inclusion Proofs', () => {
  it('constructs valid Merkle tree and verifies SPV proofs for even and odd TX counts', () => {
    for (const count of [1, 2, 3, 5, 7, 8]) {
      const txs = [
        createCoinbaseTransaction({
          height: 1,
          minerAddress: 'bc1qminer000',
          minerName: 'Miner A',
          subsidyBtc: 3.125,
          totalFeesBtc: 0.01,
          extraNonce: 0,
          timestamp: 1700000000,
        }),
      ];
      for (let i = 1; i < count; i++) {
        txs.push(generateMockTransaction('medium', 1700000000 + i));
      }

      const tree = buildMerkleTree(txs);
      expect(tree.root).toHaveLength(64);
      expect(tree.leafCount).toBe(count);

      // Every single leaf must generate a cryptographically valid SPV proof
      for (let i = 0; i < count; i++) {
        const proof = generateMerkleProof(tree, i);
        expect(proof).not.toBeNull();
        expect(verifyMerkleProof(proof!)).toBe(true);
      }
    }
  });

  it('rejects tampered SPV Merkle proof', () => {
    const tree = buildMerkleTreeFromHashes([
      '1'.repeat(64),
      '2'.repeat(64),
      '3'.repeat(64),
      '4'.repeat(64),
    ]);
    const proof = generateMerkleProof(tree, 1)!;
    expect(verifyMerkleProof(proof)).toBe(true);

    const tampered = { ...proof, leafHash: 'f'.repeat(64) };
    expect(verifyMerkleProof(tampered)).toBe(false);
  });
});

describe('Difficulty Targets & Retargeting Formula', () => {
  it('generates exact hex targets for integer and fractional bit difficulties', () => {
    expect(difficultyBitsToTargetHex(8.0)).toBe('00' + 'f'.repeat(62));
    expect(difficultyBitsToTargetHex(12.0)).toBe('000' + 'f'.repeat(61));
    expect(difficultyBitsToTargetHex(16.0)).toBe('0000' + 'f'.repeat(60));

    // Fractional 12.5 bits lies strictly between 12.0 and 13.0 bits
    const t12 = difficultyBitsToTargetHex(12.0);
    const t12_5 = difficultyBitsToTargetHex(12.5);
    const t13 = difficultyBitsToTargetHex(13.0);
    expect(t12_5 < t12).toBe(true);
    expect(t12_5 > t13).toBe(true);
  });

  it('compares hashes against targets accurately in hex and byte forms', () => {
    const targetHex = difficultyBitsToTargetHex(12.0);
    const validHash = '000a' + '0'.repeat(60);
    const failingHash = '0010' + '0'.repeat(60);

    expect(hashHexMeetsTarget(validHash, targetHex)).toBe(true);
    expect(hashHexMeetsTarget(failingHash, targetHex)).toBe(false);

    const validAnalysis = analyzeHashAgainstTarget(validHash, targetHex);
    expect(validAnalysis.isValid).toBe(true);
    expect(validAnalysis.nibbles[0].status).toBe('valid-zero');
    expect(validAnalysis.nibbles[3].status).toBe('valid-pass');

    const failAnalysis = analyzeHashAgainstTarget(failingHash, targetHex);
    expect(failAnalysis.isValid).toBe(false);
    expect(failAnalysis.decidingIndex).toBe(2);
    expect(failAnalysis.nibbles[2].status).toBe('failing');

    const targetBytes = Uint8Array.from(
      targetHex.match(/../g)!.map((b) => parseInt(b, 16))
    );
    const validBytes = Uint8Array.from(
      validHash.match(/../g)!.map((b) => parseInt(b, 16))
    );
    const failBytes = Uint8Array.from(
      failingHash.match(/../g)!.map((b) => parseInt(b, 16))
    );
    expect(hashBytesMeetsTarget(validBytes, targetBytes)).toBe(true);
    expect(hashBytesMeetsTarget(failBytes, targetBytes)).toBe(false);
  });

  it('clamps difficulty retargeting to Bitcoin 0.25x–4x bounds', () => {
    // Blocks 2x too fast -> difficulty doubles (+1 bit)
    const fast = calculateRetargetedDifficulty(12.0, 40, 20);
    expect(fast.clampedRatio).toBeCloseTo(2.0);
    expect(fast.newDifficultyBits).toBeCloseTo(13.0);
    expect(fast.wasClamped).toBe(false);

    // Blocks 10x too fast -> clamped to 4x (+2 bits)
    const spike = calculateRetargetedDifficulty(12.0, 40, 4);
    expect(spike.clampedRatio).toBe(4.0);
    expect(spike.newDifficultyBits).toBeCloseTo(14.0);
    expect(spike.wasClamped).toBe(true);

    // Blocks 10x too slow -> clamped to 0.25x (-2 bits)
    const stall = calculateRetargetedDifficulty(12.0, 40, 400);
    expect(stall.clampedRatio).toBe(0.25);
    expect(stall.newDifficultyBits).toBeCloseTo(10.0);
    expect(stall.wasClamped).toBe(true);
  });
});

describe('Avalanche Effect Bit-Diff', () => {
  it('computes exact 0%, 100%, and ~50% avalanche bit flips', () => {
    const same = computeBitDiff('a'.repeat(64), 'a'.repeat(64));
    expect(same.flippedCount).toBe(0);
    expect(same.flipPercentage).toBe(0);

    const inv = computeBitDiff('0'.repeat(64), 'f'.repeat(64));
    expect(inv.flippedCount).toBe(256);
    expect(inv.flipPercentage).toBe(100);

    // Average bit flip across 50 consecutive nonces should be ~50%
    const header = createCandidateHeader({
      prevBlockHash: '0'.repeat(64),
      merkleRoot: 'b'.repeat(64),
      difficultyBits: 12,
      timestamp: 1700000000,
    });
    let totalPct = 0;
    let prev = hashBlockHeader({ ...header, nonce: 0 }).hashHex;
    for (let n = 1; n <= 50; n++) {
      const curr = hashBlockHeader({ ...header, nonce: n }).hashHex;
      totalPct += computeBitDiff(prev, curr).flipPercentage;
      prev = curr;
    }
    const avgPct = totalPct / 50;
    expect(avgPct).toBeGreaterThan(44);
    expect(avgPct).toBeLessThan(56);
  });
});
