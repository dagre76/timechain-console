/* Studio Greco Ingegneria — digital notary seal on the Bitcoin timechain, using the open
   OpenTimestamps protocol. The document never leaves the browser: only its SHA-256 fingerprint
   (with a random nonce) is sent to the public calendars, which anchor it into a Bitcoin block. */
(function (root) {
    'use strict';
    const T = root.TC;
    const MAGIC = T.concat(new Uint8Array([0]), T.utf8('OpenTimestamps'), new Uint8Array([0, 0]), T.utf8('Proof'), new Uint8Array([0, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94]));
    const TAG_PENDING = '83dfe30d2ef90c8e', TAG_BITCOIN = '0588960d73d71901';
    const CALENDARS = ['https://a.pool.opentimestamps.org', 'https://b.pool.opentimestamps.org', 'https://a.pool.eternitywall.com'];

    // ---------- serialization primitives ----------
    function varuint(n) { const o = []; do { let b = n & 0x7f; n = Math.floor(n / 128); if (n) b |= 0x80; o.push(b); } while (n); return new Uint8Array(o); }
    const varbytes = (b) => T.concat(varuint(b.length), b);
    class Reader {
        constructor(b) { this.b = b; this.i = 0; }
        byte() { if (this.i >= this.b.length) throw new Error('eof'); return this.b[this.i++]; }
        bytes(n) { if (this.i + n > this.b.length) throw new Error('eof'); const r = this.b.slice(this.i, this.i + n); this.i += n; return r; }
        varuint() { let v = 0, s = 1, b; do { b = this.byte(); v += (b & 0x7f) * s; s *= 128; } while (b & 0x80); return v; }
        varbytes(max = 8192) { const n = this.varuint(); if (n > max) throw new Error('too long'); return this.bytes(n); }
    }

    // ---------- operations ----------
    const BINARY = { 0xf0: 'append', 0xf1: 'prepend' };
    const UNARY = { 0x08: 'sha256', 0x03: 'ripemd160', 0xf2: 'reverse', 0xf3: 'hexlify' };
    function apply(tag, arg, msg) {
        switch (tag) {
            case 0xf0: return T.concat(msg, arg);
            case 0xf1: return T.concat(arg, msg);
            case 0x08: return T.sha256(msg);
            case 0x03: return T.ripemd160(msg);
            case 0xf2: return msg.slice().reverse();
            case 0xf3: return T.utf8(T.hex(msg));
            default: throw new Error('op ' + tag.toString(16));
        }
    }

    // A timestamp node: { atts: [...], ops: [{tag, arg, node}] }
    function readTimestamp(r) {
        const node = { atts: [], ops: [] };
        const child = (tag) => {
            if (tag === 0x00) {
                const t = T.hex(r.bytes(8)), payload = r.varbytes();
                const pr = new Reader(payload), att = { tag: t, payload };
                if (t === TAG_PENDING) att.uri = new TextDecoder().decode(pr.varbytes(1000));
                else if (t === TAG_BITCOIN) att.height = pr.varuint();
                node.atts.push(att);
            } else if (BINARY[tag]) {
                const arg = r.varbytes(4096); node.ops.push({ tag, arg, node: readTimestamp(r) });
            } else if (UNARY[tag]) {
                node.ops.push({ tag, arg: null, node: readTimestamp(r) });
            } else throw new Error('tag ' + tag.toString(16));
        };
        let tag = r.byte();
        while (tag === 0xff) { child(r.byte()); tag = r.byte(); }
        child(tag);
        return node;
    }
    function writeTimestamp(node) {
        const parts = [
            ...node.atts.map(a => T.concat(new Uint8Array([0]), T.fromHex(a.tag), varbytes(a.payload))),
            ...node.ops.map(o => T.concat(new Uint8Array([o.tag]), o.arg ? varbytes(o.arg) : new Uint8Array(0), writeTimestamp(o.node)))
        ];
        const out = [];
        parts.forEach((p, i) => { if (i < parts.length - 1) out.push(new Uint8Array([0xff])); out.push(p); });
        return T.concat(...out);
    }

    function parse(bytes) {
        const r = new Reader(bytes);
        const head = r.bytes(MAGIC.length);
        if (T.hex(head) !== T.hex(MAGIC)) throw new Error('not an .ots file');
        if (r.varuint() !== 1) throw new Error('version');
        const op = r.byte(); if (op !== 0x08) throw new Error('only SHA-256 files are supported');
        const digest = r.bytes(32);
        return { digest, tree: readTimestamp(r) };
    }
    const serialize = (p) => T.concat(MAGIC, varuint(1), new Uint8Array([0x08]), p.digest, writeTimestamp(p.tree));

    // Walk the tree: every attestation with the message it commits to
    function attestations(p) {
        const out = [];
        (function walk(node, msg, parent) {
            node.atts.forEach(a => out.push({ att: a, msg, node }));
            node.ops.forEach(o => walk(o.node, apply(o.tag, o.arg, msg), node));
        })(p.tree, p.digest);
        return out;
    }

    // ---------- network ----------
    async function stamp(digest) {
        const nonce = new Uint8Array(16); root.crypto.getRandomValues(nonce);
        const commitment = T.sha256(T.concat(digest, nonce));
        const replies = await Promise.all(CALENDARS.map(c => fetch(c + '/digest', {
            method: 'POST', headers: { Accept: 'application/vnd.opentimestamps.v1' }, body: commitment
        }).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)));
        const subs = [];
        replies.forEach(b => { if (!b) return; try { subs.push(readTimestamp(new Reader(new Uint8Array(b)))); } catch (e) { /* skip */ } });
        if (!subs.length) throw new Error('no calendar answered');
        const merged = { atts: [], ops: [] }; subs.forEach(s => { merged.atts.push(...s.atts); merged.ops.push(...s.ops); });
        const tree = { atts: [], ops: [{ tag: 0xf0, arg: nonce, node: { atts: [], ops: [{ tag: 0x08, arg: null, node: merged }] } }] };
        return { digest, tree, calendars: subs.length };
    }

    // Ask the calendars whether pending attestations have been anchored in a block yet
    async function upgrade(p) {
        let changed = 0;
        const pend = attestations(p).filter(x => x.att.tag === TAG_PENDING && /^https:\/\/[a-z0-9.-]+(\/[\w.-]*)*$/i.test(x.att.uri));
        await Promise.all(pend.map(async ({ att, msg, node }) => {
            try {
                const r = await fetch(att.uri + '/timestamp/' + T.hex(msg), { headers: { Accept: 'application/vnd.opentimestamps.v1' } });
                if (!r.ok) return;
                const sub = readTimestamp(new Reader(new Uint8Array(await r.arrayBuffer())));
                const hasBtc = (function f(n) { return n.atts.some(a => a.tag === TAG_BITCOIN) || n.ops.some(o => f(o.node)); })(sub);
                if (!hasBtc) return;
                node.atts.splice(node.atts.indexOf(att), 1);
                node.atts.push(...sub.atts); node.ops.push(...sub.ops); changed++;
            } catch (e) { /* still pending */ }
        }));
        return changed;
    }

    root.OTS = { parse, serialize, attestations, stamp, upgrade, TAG_PENDING, TAG_BITCOIN, CALENDARS };
})(typeof window !== 'undefined' ? window : globalThis);
