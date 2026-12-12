# Timechain Inspector

Verify a transaction without trusting anyone. Timechain Inspector looks up a transaction, an address or a block, then **redoes in the browser the cryptographic checks** that prove the transaction's identity, its inclusion in a block and the block's proof of work, and produces a verification report that can be printed and sealed. No build step, no dependencies, no backend.

**Live:** [studiogrecoingegneria.it/en/tools/timechain-inspector](https://www.studiogrecoingegneria.it/en/tools/timechain-inspector/) · [versione italiana](https://www.studiogrecoingegneria.it/strumenti/timechain-inspector/)

> Formerly *Timechain Console*. The document-sealing module now lives in its own app, the [digital notary seal](https://www.studiogrecoingegneria.it/en/tools/notary-seal/); `timechain-ots.js` stays here and is used to seal verification reports.

## Independent verification

Data come from the public mempool.space API, but every claim is re-checked locally:

| Step | What is recomputed |
|---|---|
| **1 · Transaction identity** | The raw transaction is parsed; for SegWit transactions the witness data are stripped (BIP 144) and the double SHA-256 of the remaining bytes must equal the txid. |
| **2 · Inclusion in the block** | The Merkle branch is folded hash by hash, left or right according to the position, and must produce the Merkle root found in the block header. |
| **3 · Block authenticity** | The 80-byte header is hashed and must equal the block id; the hash must be below the target encoded in `bits` (proof of work). |
| **4 · Depth in the chain** | Confirmations are the blocks built on top; altering the transaction would mean redoing all of that work. |

Each step is explained in plain language, with the actual hashes available on request. The report (printable, or sealed with OpenTimestamps) lists data and checks. Addresses show balance, total received and recent movements; blocks show their header verification. A watcher follows a pending transaction up to six confirmations.

## Other tabs

| Tab | What it does |
|---|---|
| **Network** | Height, hash rate, difficulty and next retarget, mempool, fees, halving countdown, supply, block subsidy, mining-pool distribution. Loaded only after the user clicks *Connect*, refreshed every minute. |
| **Blocks** | The "block train": projected mempool blocks, then confirmed blocks. Clicking a block decodes its header field by field and recomputes its hash locally. |
| **Cryptography** | SHA-256 avalanche effect; key generation on secp256k1 with WIF, P2WPKH (bech32) and **Taproot P2TR (bech32m)** testnet addresses; signing and live verification with **Schnorr (BIP 340)** or **ECDSA**. |
| **Mining** | Proof of work on a toy block with adjustable difficulty, compared with the real network. |
| **Guide** | How blocks, Merkle trees, proof of work and data inscriptions work. |

## Architecture

```
timechain-crypto.js   SHA-256, RIPEMD-160, secp256k1 (Jacobian coordinates, BigInt), ECDSA (low-S),
                      BIP 340 Schnorr, BIP 341 key-path tweak, bech32 / bech32m, Base58Check, WIF
timechain-ots.js      OpenTimestamps binary format: parser, serialiser, stamping, upgrade, attestation walk
timechain-inspector.js  search, transaction parsing, txid / Merkle / header / proof-of-work checks, report
timechain.js          UI: tabs, live network, block analysis, keys and signatures, mining
style.css             dark theme
```

All cryptography is written out in plain JavaScript, on purpose, so that it can be read and studied. WebCrypto is used only to hash large files quickly in the seal module.

## Tests

```
node tests/vectors.js
node tests/inspector.js
```

Checks against official test vectors (BIP 173, BIP 340, BIP 341, BIP 350), Node's OpenSSL (SHA-256, ECDSA signatures), a real block header (block 979,725) and a real `.ots` receipt produced by the app, which is also accepted by the official `ots` client. `tests/inspector.js` checks the genesis header and two real transactions (the first transaction ever, block 170, and a recent Taproot one) end to end: txid from raw bytes, Merkle branch, header hash and proof of work, plus rejection of tampered inputs.

## Security notes

- Keys are **for teaching only** and the app uses testnet addresses: never use them for real funds. ECDSA uses a random nonce instead of RFC 6979; BIP 340 signatures follow the specification, including auxiliary randomness.
- Only the fingerprint of a report is sent when sealing it. OpenTimestamps is a technical proof of existence, not an eIDAS qualified timestamp.
- Network data come from mempool.space: only when the user searches or connects does the browser contact that service directly.

## License

MIT © 2026 David Greco, [Studio Greco Ingegneria](https://www.studiogrecoingegneria.it/)
