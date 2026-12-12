// Tests for the independent checks in Timechain Inspector, on real transactions. Run: node tests/inspector.js
'use strict';
const fs = require('fs'), path = require('path');
require('../timechain-crypto.js');
// Minimal DOM stand-in: the Inspector only needs it to start, the checks themselves are pure functions
const el = () => ({ addEventListener() {}, value: '', scrollIntoView() {} });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'en' }, getElementById: el, currentScript: null };
globalThis.location = { search: '' };
require('../timechain-inspector.js');
const { txidFromHex, merkleRoot, parseHeader } = globalThis.TCI;
const V = JSON.parse(fs.readFileSync(path.join(__dirname, 'inspector-vectors.json'), 'utf8'));
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) failed++; };

// Genesis block header: hash and proof of work
const g = parseHeader('0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c');
check('genesis header hash', g.hash === '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
check('genesis proof of work', g.pow && g.time === 1231006505 && g.nonce === 2083236893);

for (const [id, v] of Object.entries(V)) {
    const t = txidFromHex(v.hex), m = merkleRoot(id, v.proof), h = parseHeader(v.header);
    const tag = `${id.slice(0, 8)} (block ${v.proof.block_height}${t.segwit ? ', SegWit' : ''})`;
    check(`${tag}: txid from raw bytes`, t.txid === id);
    check(`${tag}: Merkle proof reaches the header root`, m.root === h.merkle);
    check(`${tag}: header hash = block id`, h.hash === v.block);
    check(`${tag}: proof of work below target`, h.pow);
    const wrong = { ...v.proof, pos: v.proof.pos ^ 1 };
    check(`${tag}: a wrong position is rejected`, merkleRoot(id, wrong).root !== h.merkle);
}
const bad = V[Object.keys(V)[0]].hex.replace(/ffffffff/, 'fffffffe');
check('a modified transaction gets a different txid', txidFromHex(bad).txid !== Object.keys(V)[0]);

console.log(failed ? `\n${failed} test(s) failed` : '\nAll tests passed');
process.exit(failed ? 1 : 0);
