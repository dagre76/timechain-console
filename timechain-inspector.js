/* Studio Greco Ingegneria — Timechain Inspector.
   Looks up a transaction, an address or a block through the public mempool.space API (only when the
   visitor searches) and re-checks the data independently in the browser: transaction id from the raw
   bytes, Merkle inclusion proof, block header hash and proof of work. Needs timechain-crypto.js. */
(function () {
    'use strict';
    const T = window.TC;
    const box = document.getElementById('tci');
    if (!T || !box) return;
    const it = document.documentElement.lang !== 'en';
    const API = 'https://mempool.space/api';
    const OTS_SRC = document.currentScript ? new URL('timechain-ots.js', document.currentScript.src).href : '/timechain-ots.js';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const nf = (x, d = 0) => Number(x).toLocaleString(it ? 'it-IT' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
    const btc = (sat) => { const v = sat / 1e8; return nf(v, v >= 1 ? 4 : 8).replace(/([.,]\d*?)0+$/, '$1').replace(/[.,]$/, '') + ' BTC'; };
    const eur = (x) => x.toLocaleString(it ? 'it-IT' : 'en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: x < 100 ? 2 : 0 });
    const when = (ts) => new Date(ts * 1000).toLocaleString(it ? 'it-IT' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' });
    const short = (s, n = 10) => s.length > 2 * n + 3 ? s.slice(0, n) + '…' + s.slice(-n) : s;
    const rev = (h) => h.match(/../g).reverse().join('');
    const getJSON = (p) => fetch(API + p).then(r => { if (!r.ok) throw r.status; return r.json(); });
    const getText = (p) => fetch(API + p).then(r => { if (!r.ok) throw r.status; return r.text(); });

    const L = it ? {
        searching: 'Ricerca nella timechain…', notFound: 'Nessun risultato: controlla il codice. Puoi cercare l\'identificativo di una transazione (64 caratteri), un indirizzo o il numero di un blocco.', netFail: 'Il servizio dati non risponde in questo momento. Riprova tra poco.',
        tx: 'Transazione', addr: 'Indirizzo', block: 'Blocco',
        confirmed: n => `Confermata · ${nf(n)} ${n === 1 ? 'conferma' : 'conferme'}`, pending: 'In attesa di conferma',
        f_status: 'Stato', f_time: 'Data e ora', f_block: 'Blocco', f_amount: 'Importo trasferito', f_fee: 'Commissione', f_size: 'Dimensione', f_type: 'Tipo', f_eur: 'Controvalore alla data', f_inputs: 'Provenienza', f_outputs: 'Destinazione',
        eurNa: 'non disponibile per quella data', feeRate: r => `${nf(r, 1)} sat/vB`, vbytes: v => `${nf(v)} vB`,
        coinbase: 'Nuova emissione (ricompensa del blocco)', change: 'resto probabile',
        sentence: (n, outs, amt, blk, d) => `Questa transazione ha trasferito <b>${amt}</b> verso ${outs === 1 ? 'un destinatario' : `<b>${outs}</b> destinazioni`}${blk ? `, ed è stata registrata nel blocco <b>${blk}</b> il <b>${d}</b>` : ', ed è in attesa di essere inclusa in un blocco'}. Usa <b>${n}</b> ${n === 1 ? 'fondo' : 'fondi'} in ingresso.`,
        verifyTitle: 'Verifica indipendente', verifyIntro: 'I dati arrivano da un servizio pubblico, ma l\'Inspector non si fida: rifà i calcoli qui, nel tuo browser, con la stessa crittografia usata dalla rete.',
        v1: 'Identità della transazione', v1ok: 'L\'impronta dei dati grezzi coincide con l\'identificativo: la transazione è esattamente questa, byte per byte.', v1ko: 'L\'impronta dei dati grezzi NON coincide con l\'identificativo.',
        v1how: 'L\'identificativo (txid) di una transazione è il suo hash SHA-256 doppio. L\'Inspector scarica i byte della transazione, toglie la parte delle firme (che dal 2017 non entra nell\'identificativo) e ricalcola l\'impronta.',
        v2: 'Inclusione nel blocco', v2ok: n => `Seguendo ${n} ${n === 1 ? 'passaggio' : 'passaggi'} di hash si arriva esattamente al Merkle root scritto nel blocco: la transazione è dentro quel blocco.`, v2ko: 'Il percorso di hash non porta al Merkle root del blocco.',
        v2how: 'Le transazioni di un blocco sono riassunte in un albero di hash (albero di Merkle). Per dimostrare che una transazione ne fa parte bastano pochi hash "fratelli": combinandoli uno alla volta si deve ottenere la radice scritta nell\'intestazione del blocco.',
        v3: 'Autenticità del blocco', v3ok: z => `L'impronta degli 80 byte dell'intestazione coincide con l'identificativo del blocco e inizia con ${z} zeri: rispetta la prova di lavoro richiesta.`, v3ko: 'L\'intestazione del blocco non è valida.',
        v3how: 'Ogni blocco ha un\'intestazione di 80 byte con data, Merkle root, riferimento al blocco precedente e un numero (nonce). Il suo hash deve essere minore di una soglia: trovarlo ha richiesto un\'enorme quantità di calcolo. L\'Inspector lo ricalcola e confronta con la soglia.',
        v4: 'Profondità nella catena', v4ok: n => `Sopra questo blocco ne sono stati aggiunti altri ${nf(n - 1)}. Per alterare la transazione bisognerebbe rifare il lavoro di tutti, più veloce del resto della rete: in pratica impossibile.`, v4pend: 'La transazione non è ancora in un blocco: finché non viene confermata può ancora essere sostituita o scartata.',
        v4how: 'Ogni blocco contiene l\'impronta del precedente, quindi i blocchi formano una catena: le conferme sono il numero di blocchi costruiti sopra quello della transazione. Di solito 6 conferme si considerano definitive.',
        show: 'Mostra i calcoli', computed: 'calcolato', expected: 'atteso', target: 'soglia',
        watch: 'Segui le conferme', watching: n => `In osservazione: ${nf(n)} ${n === 1 ? 'conferma' : 'conferme'}. Aggiornamento ogni 30 secondi.`, watchDone: '✓ La transazione ha raggiunto 6 conferme.',
        report: 'Rapporto di verifica', reportText: 'Un documento con i dati della transazione e tutti i passaggi crittografici della verifica, da stampare o salvare in PDF. Puoi sigillarlo nella timechain: così il rapporto stesso resta datato e non modificabile.',
        print: 'Rapporto stampabile', seal: 'Sigilla il rapporto nella timechain →', sealing: 'Invio dell\'impronta del rapporto ai calendari OpenTimestamps…', sealed: n => `✓ Rapporto sigillato da ${n} calendari. Conserva insieme il file .html e la ricevuta .ots: puoi verificarli con il <a href="https://www.studiogrecoingegneria.it/strumenti/sigillo-notarile/" target="_blank" rel="noopener">sigillo notarile</a>.`, sealFail: 'Nessun calendario ha risposto. Riprova tra poco.',
        a_balance: 'Saldo', a_received: 'Ricevuto in totale', a_count: 'Transazioni', a_type: 'Tipo di indirizzo', a_pending: 'in attesa', a_recent: 'Movimenti più recenti', a_in: 'entrata', a_out: 'uscita', a_note: 'Un indirizzo è come un IBAN monouso: chiunque può vederne i movimenti, ma non sapere a chi appartiene. Per la privacy, le buone pratiche prevedono un indirizzo nuovo per ogni pagamento.',
        b_hash: 'Identificativo', b_txs: 'Transazioni', b_size: 'Dimensione', b_miner: 'Ricompensa e commissioni', b_prev: 'Blocco precedente',
        open: 'Apri', examples: 'Esempi:', exPizza: 'La transazione della pizza (2010)', exRecent: 'Una transazione Taproot recente', exGenesis: 'Il primo blocco (2009)', exAddr: 'Un indirizzo',
        rep: { title: 'Rapporto di verifica di una transazione', gen: 'Generato il', src: 'Fonte dei dati: mempool.space (API pubblica). Verifica crittografica eseguita localmente da Timechain Inspector, Studio Greco Ingegneria.', steps: 'Verifiche', data: 'Dati della transazione', note: 'Il rapporto riporta lo stato della transazione al momento della generazione.' }
    } : {
        searching: 'Searching the timechain…', notFound: 'No results: check the code. You can search for a transaction id (64 characters), an address or a block number.', netFail: 'The data service is not answering right now. Please try again shortly.',
        tx: 'Transaction', addr: 'Address', block: 'Block',
        confirmed: n => `Confirmed · ${nf(n)} confirmation${n === 1 ? '' : 's'}`, pending: 'Awaiting confirmation',
        f_status: 'Status', f_time: 'Date and time', f_block: 'Block', f_amount: 'Amount transferred', f_fee: 'Fee', f_size: 'Size', f_type: 'Type', f_eur: 'Value on that date', f_inputs: 'From', f_outputs: 'To',
        eurNa: 'not available for that date', feeRate: r => `${nf(r, 1)} sat/vB`, vbytes: v => `${nf(v)} vB`,
        coinbase: 'New issuance (block reward)', change: 'likely change',
        sentence: (n, outs, amt, blk, d) => `This transaction transferred <b>${amt}</b> to ${outs === 1 ? 'one recipient' : `<b>${outs}</b> destinations`}${blk ? `, and was recorded in block <b>${blk}</b> on <b>${d}</b>` : ', and is waiting to be included in a block'}. It spends <b>${n}</b> incoming fund${n === 1 ? '' : 's'}.`,
        verifyTitle: 'Independent verification', verifyIntro: 'The data come from a public service, but the Inspector does not trust it: it redoes the calculations here, in your browser, with the same cryptography the network uses.',
        v1: 'Transaction identity', v1ok: 'The fingerprint of the raw data matches the id: the transaction is exactly this one, byte for byte.', v1ko: 'The fingerprint of the raw data does NOT match the id.',
        v1how: 'A transaction id (txid) is its double SHA-256 hash. The Inspector downloads the transaction bytes, removes the signature part (which since 2017 is not part of the id) and recomputes the fingerprint.',
        v2: 'Inclusion in the block', v2ok: n => `Following ${n} hashing step${n === 1 ? '' : 's'} leads exactly to the Merkle root written in the block: the transaction is inside that block.`, v2ko: 'The hash path does not lead to the block\'s Merkle root.',
        v2how: 'The transactions in a block are summarised in a tree of hashes (a Merkle tree). Proving that a transaction belongs to it takes just a few "sibling" hashes: combining them one at a time must produce the root written in the block header.',
        v3: 'Block authenticity', v3ok: z => `The fingerprint of the 80-byte header matches the block id and starts with ${z} zeros: it meets the required proof of work.`, v3ko: 'The block header is not valid.',
        v3how: 'Every block has an 80-byte header with the date, the Merkle root, a reference to the previous block and a number (nonce). Its hash must be below a threshold: finding it took an enormous amount of computation. The Inspector recomputes it and compares it with the threshold.',
        v4: 'Depth in the chain', v4ok: n => `${nf(n - 1)} more blocks have been added on top of this one. Altering the transaction would mean redoing the work of all of them, faster than the rest of the network: practically impossible.`, v4pend: 'The transaction is not in a block yet: until it is confirmed it can still be replaced or dropped.',
        v4how: 'Each block contains the fingerprint of the previous one, so blocks form a chain: confirmations are the number of blocks built on top of the transaction\'s block. Six confirmations are usually considered final.',
        show: 'Show the calculations', computed: 'computed', expected: 'expected', target: 'threshold',
        watch: 'Follow confirmations', watching: n => `Watching: ${nf(n)} confirmation${n === 1 ? '' : 's'}. Refreshed every 30 seconds.`, watchDone: '✓ The transaction has reached 6 confirmations.',
        report: 'Verification report', reportText: 'A document with the transaction data and every cryptographic step of the verification, to print or save as PDF. You can seal it in the timechain, so that the report itself stays dated and unalterable.',
        print: 'Printable report', seal: 'Seal the report in the timechain →', sealing: 'Sending the report fingerprint to the OpenTimestamps calendars…', sealed: n => `✓ Report sealed by ${n} calendars. Keep the .html file and the .ots receipt together: you can verify them with the <a href="https://www.studiogrecoingegneria.it/en/tools/notary-seal/" target="_blank" rel="noopener">notary seal</a>.`, sealFail: 'No calendar answered. Please try again shortly.',
        a_balance: 'Balance', a_received: 'Total received', a_count: 'Transactions', a_type: 'Address type', a_pending: 'pending', a_recent: 'Most recent movements', a_in: 'in', a_out: 'out', a_note: 'An address is like a single-use account number: anyone can see its movements, but not who owns it. For privacy, good practice is a new address for every payment.',
        b_hash: 'Id', b_txs: 'Transactions', b_size: 'Size', b_miner: 'Reward and fees', b_prev: 'Previous block',
        open: 'Open', examples: 'Examples:', exPizza: 'The pizza transaction (2010)', exRecent: 'A recent Taproot transaction', exGenesis: 'The first block (2009)', exAddr: 'An address',
        rep: { title: 'Transaction verification report', gen: 'Generated on', src: 'Data source: mempool.space (public API). Cryptographic verification performed locally by Timechain Inspector, Studio Greco Ingegneria.', steps: 'Checks', data: 'Transaction data', note: 'The report shows the status of the transaction at the time it was generated.' }
    };
    const TYPES = {
        p2pkh: 'Legacy (P2PKH)', p2sh: 'Script (P2SH)', v0_p2wpkh: 'SegWit (P2WPKH)', v0_p2wsh: 'SegWit script (P2WSH)',
        v1_p2tr: 'Taproot (P2TR)', p2pk: it ? 'Chiave pubblica (P2PK)' : 'Public key (P2PK)', op_return: it ? 'Dati (OP_RETURN)' : 'Data (OP_RETURN)', multisig: 'Multisig'
    };
    const typeName = (t) => TYPES[t] || (it ? 'Altro' : 'Other');
    const addrType = (a) => /^bc1p/.test(a) ? 'v1_p2tr' : /^bc1q/.test(a) ? (a.length > 50 ? 'v0_p2wsh' : 'v0_p2wpkh') : /^3/.test(a) ? 'p2sh' : /^1/.test(a) ? 'p2pkh' : '';

    // ------------------------------------------------------------------
    // Cryptographic checks (pure functions)
    // ------------------------------------------------------------------
    function txidFromHex(hex) {
        const b = T.fromHex(hex); let i = 0;
        const varint = () => { const f = b[i++]; if (f < 0xfd) return f; const n = f === 0xfd ? 2 : f === 0xfe ? 4 : 8; let v = 0; for (let k = 0; k < n; k++) v += b[i + k] * 2 ** (8 * k); i += n; return v; };
        i = 4;
        const segwit = b[4] === 0 && b[5] === 1;
        if (segwit) i = 6;
        const ioStart = i;
        const nin = varint();
        for (let k = 0; k < nin; k++) { i += 36; const l = varint(); i += l + 4; }
        const nout = varint();
        for (let k = 0; k < nout; k++) { i += 8; const l = varint(); i += l; }
        const ioEnd = i;
        const stripped = segwit ? T.concat(b.slice(0, 4), b.slice(ioStart, ioEnd), b.slice(b.length - 4)) : b;
        return { txid: T.hex(T.sha256d(stripped).reverse()), segwit, bytes: b.length, stripped: stripped.length };
    }
    function merkleRoot(txid, proof) {
        let h = T.fromHex(rev(txid)), pos = proof.pos;
        const path = [];
        for (const sib of proof.merkle) {
            const s = T.fromHex(rev(sib));
            h = T.sha256d(pos & 1 ? T.concat(s, h) : T.concat(h, s));
            path.push(rev(T.hex(h))); pos >>= 1;
        }
        return { root: rev(T.hex(h)), path };
    }
    function parseHeader(hex) {
        const b = T.fromHex(hex);
        const le = (o, n) => { let v = 0; for (let k = n - 1; k >= 0; k--) v = v * 256 + b[o + k]; return v; };
        const bits = le(72, 4), exp = bits >>> 24, mant = BigInt(bits & 0xffffff);
        const target = mant * (1n << BigInt(8 * (exp - 3)));
        const hash = T.hex(T.sha256d(b).reverse());
        return { version: le(0, 4), prev: rev(T.hex(b.slice(4, 36))), merkle: rev(T.hex(b.slice(36, 68))), time: le(68, 4), bits, nonce: le(76, 4), hash, target: target.toString(16).padStart(64, '0'), pow: BigInt('0x' + hash) <= target, zeros: hash.match(/^0*/)[0].length };
    }

    // ------------------------------------------------------------------
    // Rendering helpers
    // ------------------------------------------------------------------
    const out = $('tci-out'), input = $('tci-q');
    const fact = (k, v, sub) => `<div class="tci-fact"><span class="fact-label font-tech">${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const step = (n, title, ok, msg, how, calc) => `<li class="tci-step ${ok === true ? 'ok' : ok === false ? 'ko' : 'wait'}">
        <span class="tci-mark" aria-hidden="true">${ok === true ? '✓' : ok === false ? '✗' : '…'}</span>
        <div><h4>${n} · ${title}</h4><p>${msg}</p><p class="tci-how">${how}</p>${calc ? `<details class="tci-calc"><summary>${L.show}</summary>${calc}</details>` : ''}</div></li>`;
    const mono = (label, v, cls = '') => `<p class="tc-sub">${label}</p><p class="tc-hash ${cls}">${v}</p>`;
    const link = (q, text) => `<button type="button" class="tci-link" data-q="${esc(q)}">${esc(text)}</button>`;

    let watchT = null, lastReport = null, seq = 0;
    const stale = (me) => me !== seq;   // a newer search has started: drop this result
    async function search(q) {
        q = q.trim(); if (!q) return;
        const me = ++seq;
        clearInterval(watchT); watchT = null;
        input.value = q;
        try { history.replaceState(null, '', '?q=' + encodeURIComponent(q) + '#ispeziona'); } catch (e) { /* ignore */ }
        out.innerHTML = `<p class="tc-sub">${L.searching}</p>`;
        try {
            if (/^\d{1,7}$/.test(q)) return await showBlock(await getText('/block-height/' + q), me);
            if (/^[0-9a-fA-F]{64}$/.test(q)) {
                const h = q.toLowerCase();
                try { return await showTx(await getJSON('/tx/' + h), me); } catch (e) { if (e !== 404 && e !== 400) throw e; }
                return await showBlock(h, me);
            }
            if (/^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,90}$/.test(q)) return await showAddr(q, me);
            out.innerHTML = `<p class="tc-ko">${L.notFound}</p>`;
        } catch (e) {
            if (stale(me)) return;
            out.innerHTML = `<p class="tc-ko">${e === 404 || e === 400 ? L.notFound : L.netFail}</p>`;
        }
    }

    // ---------- Transaction ----------
    async function showTx(tx, me) {
        const tipP = getText('/blocks/tip/height').then(Number).catch(() => null);
        const hexP = getText('/tx/' + tx.txid + '/hex');
        const conf = tx.status.confirmed;
        const proofP = conf ? getJSON('/tx/' + tx.txid + '/merkle-proof') : Promise.resolve(null);
        const headP = conf ? getText('/block/' + tx.status.block_hash + '/header') : Promise.resolve(null);
        const priceP = conf ? Promise.race([getJSON('/v1/historical-price?currency=EUR&timestamp=' + tx.status.block_time).catch(() => null), new Promise(r => setTimeout(() => r(null), 4000))]) : Promise.resolve(null);
        const [tip, hex, proof, head, price] = await Promise.all([tipP, hexP, proofP, headP, priceP]);
        if (stale(me)) return;
        const confs = conf && tip ? tip - tx.status.block_height + 1 : 0;
        const isCb = tx.vin[0] && tx.vin[0].is_coinbase;
        const total = tx.vout.reduce((s, o) => s + o.value, 0);
        const vsize = Math.ceil(tx.weight / 4);
        const rate = price && price.prices && price.prices[0] ? price.prices[0].EUR : 0;
        const types = [...new Set(tx.vout.map(o => o.scriptpubkey_type).filter(t => t !== 'op_return'))].map(typeName).join(', ');
        const inAddrs = new Set(tx.vin.map(v => v.prevout && v.prevout.scriptpubkey_address).filter(Boolean));

        // Checks
        const id = txidFromHex(hex);
        const c1 = id.txid === tx.txid;
        let c2 = null, c3 = null, mr = null, hd = null;
        if (conf && proof && head) {
            hd = parseHeader(head);
            mr = merkleRoot(tx.txid, proof);
            c2 = mr.root === hd.merkle;
            c3 = hd.hash === tx.status.block_hash && hd.pow;
        }
        const ins = tx.vin.map(v => v.is_coinbase ? `<li><span>${L.coinbase}</span></li>` :
            `<li>${v.prevout && v.prevout.scriptpubkey_address ? link(v.prevout.scriptpubkey_address, short(v.prevout.scriptpubkey_address, 8)) : '—'}<b>${v.prevout ? btc(v.prevout.value) : ''}</b><small>${v.prevout ? typeName(v.prevout.scriptpubkey_type) : ''}</small></li>`).join('');
        const outs = tx.vout.map(o => `<li>${o.scriptpubkey_address ? link(o.scriptpubkey_address, short(o.scriptpubkey_address, 8)) : `<span>${typeName(o.scriptpubkey_type)}</span>`}<b>${btc(o.value)}</b><small>${o.scriptpubkey_address ? typeName(o.scriptpubkey_type) : ''}${inAddrs.has(o.scriptpubkey_address) ? ' · ' + L.change : ''}</small></li>`).join('');
        const steps = [
            step(1, L.v1, c1, c1 ? L.v1ok : L.v1ko, L.v1how, mono(`SHA-256d · ${nf(id.stripped)} byte${id.segwit ? ` (${it ? 'su' : 'of'} ${nf(id.bytes)})` : ''} → ${L.computed}`, id.txid) + mono(L.expected, tx.txid)),
            conf ? step(2, L.v2, c2, c2 ? L.v2ok(proof.merkle.length) : L.v2ko, L.v2how, mr.path.map((h, k) => mono(`${k + 1}/${mr.path.length}`, h)).join('') + mono('Merkle root · ' + L.expected, hd.merkle)) : '',
            conf ? step(3, L.v3, c3, c3 ? L.v3ok(hd.zeros) : L.v3ko, L.v3how, mono(`SHA-256d (80 byte) → ${L.computed}`, `<span class="z">${hd.hash.slice(0, hd.zeros)}</span>${hd.hash.slice(hd.zeros)}`) + mono(L.target, hd.target) + mono('nonce', nf(hd.nonce))) : '',
            step(conf ? 4 : 2, L.v4, conf ? true : null, conf ? L.v4ok(confs) : L.v4pend, L.v4how, '')
        ].join('');
        out.innerHTML = `<div class="tc-card card-glow tci-sum"><p class="fact-label font-tech text-cyan">${L.tx}</p><p class="tc-hash">${tx.txid}</p>
            <p class="tci-sentence">${isCb ? L.coinbase + '. ' : ''}${L.sentence(tx.vin.length, tx.vout.length, btc(total), conf ? nf(tx.status.block_height) : '', conf ? when(tx.status.block_time) : '')}</p>
            <div class="tci-facts">
                ${fact(L.f_status, conf ? L.confirmed(confs) : L.pending)}
                ${conf ? fact(L.f_time, when(tx.status.block_time)) : ''}
                ${conf ? fact(L.f_block, link(String(tx.status.block_height), nf(tx.status.block_height))) : ''}
                ${fact(L.f_amount, btc(total), conf ? (rate ? `${L.f_eur}: ≈ ${eur(total / 1e8 * rate)}` : `${L.f_eur}: ${L.eurNa}`) : '')}
                ${isCb ? '' : fact(L.f_fee, btc(tx.fee), L.feeRate(tx.fee / vsize))}
                ${fact(L.f_size, L.vbytes(vsize), `${nf(tx.vin.length)} → ${nf(tx.vout.length)}`)}
                ${fact(L.f_type, types || '—', id.segwit ? 'SegWit' : 'legacy')}
            </div>
            <div class="tci-flow"><div><p class="fact-label font-tech">${L.f_inputs}</p><ul>${ins}</ul></div><span class="tci-arrow" aria-hidden="true">→</span><div><p class="fact-label font-tech">${L.f_outputs}</p><ul>${outs}</ul></div></div>
            ${conf && confs >= 6 ? '' : `<button type="button" class="hero-btn font-tech tci-watch" id="tci-watch">${L.watch}</button><p id="tci-watch-out" class="tc-sub" aria-live="polite"></p>`}
        </div>
        <div class="tc-card card-glow"><h3 class="tc-h3">${L.verifyTitle}</h3><p class="tc-sub">${L.verifyIntro}</p><ol class="tci-steps">${steps}</ol></div>
        <div class="csi-sealcard tci-report"><div class="csi-seal-head"><span class="csi-seal-ico tci-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg></span><div><h3 class="tc-h3">${L.report}</h3><p>${L.reportText}</p></div></div>
            <div class="csi-btns"><button type="button" class="csi-seal-btn font-tech" id="tci-seal">${L.seal}</button><button type="button" class="hero-btn font-tech" id="tci-print">${L.print}</button></div><div id="tci-seal-out" aria-live="polite"></div></div>`;

        lastReport = () => reportHtml(tx, { conf, confs, total, rate, vsize, id, mr, hd, c1, c2, c3 });
        const w = $('tci-watch'); if (w) w.addEventListener('click', () => watch(tx.txid));
        $('tci-print').addEventListener('click', () => { const win = window.open('', '_blank'); if (win) { win.document.write(lastReport().replace('</body>', '<script>setTimeout(function(){window.print()},300)<\/script></body>')); win.document.close(); } });
        $('tci-seal').addEventListener('click', sealReport);
    }
    function watch(txid) {
        const o = $('tci-watch-out'), b = $('tci-watch'); b.disabled = true;
        const tick = async () => {
            try {
                const [st, tip] = await Promise.all([getJSON('/tx/' + txid + '/status'), getText('/blocks/tip/height').then(Number)]);
                const n = st.confirmed ? tip - st.block_height + 1 : 0;
                o.textContent = n >= 6 ? L.watchDone : L.watching(n);
                if (n >= 6) { clearInterval(watchT); watchT = null; }
            } catch (e) { /* retry next tick */ }
        };
        tick(); watchT = setInterval(tick, 30000);
    }

    // ---------- Report ----------
    function reportHtml(tx, r) {
        const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
        const okm = (ok) => ok === true ? '✓' : ok === false ? '✗' : '–';
        return `<!DOCTYPE html><html lang="${it ? 'it' : 'en'}"><head><meta charset="utf-8"><title>${esc(L.rep.title)} ${tx.txid.slice(0, 12)}</title><style>
            body{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;max-width:800px;margin:32px auto;padding:0 24px}h1{font-size:21px;margin:0 0 4px}h2{font-size:15px;margin:26px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}
            table{width:100%;border-collapse:collapse;font-size:13px}td{border-bottom:1px solid #eee;padding:6px 4px;vertical-align:top}td:first-child{color:#555;width:32%}.h{font:11px monospace;word-break:break-all}.meta{color:#555;font-size:12px}.ok{color:#0a7d33;font-weight:700}.ko{color:#c0392b;font-weight:700}
            li{margin-bottom:8px}</style></head><body>
            <p class="meta">Studio Greco Ingegneria · Timechain Inspector</p><h1>${esc(L.rep.title)}</h1><p class="meta">${L.rep.gen} ${new Date().toLocaleString(it ? 'it-IT' : 'en-GB')}</p>
            <h2>${L.rep.data}</h2><table>
            ${row('txid', `<span class="h">${tx.txid}</span>`)}
            ${row(L.f_status, r.conf ? L.confirmed(r.confs) : L.pending)}
            ${r.conf ? row(L.f_time, when(tx.status.block_time)) + row(L.f_block, `${nf(tx.status.block_height)}<br><span class="h">${tx.status.block_hash}</span>`) : ''}
            ${row(L.f_amount, btc(r.total) + (r.conf && r.rate ? ` (≈ ${eur(r.total / 1e8 * r.rate)} ${it ? 'alla data' : 'on that date'})` : ''))}
            ${tx.vin[0].is_coinbase ? '' : row(L.f_fee, `${btc(tx.fee)} · ${L.feeRate(tx.fee / r.vsize)}`)}
            ${row(L.f_inputs, tx.vin.map(v => v.is_coinbase ? L.coinbase : `<span class="h">${esc(v.prevout && v.prevout.scriptpubkey_address || '—')}</span> · ${v.prevout ? btc(v.prevout.value) : ''}`).join('<br>'))}
            ${row(L.f_outputs, tx.vout.map(o => `<span class="h">${esc(o.scriptpubkey_address || typeName(o.scriptpubkey_type))}</span> · ${btc(o.value)}`).join('<br>'))}
            </table>
            <h2>${L.rep.steps}</h2><ol>
            <li><span class="${r.c1 ? 'ok' : 'ko'}">${okm(r.c1)}</span> <b>${L.v1}</b>: ${r.c1 ? L.v1ok : L.v1ko}<br><span class="h">SHA-256d → ${r.id.txid}</span></li>
            ${r.conf ? `<li><span class="${r.c2 ? 'ok' : 'ko'}">${okm(r.c2)}</span> <b>${L.v2}</b>: ${r.c2 ? L.v2ok(r.mr.path.length) : L.v2ko}<br><span class="h">Merkle root → ${r.mr.root}</span></li>
            <li><span class="${r.c3 ? 'ok' : 'ko'}">${okm(r.c3)}</span> <b>${L.v3}</b>: ${r.c3 ? L.v3ok(r.hd.zeros) : L.v3ko}<br><span class="h">${r.hd.hash}</span></li>` : ''}
            <li><b>${L.v4}</b>: ${r.conf ? L.v4ok(r.confs) : L.v4pend}</li></ol>
            <p class="meta">${L.rep.note}<br>${L.rep.src}</p></body></html>`;
    }
    async function sealReport() {
        const o = $('tci-seal-out'), b = $('tci-seal');
        const O = window.OTS;
        if (!lastReport) return;
        b.disabled = true; o.innerHTML = `<p class="tc-sub">${L.sealing}</p>`;
        try {
            if (!O) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = OTS_SRC; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
            const bytes = new TextEncoder().encode(lastReport());
            const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
            const proof = await window.OTS.stamp(digest);
            const name = 'verifica-' + (it ? 'transazione-' : 'transaction-') + $('tci-q').value.trim().slice(0, 12) + '.html';
            const dl = (data, n, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' })); a.download = n; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
            dl(bytes, name, 'text/html'); setTimeout(() => dl(window.OTS.serialize(proof), name + '.ots'), 400);
            o.innerHTML = `<p class="tc-ok">${L.sealed(proof.calendars)}</p><p class="tc-hash">${T.hex(digest)}</p>`;
        } catch (e) { o.innerHTML = `<p class="tc-ko">${L.sealFail}</p>`; }
        b.disabled = false;
    }

    // ---------- Address ----------
    async function showAddr(a, me) {
        const [info, txs, tip] = await Promise.all([getJSON('/address/' + a), getJSON('/address/' + a + '/txs'), getText('/blocks/tip/height').then(Number).catch(() => 0)]);
        if (stale(me)) return;
        const cs = info.chain_stats, ms = info.mempool_stats;
        const bal = cs.funded_txo_sum - cs.spent_txo_sum, pend = ms.funded_txo_sum - ms.spent_txo_sum;
        const rows = txs.slice(0, 10).map(t => {
            const inV = t.vout.filter(o => o.scriptpubkey_address === a).reduce((s, o) => s + o.value, 0);
            const outV = t.vin.filter(v => v.prevout && v.prevout.scriptpubkey_address === a).reduce((s, v) => s + v.prevout.value, 0);
            const net = inV - outV;
            return `<tr><td>${t.status.confirmed ? new Date(t.status.block_time * 1000).toLocaleDateString(it ? 'it-IT' : 'en-GB') : `<i>${L.a_pending}</i>`}</td><td>${link(t.txid, short(t.txid, 6))}</td><td class="${net >= 0 ? 'tc-ok' : 'tc-ko'}">${net >= 0 ? '+' : '−'}${btc(Math.abs(net))}</td><td><small>${net >= 0 ? L.a_in : L.a_out}</small></td></tr>`;
        }).join('');
        void tip;
        out.innerHTML = `<div class="tc-card card-glow tci-sum"><p class="fact-label font-tech text-cyan">${L.addr}</p><p class="tc-hash">${esc(a)}</p>
            <div class="tci-facts">
                ${fact(L.a_balance, btc(bal), pend ? `${pend > 0 ? '+' : '−'}${btc(Math.abs(pend))} ${L.a_pending}` : '')}
                ${fact(L.a_received, btc(cs.funded_txo_sum))}
                ${fact(L.a_count, nf(cs.tx_count + ms.tx_count))}
                ${fact(L.a_type, typeName(addrType(a)))}
            </div><p class="tc-sub">${L.a_note}</p></div>
            <div class="tc-card card-glow"><h3 class="tc-h3">${L.a_recent}</h3><div class="csi-table-wrap"><table class="csi-table"><tbody>${rows}</tbody></table></div></div>`;
    }

    // ---------- Block ----------
    async function showBlock(hash, me) {
        const [b, head, tip] = await Promise.all([getJSON('/block/' + hash), getText('/block/' + hash + '/header'), getText('/blocks/tip/height').then(Number).catch(() => 0)]);
        if (stale(me)) return;
        const hd = parseHeader(head);
        const ok = hd.hash === b.id && hd.pow && hd.merkle === b.merkle_root;
        const confs = tip ? tip - b.height + 1 : 0;
        out.innerHTML = `<div class="tc-card card-glow tci-sum"><p class="fact-label font-tech text-cyan">${L.block} ${nf(b.height)}</p><p class="tc-hash">${b.id}</p>
            <div class="tci-facts">
                ${fact(L.f_time, when(b.timestamp))}
                ${fact(L.b_txs, nf(b.tx_count))}
                ${fact(L.b_size, b.size < 1e5 ? `${nf(b.size)} byte` : `${nf(b.size / 1e6, 2)} MB`, b.weight < 4e5 ? `${nf(b.weight)} WU` : `${nf(b.weight / 1e6, 2)} MWU`)}
                ${confs ? fact(L.f_status, L.confirmed(confs)) : ''}
                ${b.previousblockhash ? fact(L.b_prev, link(b.previousblockhash, short(b.previousblockhash, 6))) : ''}
            </div></div>
            <div class="tc-card card-glow"><h3 class="tc-h3">${L.verifyTitle}</h3><p class="tc-sub">${L.verifyIntro}</p><ol class="tci-steps">
            ${step(1, L.v3, ok, ok ? L.v3ok(hd.zeros) : L.v3ko, L.v3how, mono(`SHA-256d (80 byte) → ${L.computed}`, `<span class="z">${hd.hash.slice(0, hd.zeros)}</span>${hd.hash.slice(hd.zeros)}`) + mono(L.target, hd.target) + mono('Merkle root', hd.merkle) + mono('nonce', nf(hd.nonce)))}
            ${confs ? step(2, L.v4, true, L.v4ok(confs), L.v4how, '') : ''}</ol></div>`;
    }

    // ------------------------------------------------------------------
    // Wiring
    // ------------------------------------------------------------------
    $('tci-form').addEventListener('submit', (e) => { e.preventDefault(); search(input.value); });
    box.addEventListener('click', (e) => {
        const l = e.target.closest('[data-q]'); if (!l) return;
        e.preventDefault(); search(l.dataset.q); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const q0 = new URLSearchParams(location.search).get('q');
    if (q0) input.value = q0;   // prefilled from a shared link; the search starts only on request
    window.TCI = { txidFromHex, merkleRoot, parseHeader };
})();
