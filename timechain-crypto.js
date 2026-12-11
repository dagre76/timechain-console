/* Studio Greco Ingegneria — the cryptography behind the Bitcoin timechain, written out in plain JavaScript
   for teaching: SHA-256, RIPEMD-160, secp256k1, ECDSA and bech32. Educational code, not for real funds. */
(function (root) {
    'use strict';

    // ---------- bytes and hex ----------
    const hex = (u8) => Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
    const fromHex = (h) => { const a = new Uint8Array(h.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; };
    const utf8 = (s) => new TextEncoder().encode(s);
    const concat = (...arrs) => { const n = arrs.reduce((s, a) => s + a.length, 0); const o = new Uint8Array(n); let p = 0; arrs.forEach(a => { o.set(a, p); p += a.length; }); return o; };

    // ---------- SHA-256 (synchronous, fast enough for a mining demo) ----------
    const K = new Uint32Array([
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
    const W = new Uint32Array(64);
    function sha256(msg) {
        const l = msg.length, nb = ((l + 9 + 63) >> 6) << 6;
        const m = new Uint8Array(nb); m.set(msg); m[l] = 0x80;
        const bits = l * 8; const dv = new DataView(m.buffer);
        dv.setUint32(nb - 4, bits >>> 0); dv.setUint32(nb - 8, Math.floor(bits / 0x100000000));
        let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
        for (let o = 0; o < nb; o += 64) {
            for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
            for (let i = 16; i < 64; i++) {
                const a = W[i - 15], b = W[i - 2];
                const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
                const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
                W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
            }
            let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
            for (let i = 0; i < 64; i++) {
                const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
                const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
                const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
                const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
            h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
        }
        const out = new Uint8Array(32), ov = new DataView(out.buffer);
        [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => ov.setUint32(i * 4, v >>> 0));
        return out;
    }
    const sha256d = (m) => sha256(sha256(m));

    // ---------- RIPEMD-160 ----------
    function ripemd160(msg) {
        const r1 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8, 3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2, 4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13];
        const r2 = [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2, 15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14, 12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11];
        const s1 = [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12, 11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12, 9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6];
        const s2 = [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11, 9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8, 8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11];
        const K1 = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e], K2 = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
        const f = (j, x, y, z) => j < 16 ? x ^ y ^ z : j < 32 ? (x & y) | (~x & z) : j < 48 ? (x | ~y) ^ z : j < 64 ? (x & z) | (y & ~z) : x ^ (y | ~z);
        const rol = (x, n) => (x << n) | (x >>> (32 - n));
        const l = msg.length, nb = ((l + 9 + 63) >> 6) << 6;
        const m = new Uint8Array(nb); m.set(msg); m[l] = 0x80;
        const dv = new DataView(m.buffer); dv.setUint32(nb - 8, (l * 8) >>> 0, true); dv.setUint32(nb - 4, Math.floor(l * 8 / 0x100000000), true);
        let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
        const X = new Array(16);
        for (let o = 0; o < nb; o += 64) {
            for (let i = 0; i < 16; i++) X[i] = dv.getUint32(o + i * 4, true);
            let al = h0, bl = h1, cl = h2, dl = h3, el = h4, ar = h0, br = h1, cr = h2, dr = h3, er = h4;
            for (let j = 0; j < 80; j++) {
                let t = (rol((al + f(j, bl, cl, dl) + X[r1[j]] + K1[j >> 4]) | 0, s1[j]) + el) | 0;
                al = el; el = dl; dl = rol(cl, 10); cl = bl; bl = t;
                t = (rol((ar + f(79 - j, br, cr, dr) + X[r2[j]] + K2[j >> 4]) | 0, s2[j]) + er) | 0;
                ar = er; er = dr; dr = rol(cr, 10); cr = br; br = t;
            }
            const t = (h1 + cl + dr) | 0;
            h1 = (h2 + dl + er) | 0; h2 = (h3 + el + ar) | 0; h3 = (h4 + al + br) | 0; h4 = (h0 + bl + cr) | 0; h0 = t;
        }
        const out = new Uint8Array(20), ov = new DataView(out.buffer);
        [h0, h1, h2, h3, h4].forEach((v, i) => ov.setUint32(i * 4, v >>> 0, true));
        return out;
    }

    // ---------- secp256k1 ----------
    const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
    const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
    const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
    const mod = (a, m = P) => { const r = a % m; return r >= 0n ? r : r + m; };
    function inv(a, m = P) { let [lm, hm, low, high] = [1n, 0n, mod(a, m), m]; while (low > 1n) { const q = high / low; [lm, hm] = [hm - lm * q, lm]; [low, high] = [high - low * q, low]; } return mod(lm, m); }
    // Jacobian coordinates keep point multiplication fast enough in the browser
    function jDouble([x, y, z]) {
        if (y === 0n) return [0n, 0n, 0n];
        const ys = mod(y * y), s = mod(4n * x * ys), m = mod(3n * x * x);
        const nx = mod(m * m - 2n * s), ny = mod(m * (s - nx) - 8n * ys * ys), nz = mod(2n * y * z);
        return [nx, ny, nz];
    }
    function jAdd(p, q) {
        if (p[2] === 0n) return q; if (q[2] === 0n) return p;
        const z1s = mod(p[2] * p[2]), z2s = mod(q[2] * q[2]);
        const u1 = mod(p[0] * z2s), u2 = mod(q[0] * z1s), s1 = mod(p[1] * z2s * q[2]), s2 = mod(q[1] * z1s * p[2]);
        if (u1 === u2) return s1 === s2 ? jDouble(p) : [0n, 0n, 0n];
        const h = mod(u2 - u1), r = mod(s2 - s1), h2 = mod(h * h), h3 = mod(h * h2), u1h2 = mod(u1 * h2);
        const nx = mod(r * r - h3 - 2n * u1h2), ny = mod(r * (u1h2 - nx) - s1 * h3), nz = mod(h * p[2] * q[2]);
        return [nx, ny, nz];
    }
    function mul(k, pt = G) {
        let r = [0n, 0n, 0n], a = [pt[0], pt[1], 1n];
        while (k > 0n) { if (k & 1n) r = jAdd(r, a); a = jDouble(a); k >>= 1n; }
        if (r[2] === 0n) return null;
        const zi = inv(r[2]), zi2 = mod(zi * zi);
        return [mod(r[0] * zi2), mod(r[1] * zi2 * zi)];
    }
    const big = (u8) => BigInt('0x' + (hex(u8) || '0'));
    const toBytes = (n, len = 32) => fromHex(n.toString(16).padStart(len * 2, '0'));
    const compress = (pt) => concat(new Uint8Array([pt[1] & 1n ? 3 : 2]), toBytes(pt[0]));
    function randomKey() {
        for (;;) { const b = new Uint8Array(32); (root.crypto || globalThis.crypto).getRandomValues(b); const k = big(b); if (k > 0n && k < N) return k; }
    }
    // ECDSA with a random nonce (fine for a demo; real wallets use RFC 6979)
    function sign(hash32, d) {
        const z = big(hash32);
        for (;;) {
            const k = randomKey(), R = mul(k), r = mod(R[0], N);
            if (r === 0n) continue;
            let s = mod(inv(k, N) * (z + r * d), N);
            if (s === 0n) continue;
            if (s > N / 2n) s = N - s; // low-S, as Bitcoin requires
            return { r, s, R };
        }
    }
    function verify(hash32, sig, Q) {
        const { r, s } = sig; if (r <= 0n || r >= N || s <= 0n || s >= N) return false;
        const z = big(hash32), w = inv(s, N);
        const p1 = mul(mod(z * w, N)), p2 = mul(mod(r * w, N), Q);
        const sum = jAdd([p1[0], p1[1], 1n], [p2[0], p2[1], 1n]);
        if (sum[2] === 0n) return false;
        const zi = inv(sum[2]); const x = mod(sum[0] * zi * zi);
        return mod(x, N) === r;
    }

    // ---------- bech32 (BIP 173) ----------
    const CH = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
    function polymod(v) { const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1; for (const x of v) { const b = c >> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >> i) & 1) c ^= GEN[i]; } return c; }
    const hrpExpand = (h) => [...[...h].map(c => c.charCodeAt(0) >> 5), 0, ...[...h].map(c => c.charCodeAt(0) & 31)];
    function convertBits(data, from, to) { let acc = 0, bits = 0; const out = [], maxv = (1 << to) - 1; for (const v of data) { acc = (acc << from) | v; bits += from; while (bits >= to) { bits -= to; out.push((acc >> bits) & maxv); } } if (bits) out.push((acc << (to - bits)) & maxv); return out; }
    function segwitAddress(hrp, version, program) {
        const data = [version, ...convertBits(program, 8, 5)];
        const pm = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
        const chk = []; for (let i = 0; i < 6; i++) chk.push((pm >> (5 * (5 - i))) & 31);
        return hrp + '1' + [...data, ...chk].map(d => CH[d]).join('');
    }

    // ---------- Base58Check and WIF (Wallet Import Format) ----------
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    function base58check(payload) {
        const data = concat(payload, sha256d(payload).slice(0, 4));
        let n = big(data), out = '';
        while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
        for (const b of data) { if (b === 0) out = '1' + out; else break; }
        return out;
    }
    // testnet WIF of a compressed key: 0xef + key + 0x01
    const wifTestnet = (k) => base58check(concat(new Uint8Array([0xef]), toBytes(k), new Uint8Array([1])));

    // ---------- Schnorr signatures (BIP 340) and Taproot (BIP 341, BIP 350) ----------
    function powmod(b, e, m) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
    function liftX(x) {
        const c = mod(x * x * x + 7n), y = powmod(c, (P + 1n) / 4n, P);
        if (mod(y * y) !== c) return null;
        return [x, y & 1n ? P - y : y];
    }
    const tagged = (tag, ...msgs) => { const t = sha256(utf8(tag)); return sha256(concat(t, t, ...msgs)); };
    const xonly = (pt) => toBytes(pt[0]);
    function schnorrSign(msg, d0, aux) {
        const Pp = mul(d0); const d = Pp[1] & 1n ? N - d0 : d0;
        const t = toBytes(d ^ big(tagged('BIP0340/aux', aux)));
        const k0 = mod(big(tagged('BIP0340/nonce', t, xonly(Pp), msg)), N);
        if (k0 === 0n) throw new Error('k');
        const R = mul(k0); const k = R[1] & 1n ? N - k0 : k0;
        const e = mod(big(tagged('BIP0340/challenge', xonly(R), xonly(Pp), msg)), N);
        return concat(xonly(R), toBytes(mod(k + e * d, N)));
    }
    function schnorrVerify(msg, pubx, sig) {
        const Pp = liftX(big(pubx)); if (!Pp) return false;
        const r = big(sig.slice(0, 32)), s = big(sig.slice(32, 64));
        if (r >= P || s >= N) return false;
        const e = mod(big(tagged('BIP0340/challenge', sig.slice(0, 32), pubx, msg)), N);
        const a = mul(s), b = mul(N - e, Pp);
        if (!a || !b) return false;
        const sum = jAdd([a[0], a[1], 1n], [b[0], b[1], 1n]);
        if (sum[2] === 0n) return false;
        const zi = inv(sum[2]), zi2 = mod(zi * zi), x = mod(sum[0] * zi2), y = mod(sum[1] * zi2 * zi);
        return !(y & 1n) && x === r;
    }
    // Key-path-only Taproot output key: Q = P + H_TapTweak(P)·G
    function taprootTweak(pubx) {
        const Pp = liftX(big(pubx)), t = big(tagged('TapTweak', pubx));
        const T = mul(t), Q = jAdd([Pp[0], Pp[1], 1n], [T[0], T[1], 1n]);
        const zi = inv(Q[2]), zi2 = mod(zi * zi);
        return toBytes(mod(Q[0] * zi2));
    }
    function segwitAddressM(hrp, version, program) { // bech32m (BIP 350) for witness v1+
        const data = [version, ...convertBits(program, 8, 5)];
        const pm = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ 0x2bc830a3;
        const chk = []; for (let i = 0; i < 6; i++) chk.push((pm >> (5 * (5 - i))) & 31);
        return hrp + '1' + [...data, ...chk].map(d => CH[d]).join('');
    }

    root.TC = { base58check, wifTestnet, schnorrSign, schnorrVerify, taprootTweak, segwitAddressM, xonly, liftX, hex, fromHex, utf8, concat, sha256, sha256d, ripemd160, mul, compress, randomKey, sign, verify, segwitAddress, toBytes, big, N, G };
})(typeof window !== 'undefined' ? window : globalThis);
