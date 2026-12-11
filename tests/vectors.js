// Test vectors for the cryptography in Timechain Console. Run: node tests/vectors.js
'use strict';
const fs = require('fs'), path = require('path'), nodeCrypto = require('crypto');
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: nodeCrypto.webcrypto }); // Node 18+ already has it
require('../timechain-crypto.js'); require('../timechain-ots.js');
const T = globalThis.TC, O = globalThis.OTS, H = T.fromHex;
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) failed++; };

// SHA-256 and RIPEMD-160 against Node's implementation
for (const s of ['', 'abc', 'a'.repeat(1000)]) {
    check(`sha256 (${s.length} bytes)`, T.hex(T.sha256(T.utf8(s))) === nodeCrypto.createHash('sha256').update(s).digest('hex'));
}
check('ripemd160("abc")', T.hex(T.ripemd160(T.utf8('abc'))) === '8eb208f7e05d987a9b044a8e98c6b087f15a0bfc');

// secp256k1, HASH160 and bech32 (BIP 173 example: private key 1)
const pub1 = T.compress(T.mul(1n));
check('pubkey(1) = G', T.hex(pub1) === '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798');
const h160 = T.ripemd160(T.sha256(pub1));
check('BIP173 P2WPKH mainnet', T.segwitAddress('bc', 0, h160) === 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
check('BIP173 P2WPKH testnet', T.segwitAddress('tb', 0, h160) === 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx');
check('WIF testnet of key 1', T.wifTestnet(1n) === 'cMahea7zqjxrtgAbB7LSGbcQUr1uX1ojuat9jZodMN87JcbXMTcA');

// ECDSA: our signatures verified by Node/OpenSSL
for (let i = 0; i < 5; i++) {
    const k = T.randomKey(), Q = T.mul(k), m = T.sha256(T.utf8('msg' + i)), sg = T.sign(m, k);
    const enc = x => { let b = Buffer.from(x.toString(16).padStart(64, '0'), 'hex'); while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.slice(1); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return Buffer.concat([Buffer.from([2, b.length]), b]); };
    const body = Buffer.concat([enc(sg.r), enc(sg.s)]), der = Buffer.concat([Buffer.from([0x30, body.length]), body]);
    const jwk = { kty: 'EC', crv: 'secp256k1', x: Buffer.from(Q[0].toString(16).padStart(64, '0'), 'hex').toString('base64url'), y: Buffer.from(Q[1].toString(16).padStart(64, '0'), 'hex').toString('base64url') };
    check(`ECDSA #${i} verified by OpenSSL`, nodeCrypto.createVerify('SHA256').update('msg' + i).verify(nodeCrypto.createPublicKey({ key: jwk, format: 'jwk' }), der));
}

// BIP 340 official vectors 0 and 1
let sig = T.schnorrSign(H('00'.repeat(32)), 3n, H('00'.repeat(32)));
check('BIP340 vector 0', T.hex(sig) === 'e907831f80848d1069a5371b402410364bdf1c5f8307b0084c55f1ce2dca821525f66a4a85ea8b71e482a74f382d2ce5ebeee8fdb2172f477df4900d310536c0');
const sk1 = 0xB7E151628AED2A6ABF7158809CF4F3C762E7160F38B4DA56A784D9045190CFEFn, m1 = H('243F6A8885A308D313198A2E03707344A4093822299F31D0082EFA98EC4E6C89');
sig = T.schnorrSign(m1, sk1, H('00'.repeat(31) + '01'));
check('BIP340 vector 1', T.hex(sig) === '6896bd60eeae296db48a229ff71dfe071bde413e6d43f917dc8dcf8c78de33418906d11ac976abccb20b091292bff4ea897efcb639ea871cfa95f6de339e4b0a');
check('BIP340 verify', T.schnorrVerify(m1, T.xonly(T.mul(sk1)), sig));
const bad = sig.slice(); bad[10] ^= 1;
check('BIP340 rejects a tampered signature', !T.schnorrVerify(m1, T.xonly(T.mul(sk1)), bad));

// BIP 341 key-path tweak and BIP 350 bech32m address
const q = T.taprootTweak(H('d6889cb081036e0faefa3a35157ad71086b123b2b144b649798b494c300a961d'));
check('BIP341 tweaked key', T.hex(q) === '53a1f6e454df1aa2776a2814a721372d6258050de330b3c6d10ee8f4e0dda343');
check('BIP350 P2TR address', T.segwitAddressM('bc', 1, q) === 'bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5');

// Block header hash (block 979,725)
const hdr = '0000ff3fad94afe3684c871dce225e5659911a6a1b7edda4f8cc01000000000000000000206af36fc992692fc4bf1b8702f8be0a5ae750fa7d9f38f4312aaf9f6bebe3772a751c6ba3f00117d1e383b2';
check('block header double SHA-256', T.hex(T.sha256d(H(hdr)).reverse()) === '00000000000000000001a751faa90b9ac64fb8aec2db8ec417c980263ab155ca');

// OpenTimestamps: a real receipt produced by this app, parsed and re-serialised byte for byte
const ots = new Uint8Array(fs.readFileSync(path.join(__dirname, 'sample.txt.ots')));
const proof = O.parse(ots);
check('OTS digest matches the file', T.hex(proof.digest) === nodeCrypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'sample.txt'))).digest('hex'));
check('OTS round trip', T.hex(O.serialize(proof)) === T.hex(ots));
check('OTS has 3 calendar attestations', O.attestations(proof).length === 3);

console.log(failed ? `\n${failed} test(s) failed` : '\nAll tests passed');
process.exit(failed ? 1 : 0);
