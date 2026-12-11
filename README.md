# Timechain Console

A browser app to observe the Bitcoin network, verify its cryptography and seal documents into the timechain. No build step, no dependencies, no backend: every calculation runs in the visitor's browser.

**Live:** [studiogrecoingegneria.it/en/tools/timechain-console](https://www.studiogrecoingegneria.it/en/tools/timechain-console/) · [versione italiana](https://www.studiogrecoingegneria.it/strumenti/timechain-console/)

## Modules

| Tab | What it does |
|---|---|
| **Network** | Height, hash rate, difficulty and next retarget, mempool, fees, halving countdown, supply, block subsidy, mining-pool distribution. Live data from the public mempool.space API, loaded only after the user clicks *Connect*, refreshed every minute. |
| **Blocks** | The "block train": projected mempool blocks, then confirmed blocks. Clicking a block decodes its 80-byte header field by field and **recomputes the double SHA-256 locally**, proving it matches the block hash; shows the target derived from `bits`, expected work, coinbase message, Merkle proof depth, subsidy and fees. |
| **Cryptography** | SHA-256 avalanche effect; key generation on secp256k1 with WIF, P2WPKH (bech32) and **Taproot P2TR (bech32m)** testnet addresses; signing and live verification with **Schnorr (BIP 340)** or **ECDSA**. |
| **Mining** | Proof-of-work on a toy block with adjustable difficulty, and a comparison between the browser's hash rate and the real network. |
| **Seal** | **Digital notary seal** with [OpenTimestamps](https://opentimestamps.org): the file is hashed locally, only a salted fingerprint goes to three public calendars, and an `.ots` receipt is downloaded. Verification checks the receipt against the file, upgrades pending attestations from the calendars and verifies the Bitcoin attestation against the block's Merkle root. |
| **Guide** | How blocks, Merkle trees, proof of work and data inscriptions (coinbase, OP_RETURN, Ordinals) work. |

## Architecture

```
timechain-crypto.js   SHA-256, RIPEMD-160, secp256k1 (Jacobian coordinates, BigInt), ECDSA (low-S),
                      BIP 340 Schnorr, BIP 341 key-path tweak, bech32 / bech32m, Base58Check, WIF
timechain-ots.js      OpenTimestamps binary format: parser, serialiser, stamping, upgrade, attestation walk
timechain.js          UI: tabs, live network, block analysis, keys and signatures, mining, seal
style.css             dark theme
```

All cryptography is written out in plain JavaScript, on purpose, so that it can be read and studied. WebCrypto is used only to hash large files quickly in the seal module.

## Tests

```
node tests/vectors.js
```

Checks against official test vectors (BIP 173, BIP 340, BIP 341, BIP 350), Node's OpenSSL (SHA-256, ECDSA signatures), a real block header (block 979,725) and a real `.ots` receipt produced by the app, which is also accepted by the official `ots` client.

## Security notes

- Keys are **for teaching only** and the app uses testnet addresses: never use them for real funds. ECDSA uses a random nonce instead of RFC 6979; BIP 340 signatures follow the specification, including auxiliary randomness.
- The seal module never uploads files. OpenTimestamps is a technical proof of existence, not an eIDAS qualified timestamp.
- Network data come from mempool.space: when the user connects, their browser contacts that service directly.

## License

MIT © 2026 David Greco, [Studio Greco Ingegneria](https://www.studiogrecoingegneria.it/)
