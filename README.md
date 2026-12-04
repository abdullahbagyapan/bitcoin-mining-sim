# Bitcoin Mining & Proof-of-Work Visual Simulation

An interactive, single-stage **Bitcoin Mining & Proof-of-Work Visual Simulator** built for Computer Science education and live presentations.

Unlike mock demos, every hash, Merkle root, target comparison, and block verification executes **authentic Bitcoin cryptography** directly in your browser—with zero faked hashes—while letting you step calmly through one focused stage at a time.

<p align="center">
  <img src="assets/demo.gif" alt="Bitcoin Mining & Proof-of-Work Visual Simulation Demo" />
</p>

---

## Cryptographic Authenticity

- **Real FIPS 180-4 SHA-256 & Double SHA-256 (`SHA256d`)**: Pure TypeScript synchronous implementation verified against official NIST FIPS 180-4 test vectors.
- **Real 80-Byte Bitcoin Block Header Serialization**: Little-endian `nVersion`, reversed `hashPrevBlock`, reversed `hashMerkleRoot`, `nTime`, compact `nBits`, and `nNonce`—unit-tested to reproduce the **actual Bitcoin Genesis Block (`#0`) hash** (`000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f`) bit-for-bit.
- **Midstate Web Worker Mining Engine**: Offloads high-hashrate Proof-of-Work loops to a dedicated Web Worker using SHA-256 midstate precomputation over bytes `0..63`, with throttled `~30 fps` UI snapshots.
- **Bitcoin Merkle Trees & SPV Proofs**: Internal byte-order pair hashing with odd-leaf duplication plus live logarithmic (`O(log₂ n)`) SPV inclusion proof verification when clicking any leaf transaction.
- **Smooth Fractional Difficulty & Clamped Retargeting**: Exact 256-bit `BigInt` targets at `0.25`-bit resolution with Bitcoin's `0.25×–4.0×` clamped retargeting formula (`D_new = D_old × clamp(T_exp / T_act, 0.25, 4.0)`).

---

## The 6 Interactive Mining Stages

Only one focused stage is shown on screen at a time—automatically transitioning as each step progresses:

1. **Mempool & TX Selection** — Fee-rate sorted (`sat/vB`) pending queue, block virtual-byte (`vB`) capacity bar, and Coinbase transaction (`Subsidy + Total Fees` + `ExtraNonce`).
2. **Merkle Tree & SPV Proof** — Animated bottom-to-top pair hashing (`SHA256d(left ‖ right)`) into the 64-hex Merkle Root. Click any transaction leaf to verify its SPV Merkle proof path.
3. **Block Header Assembly (80 Bytes)** — All 6 header fields with live Unix timestamp, compact `nBits`, color-coded 160-hex serialized wire format, and a 32-bit `ExtraNonce` rollover tester.
4. **Double SHA-256 Proof-of-Work** — Aligned `80B Header → SHA-256 Round 1 → SHA-256 Round 2` flow, column-aligned `TARGET` vs `HASH` comparison (emerald leading zeros, crimson first failing digit), **256-Bit Avalanche Effect Bit-Diff Strip** (`~50%` bits flipped per `+1` nonce), `+1 Nonce` stepping, and **Run Until Found** (mines live until a valid hash is discovered and pauses right on the winner).
5. **P2P Broadcast & Verification** — Deterministic hop-by-hop gossip wave across an 8-node global peer mesh demonstrating **Proof-of-Work asymmetry** (hard to mine, sub-millisecond to verify).
6. **Cryptographic Blockchain** — Horizontal chain tape with animated `prevHash` links and a click-to-inspect Block Details drawer (full header, transactions, and copyable raw JSON).

Plus a dedicated **Stats** view with 8 live protocol metrics and Recharts telemetry graphs (**Block Time vs. Target**, **Hashes per Block vs. Expected `2^d`**, and **Difficulty & Hash Rate History**).

---

## Controls & UX Highlights

- **Independent Speed Controls**:
  - **Execution Speed Mode (`Step` / `Slow-Mo` / `Turbo`)** controls stage transition and animation pacing.
  - **Miner Hash Rate (`1 H/s` → `MAX Worker`)** independently controls hashing throughput.
- **Keyboard Shortcuts**: Use `←` and `→` arrow keys on desktop to step backward and forward.
- **System Light / Dark Mode**: Automatically follows the user's OS color scheme (`prefers-color-scheme`) with a one-click manual toggle in the top bar.
- **Mobile & Desktop Ready**: Fully responsive on phones and tablets, with locked fixed-size stage dimensions on desktop for zero layout shifting during presentations.

---

## Tech Stack

- **UI:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React
- **State:** Zustand
- **Charts:** Recharts
- **Concurrency:** Native ES Module Web Worker
- **Testing:** Vitest

---

## Project Structure

```text
├── .github/workflows/deploy.yml   # CI test + automatic GitHub Pages deployment
├── public/
│   ├── favicon.svg                # Vector cryptographic block favicon
│   ├── apple-touch-icon.png       # 180x180 PNG touch icon
│   └── site.webmanifest           # Web app manifest
└── src/
    ├── crypto/                    # Pure TS SHA-256, Merkle tree, header, difficulty, bit-diff
    │   └── crypto.test.ts         # NIST FIPS 180-4 & Bitcoin Genesis Block #0 unit tests
    ├── workers/                   # Non-blocking Web Worker mining engine & typed protocol
    ├── store/                     # Zustand simulation state, choreographer & integration tests
    ├── components/                # 6 focused stages, Settings drawer, Block Inspector & Stats
    └── utils/                     # Formatting & logarithmic slider math
```

---

## Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Run TypeScript typecheck & cryptographic/simulation test suite
npm run typecheck
npm test

# 4. Build for production
npm run build
```

---

## Publishing to GitHub Pages (GitHub Actions)

This repository includes a ready-to-use GitHub Actions workflow at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

1. Create a new repository on GitHub and push this project to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Bitcoin Mining & Proof-of-Work Visual Simulation"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow automatically runs `npm run typecheck`, `npm test`, builds `dist/` with the exact repository base path, and publishes your live website to:
   ```text
   https://<your-username>.github.io/<your-repo>/
   ```

---

## License

[MIT](LICENSE)
