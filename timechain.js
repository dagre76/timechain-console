/* Studio Greco Ingegneria — Timechain lab.
   Live data are fetched from mempool.space only after the visitor clicks "connect";
   hashing, keys, signatures and mining run entirely in the browser (timechain-crypto.js). */
(function () {
    'use strict';
    const T = window.TC;
    const root = document.getElementById('tc-lab');
    if (!T || !root) return;
    const it = document.documentElement.lang !== 'en';
    const API = 'https://mempool.space/api';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const nf = (x, d = 0) => Number(x).toLocaleString(it ? 'it-IT' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
    const sci = (x) => { const e = Math.floor(Math.log10(x)); return `${nf(x / 10 ** e, 2)} × 10<sup>${e}</sup>`; };

    const L = it ? {
        connecting: 'Connessione alla rete…', fail: 'Dati non disponibili in questo momento. Riprova tra poco.',
        height: 'Altezza della catena', heightSub: 'blocchi dal 3 gennaio 2009',
        hashrate: 'Potenza di calcolo', hashrateSub: 'miliardi di miliardi di hash al secondo',
        difficulty: 'Difficoltà', difficultySub: n => `prossimo aggiustamento tra ${n} blocchi`,
        diffChange: c => `variazione stimata ${c > 0 ? '+' : ''}${nf(c, 1)}%`,
        mempool: 'Transazioni in attesa', mempoolSub: mb => `${nf(mb, 1)} MB virtuali nella mempool`,
        fees: 'Commissione per entrare nel prossimo blocco', feesSub: 'satoshi per vbyte',
        halving: 'Prossimo halving', halvingSub: (b, d) => `tra ${nf(b)} blocchi, circa ${d}`,
        supply: 'Bitcoin emessi', supplySub: p => `${nf(p, 2)}% dei 21 milioni`,
        reward: 'Ricompensa per blocco', rewardSub: 'BTC di nuova emissione',
        ln: 'Nodi Lightning', lnSub: (c, cap, d) => `${nf(c)} canali, ${nf(cap)} BTC di capacità (dati del ${d})`,
        nodes: 'Nodi completi raggiungibili', nodesSub: 'circa il 63% via Tor (Bitnodes, aprile 2026)',
        ago: s => s < 90 ? `${Math.round(s)} s fa` : s < 5400 ? `${Math.round(s / 60)} min fa` : `${nf(s / 3600, 1)} h fa`,
        tx: 'transazioni', newBlock: 'Nuovo blocco', pending: 'in formazione', pendingFees: f => `${nf(f, 3)} BTC di commissioni`, nowMark: 'ora',
        avg: 'Tempo medio tra i blocchi', avgSub: 'ultimi 10 blocchi · obiettivo 10 minuti', min: 'min',
        wif: 'Chiave privata in formato WIF (testnet)', xonly: 'Chiave pubblica x-only (32 byte, BIP340)', tweak: 'Chiave Taproot = P + H(TapTweak, P)·G', p2tr: 'Indirizzo Taproot bech32m (testnet)',
        signedS: 'Firma di Schnorr (64 byte: R, s):', offline: 'Non collegato', online: 'Mainnet',
        seal: { hashing: 'Calcolo dell\'impronta…', fp: 'Impronta SHA-256 del documento:', sending: 'Invio ai calendari OpenTimestamps…', fail: 'Nessun calendario ha risposto. Riprova tra poco.', done: n => `✓ Impronta registrata da ${n} calendari. Sarà ancorata in un blocco della timechain entro qualche ora.`, dl: 'Scarica la ricevuta .ots', keep: 'Conserva la ricevuta insieme al documento: con entrambi puoi verificarlo qui, su opentimestamps.org o con il client ufficiale, anche tra cent\'anni.', badOts: 'Questo file non è una ricevuta .ots valida.', mismatch: '✗ La ricevuta non corrisponde a questo documento: il file è stato modificato o è un altro.', match: '✓ La ricevuta corrisponde al documento.', checking: 'Interrogazione dei calendari e della timechain…', pending: 'In attesa di conferma: il calendario non ha ancora ancorato l\'impronta in un blocco. Riprova tra qualche ora.', proven: (h, d) => `✓ Il documento esisteva già il <b>${d}</b>: la sua impronta è nel blocco <b>${h}</b> della timechain.`, merkle: 'Merkle root del blocco, verificata ora:', updated: 'Scarica la ricevuta aggiornata (.ots)', btcFail: 'La prova punta a un blocco ma il Merkle root non coincide: ricevuta non valida.' }, msgHash: 'SHA-256 del messaggio, cioè ciò che viene firmato:', live: 'In diretta: aggiornamento ogni minuto',
        pools: 'Chi ha trovato i blocchi (ultima settimana)', others: 'Altri',
        an: {
            title: h => `Analisi del blocco ${nf(h)}`, header: 'L\'intestazione: 80 byte che riassumono tutto il blocco',
            fields: ['Versione', 'Hash del blocco precedente', 'Merkle root', 'Data e ora', 'Target (bits)', 'Nonce'],
            verify: ms => `Doppio SHA-256 dell'intestazione, calcolato ora nel tuo browser in ${nf(ms, 1)} ms:`,
            match: 'coincide con l\'hash del blocco: nessuno può alterarlo senza che si veda.',
            nomatch: 'non coincide (dati incompleti).',
            zeros: z => `L'hash inizia con <b>${z} zeri</b> esadecimali: è la prova del lavoro svolto.`,
            target: 'Per essere valido, l\'hash doveva essere minore di questo numero:',
            tries: (t) => `In media servono <b>${t}</b> tentativi per trovarne uno valido. La rete li ha fatti in circa dieci minuti.`,
            miner: 'Messaggio inciso dal miner nella transazione coinbase', minerBy: p => `Blocco trovato da ${p}`,
            merkle: (n, d) => `Le <b>${nf(n)}</b> transazioni sono riassunte nel Merkle root: per dimostrare che una qualsiasi di esse è nel blocco bastano <b>${d}</b> hash.`,
            money: (sub, fees, pct) => `Ricompensa: <b>${nf(sub, 3)} BTC</b> di nuova emissione + <b>${nf(fees, 4)} BTC</b> di commissioni (${nf(pct, 1)}% del totale).`,
            size: (mb, fill) => `Dimensione ${nf(mb, 2)} MB, spazio usato ${nf(fill, 1)}%.`,
            open: 'Apri il blocco su mempool.space ↗', time: 'Ora del blocco'
        },
        hashChanged: (n) => `Bit cambiati rispetto all'hash precedente: <b>${n} su 256</b> (${nf(n / 2.56, 0)}%).`,
        hashFirst: 'Modifica anche un solo carattere e guarda come cambia tutto l\'hash.',
        keySteps: ['Chiave privata: 256 bit casuali, generati nel tuo browser', 'Chiave pubblica = chiave privata × G sulla curva secp256k1 (compressa, 33 byte)', 'SHA-256 e poi RIPEMD-160 della chiave pubblica (20 byte)', 'Indirizzo bech32 di test (testnet)'],
        signed: 'Firma ECDSA (r, s):', valid: '✓ Firma valida per questo messaggio e questa chiave pubblica',
        invalid: '✗ Firma non valida: il messaggio è cambiato dopo la firma', needKey: 'Genera prima una chiave.',
        mining: (n, r) => `${nf(n)} tentativi · ${nf(r)} hash/s`, found: (n, s) => `Trovato dopo <b>${nf(n)}</b> tentativi in ${nf(s, 1)} s.`,
        compare: (rate, net, yrs) => `Il tuo browser fa circa <b>${nf(rate)}</b> hash al secondo. L'intera rete ne fa <b>${net}</b>. Al tuo ritmo, per trovare un blocco vero servirebbero circa <b>${yrs}</b> anni.`,
        compareNoNet: 'Collegati alla rete qui sopra per il confronto con i miner veri.',
        stop: 'Ferma', start: 'Inizia a minare', expected: z => `Tentativi attesi in media: ${nf(16 ** z)}`
    } : {
        connecting: 'Connecting to the network…', fail: 'Data not available right now. Please try again shortly.',
        height: 'Chain height', heightSub: 'blocks since 3 January 2009',
        hashrate: 'Hash rate', hashrateSub: 'billion billion hashes per second',
        difficulty: 'Difficulty', difficultySub: n => `next adjustment in ${n} blocks`,
        diffChange: c => `estimated change ${c > 0 ? '+' : ''}${nf(c, 1)}%`,
        mempool: 'Transactions waiting', mempoolSub: mb => `${nf(mb, 1)} virtual MB in the mempool`,
        fees: 'Fee to enter the next block', feesSub: 'satoshi per vbyte',
        halving: 'Next halving', halvingSub: (b, d) => `in ${nf(b)} blocks, around ${d}`,
        supply: 'Bitcoin issued', supplySub: p => `${nf(p, 2)}% of 21 million`,
        reward: 'Block subsidy', rewardSub: 'newly issued BTC',
        ln: 'Lightning nodes', lnSub: (c, cap, d) => `${nf(c)} channels, ${nf(cap)} BTC capacity (data of ${d})`,
        nodes: 'Reachable full nodes', nodesSub: 'about 63% over Tor (Bitnodes, April 2026)',
        ago: s => s < 90 ? `${Math.round(s)} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${nf(s / 3600, 1)} h ago`,
        tx: 'transactions', newBlock: 'New block', pending: 'being assembled', pendingFees: f => `${nf(f, 3)} BTC in fees`, nowMark: 'now',
        avg: 'Average time between blocks', avgSub: 'last 10 blocks · target 10 minutes', min: 'min',
        wif: 'Private key in WIF format (testnet)', xonly: 'x-only public key (32 bytes, BIP340)', tweak: 'Taproot key = P + H(TapTweak, P)·G', p2tr: 'Taproot bech32m address (testnet)',
        signedS: 'Schnorr signature (64 bytes: R, s):', offline: 'Offline', online: 'Mainnet',
        seal: { hashing: 'Computing the fingerprint…', fp: 'SHA-256 fingerprint of the document:', sending: 'Sending to the OpenTimestamps calendars…', fail: 'No calendar answered. Please try again shortly.', done: n => `✓ Fingerprint recorded by ${n} calendars. It will be anchored in a timechain block within a few hours.`, dl: 'Download the .ots receipt', keep: 'Keep the receipt with the document: with both you can verify it here, on opentimestamps.org or with the official client, even a hundred years from now.', badOts: 'This file is not a valid .ots receipt.', mismatch: '✗ The receipt does not match this document: the file was modified or is a different one.', match: '✓ The receipt matches the document.', checking: 'Querying the calendars and the timechain…', pending: 'Awaiting confirmation: the calendar has not anchored the fingerprint in a block yet. Try again in a few hours.', proven: (h, d) => `✓ The document already existed on <b>${d}</b>: its fingerprint is in block <b>${h}</b> of the timechain.`, merkle: 'Block Merkle root, verified now:', updated: 'Download the updated receipt (.ots)', btcFail: 'The proof points to a block but the Merkle root does not match: invalid receipt.' }, msgHash: 'SHA-256 of the message, which is what gets signed:', live: 'Live: refreshed every minute',
        pools: 'Who found the blocks (last week)', others: 'Others',
        an: {
            title: h => `Analysis of block ${nf(h)}`, header: 'The header: 80 bytes that summarise the whole block',
            fields: ['Version', 'Previous block hash', 'Merkle root', 'Timestamp', 'Target (bits)', 'Nonce'],
            verify: ms => `Double SHA-256 of the header, computed now in your browser in ${nf(ms, 1)} ms:`,
            match: 'it matches the block hash: nobody can alter it without it showing.',
            nomatch: 'it does not match (incomplete data).',
            zeros: z => `The hash starts with <b>${z} hexadecimal zeros</b>: that is the proof of the work done.`,
            target: 'To be valid, the hash had to be lower than this number:',
            tries: (t) => `On average it takes <b>${t}</b> attempts to find a valid one. The network made them in about ten minutes.`,
            miner: 'Message written by the miner in the coinbase transaction', minerBy: p => `Block found by ${p}`,
            merkle: (n, d) => `The <b>${nf(n)}</b> transactions are summarised in the Merkle root: proving that any one of them is in the block takes just <b>${d}</b> hashes.`,
            money: (sub, fees, pct) => `Reward: <b>${nf(sub, 3)} BTC</b> newly issued + <b>${nf(fees, 4)} BTC</b> in fees (${nf(pct, 1)}% of the total).`,
            size: (mb, fill) => `Size ${nf(mb, 2)} MB, space used ${nf(fill, 1)}%.`,
            open: 'Open the block on mempool.space ↗', time: 'Block time'
        },
        hashChanged: (n) => `Bits changed from the previous hash: <b>${n} of 256</b> (${nf(n / 2.56, 0)}%).`,
        hashFirst: 'Change even a single character and watch the whole hash change.',
        keySteps: ['Private key: 256 random bits, generated in your browser', 'Public key = private key × G on the secp256k1 curve (compressed, 33 bytes)', 'SHA-256 then RIPEMD-160 of the public key (20 bytes)', 'Test bech32 address (testnet)'],
        signed: 'ECDSA signature (r, s):', valid: '✓ Valid signature for this message and this public key',
        invalid: '✗ Invalid signature: the message changed after signing', needKey: 'Generate a key first.',
        mining: (n, r) => `${nf(n)} attempts · ${nf(r)} hashes/s`, found: (n, s) => `Found after <b>${nf(n)}</b> attempts in ${nf(s, 1)} s.`,
        compare: (rate, net, yrs) => `Your browser makes about <b>${nf(rate)}</b> hashes per second. The whole network makes <b>${net}</b>. At your pace, finding a real block would take about <b>${yrs}</b> years.`,
        compareNoNet: 'Connect to the network above to compare with real miners.',
        stop: 'Stop', start: 'Start mining', expected: z => `Expected attempts on average: ${nf(16 ** z)}`
    };


    // ===================================================================
    // 0. Explanations shown on hover, focus or tap ("?" buttons and tabs)
    // ===================================================================
    const TIPS = it ? {
        tab_ispeziona: 'Cerca una transazione, un indirizzo o un blocco e verificalo in modo indipendente, passo per passo.',
        tab_rete: 'Lo stato della rete in questo momento: quanti blocchi esistono, quanta potenza di calcolo la protegge, quante transazioni aspettano di essere confermate.',
        tab_blocchi: 'Gli ultimi blocchi della timechain e quelli in preparazione. Cliccando un blocco, il tuo browser ne ricalcola l\'impronta e verifica che sia autentico.',
        tab_crypto: 'La crittografia che rende sicura la timechain: impronte digitali (hash), chiavi private e pubbliche, firme digitali. Tutto calcolato nel tuo browser.',
        tab_mining: 'Simula il lavoro dei miner: cercare per tentativi il numero (nonce) che rende valido un blocco.',
        tab_sigillo: 'Marca temporale dei documenti: dimostra che un file esisteva in una certa data, registrandone l\'impronta nella timechain.',
        tab_guida: 'Come funziona la timechain, con un disegno e una spiegazione passo passo.',
        status: 'Indica se l\'app è collegata alla rete. Mainnet è la rete principale, quella reale; il numero è l\'ultimo blocco ricevuto.',
        connect: 'Scarica i dati pubblici della rete dal servizio mempool.space e li aggiorna ogni minuto. Prima del clic l\'app non contatta nessun servizio esterno.',
        timechain: 'Timechain è il nome che Satoshi Nakamoto dava a quella che oggi tutti chiamano blockchain: un registro pubblico fatto di blocchi in ordine di tempo, ognuno legato al precedente dalla sua impronta crittografica. Cambiare un dato del passato renderebbe invalidi tutti i blocchi successivi.',
        st_height: 'Quanti blocchi sono stati aggiunti alla catena dal primo, il 3 gennaio 2009. Cresce di uno circa ogni dieci minuti.',
        st_hashrate: 'Quanti tentativi di hash al secondo fa l\'intera rete dei miner. 1 EH/s (exahash) = un miliardo di miliardi di hash al secondo. Più è alta, più costerebbe attaccare la rete.',
        st_avg: 'Il tempo medio tra gli ultimi blocchi. Il protocollo punta a 10 minuti e corregge la difficoltà per restarci vicino.',
        st_diff: 'Quanto è difficile trovare un blocco valido. Si ricalcola automaticamente ogni 2016 blocchi (circa due settimane).',
        st_mempool: 'La sala d\'attesa: transazioni già inviate ma non ancora incluse in un blocco.',
        st_fees: 'Quanto offrire, in satoshi per byte virtuale, per entrare con buona probabilità nel prossimo blocco. 1 satoshi = 0,00000001 BTC.',
        st_halving: 'Ogni 210.000 blocchi (circa quattro anni) la ricompensa dei miner si dimezza. È il meccanismo che limita i bitcoin a 21 milioni.',
        st_supply: 'I bitcoin creati finora come ricompensa ai miner, sul massimo di 21 milioni che non potrà mai essere superato.',
        st_reward: 'I bitcoin nuovi che il miner riceve per ogni blocco trovato, oltre alle commissioni delle transazioni.',
        st_nodes: 'Computer che conservano una copia completa della timechain e verificano ogni regola da soli. Nessuno di loro comanda gli altri: è questa la decentralizzazione.',
        st_ln: 'Lightning è una rete costruita sopra Bitcoin per pagamenti istantanei: i canali si aprono e si chiudono sulla timechain, i pagamenti intermedi avvengono fuori.',
        pools: 'I miner si riuniscono in gruppi (pool) per avere ricompense più regolari. Qui la quota di blocchi trovati da ciascun gruppo nell\'ultima settimana.',
        chain: 'A sinistra, in arancione, i blocchi in formazione: le transazioni in attesa, ordinate per commissione. A destra, in azzurro, i blocchi confermati. Il riempimento del cubo indica quanto è pieno il blocco.',
        f_version: 'Versione del blocco; alcuni bit servono ai miner per segnalare il sostegno agli aggiornamenti del protocollo.',
        f_prev: 'L\'impronta del blocco precedente: è il gancio che lega i blocchi in una catena.',
        f_merkle: 'Un\'unica impronta che riassume tutte le transazioni del blocco, calcolata combinandole a coppie come in un albero (albero di Merkle).',
        f_time: 'Data e ora dichiarate dal miner. La rete accetta solo valori plausibili rispetto ai blocchi precedenti.',
        f_bits: 'La soglia di difficoltà in forma compatta: l\'impronta del blocco deve essere un numero più piccolo di questo.',
        f_nonce: 'Il numero che il miner ha cambiato miliardi di volte finché l\'impronta del blocco non è risultata sotto la soglia.',
        coinbase: 'La prima transazione di ogni blocco, con cui il miner incassa la ricompensa. Contiene anche un breve spazio di testo libero.',
        hash: 'Un hash è un\'impronta digitale di lunghezza fissa: sempre uguale per lo stesso dato, completamente diversa se il dato cambia anche di una lettera, impossibile da invertire.',
        keys: 'La chiave privata è un segreto che solo il proprietario conosce; la chiave pubblica si ricava da questa e può essere mostrata a tutti. Firmi con la privata, chiunque verifica con la pubblica.',
        k_priv: 'Il segreto che dà il controllo dei fondi: un numero casuale di 256 bit. Chi lo conosce può firmare al posto tuo.',
        k_wif: 'La stessa chiave privata in un formato con controllo degli errori di battitura, usato dai wallet per importarla.',
        k_pub: 'Ricavata dalla chiave privata con una moltiplicazione sulla curva ellittica secp256k1. Tornare indietro è praticamente impossibile.',
        k_h160: 'Un\'impronta corta della chiave pubblica (SHA-256 e poi RIPEMD-160), da cui nasce l\'indirizzo.',
        k_addr: 'Indirizzo SegWit (formato bech32) dove ricevere bitcoin. Inizia con tb1q perché è un indirizzo di test.',
        k_xonly: 'Con Taproot la chiave pubblica si scrive con la sola coordinata x del punto: 32 byte invece di 33.',
        k_tweak: 'La chiave Taproot finale: la chiave pubblica "ritoccata" in modo da poter nascondere, se servono, condizioni di spesa alternative.',
        k_p2tr: 'Indirizzo Taproot (formato bech32m), il tipo più moderno. Inizia con tb1p perché è un indirizzo di test.',
        alg: 'Due algoritmi di firma: ECDSA, usato dalla rete dal 2009, e Schnorr, arrivato con Taproot nel 2021: più semplice da dimostrare sicuro, più compatto e combinabile tra più firmatari.',
        sign: 'La firma dimostra che chi possiede la chiave privata ha approvato esattamente questo messaggio. Cambia una lettera e la verifica fallisce.',
        mine: 'Il mining è una gara di tentativi: si cambia il nonce finché l\'impronta del blocco non comincia con abbastanza zeri. Non si può prevedere, solo provare.',
        seal: 'Il browser calcola l\'impronta del documento e la fa registrare in un blocco della timechain tramite i calendari pubblici OpenTimestamps. Il documento resta sul tuo computer.',
        verify: 'Con il documento e la ricevuta .ots l\'app rifà i calcoli dall\'impronta del file fino al blocco Bitcoin che la contiene, e controlla quel blocco sulla rete.',
        ots: 'La ricevuta OpenTimestamps: contiene i passaggi matematici che collegano l\'impronta del tuo file a un blocco della timechain. Va conservata insieme al file.'
    } : {
        tab_ispeziona: 'Look up a transaction, an address or a block and verify it independently, step by step.',
        tab_rete: 'The state of the network right now: how many blocks exist, how much computing power protects it, how many transactions are waiting to be confirmed.',
        tab_blocchi: 'The latest blocks of the timechain and those being assembled. Click a block and your browser recomputes its fingerprint to check that it is authentic.',
        tab_crypto: 'The cryptography that makes the timechain secure: digital fingerprints (hashes), private and public keys, digital signatures. All computed in your browser.',
        tab_mining: 'Simulates the miners\' work: searching by trial and error for the number (nonce) that makes a block valid.',
        tab_sigillo: 'Document timestamping: proves that a file existed on a given date by recording its fingerprint in the timechain.',
        tab_guida: 'How the timechain works, with a drawing and a step-by-step explanation.',
        status: 'Shows whether the app is connected to the network. Mainnet is the main, real network; the number is the latest block received.',
        connect: 'Downloads the public network data from mempool.space and refreshes them every minute. Before the click the app contacts no outside service.',
        timechain: 'Timechain is the name Satoshi Nakamoto gave to what everyone now calls the blockchain: a public ledger of blocks in time order, each tied to the previous one by its cryptographic fingerprint. Changing past data would invalidate every block that followed.',
        st_height: 'How many blocks have been added to the chain since the first one, on 3 January 2009. It grows by one roughly every ten minutes.',
        st_hashrate: 'How many hash attempts per second the whole mining network makes. 1 EH/s (exahash) = a billion billion hashes per second. The higher it is, the costlier an attack would be.',
        st_avg: 'The average time between the latest blocks. The protocol targets 10 minutes and adjusts the difficulty to stay close to it.',
        st_diff: 'How hard it is to find a valid block. It is recalculated automatically every 2016 blocks (about two weeks).',
        st_mempool: 'The waiting room: transactions already sent but not yet included in a block.',
        st_fees: 'How much to offer, in satoshi per virtual byte, to get into the next block with good probability. 1 satoshi = 0.00000001 BTC.',
        st_halving: 'Every 210,000 blocks (about four years) the miners\' reward halves. That is the mechanism that caps bitcoin at 21 million.',
        st_supply: 'The bitcoin created so far as miner rewards, out of the 21 million maximum that can never be exceeded.',
        st_reward: 'The new bitcoin a miner receives for each block found, on top of transaction fees.',
        st_nodes: 'Computers that keep a full copy of the timechain and check every rule by themselves. None of them commands the others: that is decentralisation.',
        st_ln: 'Lightning is a network built on top of Bitcoin for instant payments: channels open and close on the timechain, the payments in between happen off-chain.',
        pools: 'Miners join groups (pools) to receive more regular rewards. Here is each group\'s share of the blocks found in the last week.',
        chain: 'On the left, in orange, blocks being assembled: waiting transactions sorted by fee. On the right, in blue, confirmed blocks. The fill of each cube shows how full the block is.',
        f_version: 'Block version; some bits let miners signal support for protocol upgrades.',
        f_prev: 'The fingerprint of the previous block: the hook that ties blocks into a chain.',
        f_merkle: 'A single fingerprint summarising all the block\'s transactions, computed by combining them in pairs like a tree (Merkle tree).',
        f_time: 'Date and time declared by the miner. The network only accepts values that are plausible compared with previous blocks.',
        f_bits: 'The difficulty threshold in compact form: the block\'s fingerprint must be a number smaller than this.',
        f_nonce: 'The number the miner changed billions of times until the block\'s fingerprint fell below the threshold.',
        coinbase: 'The first transaction in every block, through which the miner collects the reward. It also holds a short free-text field.',
        hash: 'A hash is a fixed-length digital fingerprint: always the same for the same data, completely different if the data changes by a single letter, impossible to reverse.',
        keys: 'The private key is a secret only the owner knows; the public key is derived from it and can be shown to everyone. You sign with the private one, anyone verifies with the public one.',
        k_priv: 'The secret that controls the funds: a random 256-bit number. Whoever knows it can sign in your place.',
        k_wif: 'The same private key in a format with typo detection, used by wallets to import it.',
        k_pub: 'Derived from the private key by a multiplication on the secp256k1 elliptic curve. Going back is practically impossible.',
        k_h160: 'A short fingerprint of the public key (SHA-256 then RIPEMD-160), from which the address is made.',
        k_addr: 'SegWit address (bech32 format) for receiving bitcoin. It starts with tb1q because it is a test address.',
        k_xonly: 'With Taproot the public key is written with only the x coordinate of the point: 32 bytes instead of 33.',
        k_tweak: 'The final Taproot key: the public key "tweaked" so that alternative spending conditions can be hidden inside it if needed.',
        k_p2tr: 'Taproot address (bech32m format), the most modern type. It starts with tb1p because it is a test address.',
        alg: 'Two signature algorithms: ECDSA, used by the network since 2009, and Schnorr, which arrived with Taproot in 2021: simpler to prove secure, more compact and combinable across several signers.',
        sign: 'The signature proves that whoever holds the private key approved exactly this message. Change one letter and verification fails.',
        mine: 'Mining is a contest of attempts: you change the nonce until the block\'s fingerprint starts with enough zeros. It cannot be predicted, only tried.',
        seal: 'The browser computes the document\'s fingerprint and has it recorded in a timechain block through the public OpenTimestamps calendars. The document stays on your computer.',
        verify: 'With the document and the .ots receipt the app redoes the calculations from the file\'s fingerprint up to the timechain block that contains it, and checks that block on the network.',
        ots: 'The OpenTimestamps receipt: it holds the mathematical steps linking your file\'s fingerprint to a timechain block. Keep it together with the file.'
    };
    const q = (k) => `<button type="button" class="tc-q" data-tip="${k}" aria-label="${it ? 'Spiegazione' : 'Explanation'}">?</button>`;
    const tipBox = document.createElement('div');
    tipBox.id = 'tc-tooltip'; tipBox.className = 'tc-tooltip'; tipBox.setAttribute('role', 'tooltip'); tipBox.hidden = true;
    document.body.appendChild(tipBox);
    let tipFor = null, tipTimer = 0, tipAt = 0;
    function showTip(el) {
        const text = TIPS[el.dataset.tip]; if (!text) return;
        if (tipFor !== el) tipAt = Date.now();
        tipFor = el; tipBox.textContent = text; tipBox.hidden = false;
        el.setAttribute('aria-describedby', 'tc-tooltip');
        const r = el.getBoundingClientRect(), w = Math.min(340, window.innerWidth - 24);
        tipBox.style.width = w + 'px';
        let x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
        let y = r.bottom + 10;
        if (y + tipBox.offsetHeight > window.innerHeight - 8) y = r.top - tipBox.offsetHeight - 10;
        tipBox.style.left = x + 'px'; tipBox.style.top = Math.max(8, y) + 'px';
    }
    function hideTip() { clearTimeout(tipTimer); if (tipFor) tipFor.removeAttribute('aria-describedby'); tipFor = null; tipBox.hidden = true; }
    // Hover only for a real mouse; on touch screens the "?" works with a tap
    root.addEventListener('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        const el = e.target.closest('[data-tip]'); if (!el || el === tipFor) return;
        clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(el), el.classList.contains('tcx-tab') ? 450 : 120);
    });
    root.addEventListener('pointerout', (e) => { if (e.pointerType !== 'mouse') return; const el = e.target.closest('[data-tip]'); if (el && !el.contains(e.relatedTarget)) hideTip(); });
    root.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); if (el) showTip(el); });
    root.addEventListener('focusout', hideTip);
    root.addEventListener('click', (e) => { const el = e.target.closest('.tc-q'); if (!el) return; e.preventDefault(); e.stopPropagation(); if (tipFor === el && Date.now() - tipAt > 400) hideTip(); else showTip(el); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
    document.addEventListener('click', (e) => { if (tipFor && !e.target.closest('.tc-q')) hideTip(); });
    window.addEventListener('scroll', hideTip, { passive: true });

    const net = { hashrate: 0, difficulty: 0 };

    // ===================================================================
    // 1. Live network
    // ===================================================================
    const getJSON = (p) => fetch(API + p).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    let blocks = [], pending = [], tipHeight = 0, pollTimer = 0;

    function supplyAt(h) {
        let s = 0, reward = 50, left = h + 1;
        while (left > 0 && reward > 1e-8) { const n = Math.min(left, 210000); s += n * reward; left -= n; reward /= 2; }
        return s;
    }

    function stat(label, value, sub, cls = '', tip = '') {
        return `<div class="tc-stat ${cls}"><span class="tc-stat-label">${label}${tip ? ' ' + q(tip) : ''}</span><span class="tc-stat-value">${value}</span><span class="tc-stat-sub">${sub}</span></div>`;
    }

    async function loadNetwork() {
        const [bl, diff, mp, fees, hr, ln, pools, mblocks] = await Promise.all([
            getJSON('/v1/blocks'), getJSON('/v1/difficulty-adjustment'), getJSON('/mempool'), getJSON('/v1/fees/recommended'),
            getJSON('/v1/mining/hashrate/3d'), getJSON('/v1/lightning/statistics/latest').catch(() => null), getJSON('/v1/mining/pools/1w').catch(() => null), getJSON('/v1/fees/mempool-blocks').catch(() => [])
        ]);
        blocks = bl.slice(0, 10); pending = (mblocks || []).slice(0, 3);
        const h = blocks[0].height; tipHeight = h;
        net.hashrate = hr.currentHashrate; net.difficulty = hr.currentDifficulty;
        const nextHalving = (Math.floor(h / 210000) + 1) * 210000, left = nextHalving - h;
        const when = new Date(Date.now() + left * (diff.timeAvg || 600000));
        const whenTxt = when.toLocaleDateString(it ? 'it-IT' : 'en-GB', { month: 'long', year: 'numeric' });
        const subsidy = 50 / 2 ** Math.floor(h / 210000), supply = supplyAt(h);
        const lnDate = ln ? new Date(ln.latest.added).toLocaleDateString(it ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        $('tc-stats').innerHTML = [
            stat(L.height, nf(h), L.heightSub, 'big', 'st_height'),
            stat(L.hashrate, nf(hr.currentHashrate / 1e18, 0) + ' EH/s', L.hashrateSub, 'big', 'st_hashrate'),
            stat(L.avg, nf((blocks[0].timestamp - blocks[blocks.length - 1].timestamp) / 60 / (blocks.length - 1), 1) + ' ' + L.min, L.avgSub, '', 'st_avg'),
            stat(L.difficulty, nf(hr.currentDifficulty / 1e12, 1) + ' T', L.difficultySub(nf(diff.remainingBlocks)) + ' · ' + L.diffChange(diff.difficultyChange), '', 'st_diff'),
            stat(L.mempool, nf(mp.count), L.mempoolSub(mp.vsize / 1e6), '', 'st_mempool'),
            stat(L.fees, nf(fees.fastestFee), L.feesSub, '', 'st_fees'),
            stat(L.halving, nf(nextHalving), L.halvingSub(left, whenTxt), '', 'st_halving'),
            stat(L.supply, nf(supply, 0) + ' BTC', L.supplySub(supply / 210000), '', 'st_supply'),
            stat(L.reward, nf(subsidy, 3) + ' BTC', L.rewardSub, '', 'st_reward'),
            stat(L.nodes, '≈ ' + nf(23500), L.nodesSub, '', 'st_nodes'),
            ln ? stat(L.ln, nf(ln.latest.node_count), L.lnSub(ln.latest.channel_count, ln.latest.total_capacity / 1e8, lnDate), '', 'st_ln') : ''
        ].join('');
        renderChain();
        if (pools) renderPools(pools.pools);
        if (!$('tc-block').dataset.hash) analyse(blocks[0]);
        updateMinerCompare();
    }

    function renderChain(newest) {
        const now = Date.now() / 1000;
        const pend = pending.slice().reverse().map(m => `<div class="tc-block tc-pending">
                <span class="tc-cube"><span class="tc-fill" style="height:${Math.min(100, m.blockVSize / 10000)}%"></span></span>
                <span class="tc-bh">~${nf(m.medianFee, 1)} sat/vB</span>
                <span class="tc-bm">${L.pending}</span>
                <span class="tc-bm">${nf(m.nTx)} ${L.tx}</span>
                <span class="tc-bp">${L.pendingFees(m.totalFees / 1e8)}</span>
            </div>`).join('<span class="tc-link pend" aria-hidden="true"></span>');
        $('tc-chain').innerHTML = (pend ? pend + `<span class="tc-now" aria-hidden="true">${L.nowMark}</span>` : '') + blocks.map((b, i) => {
            const fill = Math.min(100, b.weight / 40000);
            const pool = b.extras && b.extras.pool ? b.extras.pool.name : '';
            return `<button type="button" class="tc-block${i === 0 && newest ? ' tc-new' : ''}${$('tc-block').dataset.hash === b.id ? ' sel' : ''}" data-i="${i}" aria-label="${esc(L.an.title(b.height))}">
                <span class="tc-cube"><span class="tc-fill" style="height:${fill}%"></span></span>
                <span class="tc-bh">${nf(b.height)}</span>
                <span class="tc-bm">${L.ago(now - b.timestamp)}</span>
                <span class="tc-bm">${nf(b.tx_count)} ${L.tx}</span>
                <span class="tc-bp">${esc(pool)}</span>
            </button>`;
        }).join('<span class="tc-link" aria-hidden="true"></span>');
        // Start the strip at "now": the future (mempool) is to the left, the past to the right
        const wrap = $('tc-chain').parentElement, nowEl = $('tc-chain').querySelector('.tc-now');
        if (nowEl && wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = Math.max(0, nowEl.offsetLeft - wrap.clientWidth * 0.35);
    }

    function renderPools(list) {
        const total = list.reduce((s, p) => s + p.blockCount, 0);
        const top = list.slice(0, 7), rest = total - top.reduce((s, p) => s + p.blockCount, 0);
        const items = top.map(p => [p.name, p.blockCount]); if (rest > 0) items.push([L.others, rest]);
        const colors = ['#00f0ff', '#0072ff', '#4fd1c5', '#9f7aea', '#63b3ed', '#38b2ac', '#a0aec0', '#4a5568'];
        let a0 = -Math.PI / 2; const R = 70, r = 46, cx = 90, cy = 90;
        const arcs = items.map(([, v], i) => {
            const a1 = a0 + 2 * Math.PI * v / total, large = a1 - a0 > Math.PI ? 1 : 0;
            const p = (ang, rad) => `${cx + rad * Math.cos(ang)},${cy + rad * Math.sin(ang)}`;
            const d = `M${p(a0, R)} A${R},${R} 0 ${large} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${large} 0 ${p(a0, r)} Z`;
            a0 = a1; return `<path d="${d}" fill="${colors[i]}"/>`;
        }).join('');
        $('tc-pools').innerHTML = `<h3 class="tc-h3">${L.pools} ${q('pools')}</h3><div class="tc-pools-row"><svg viewBox="0 0 180 180" class="tc-donut" role="img" aria-label="${esc(L.pools)}">${arcs}<text x="90" y="86" text-anchor="middle" class="tc-donut-n">${nf(total)}</text><text x="90" y="104" text-anchor="middle" class="tc-donut-l">${it ? 'blocchi' : 'blocks'}</text></svg>
            <ul class="tc-legend">${items.map(([n, v], i) => `<li><span style="background:${colors[i]}"></span>${esc(n)}<b>${nf(100 * v / total, 1)}%</b></li>`).join('')}</ul></div>`;
    }

    function analyse(b) {
        const box = $('tc-block'); box.dataset.hash = b.id;
        document.querySelectorAll('.tc-block').forEach(el => el.classList.toggle('sel', blocks[+el.dataset.i] && blocks[+el.dataset.i].id === b.id));
        const x = b.extras || {}, hdr = x.header || '';
        const parts = [[0, 4], [4, 36], [36, 68], [68, 72], [72, 76], [76, 80]];
        const le = (h) => h.match(/../g).reverse().join('');
        let headerHtml = '', check = '';
        if (hdr.length === 160) {
            headerHtml = '<div class="tc-bytes">' + parts.map(([s, e], i) => `<span class="f${i}" title="${esc(L.an.fields[i])}">${hdr.slice(s * 2, e * 2).match(/../g).join(' ')}</span>`).join(' ') + '</div>';
            const vals = [
                '0x' + le(hdr.slice(0, 8)), le(hdr.slice(8, 72)), le(hdr.slice(72, 136)),
                new Date(parseInt(le(hdr.slice(136, 144)), 16) * 1000).toLocaleString(it ? 'it-IT' : 'en-GB'),
                '0x' + le(hdr.slice(144, 152)), nf(parseInt(le(hdr.slice(152, 160)), 16))
            ];
            headerHtml += '<dl class="tc-fields">' + vals.map((v, i) => `<div><dt><span class="sw f${i}"></span>${L.an.fields[i]} ${q(['f_version', 'f_prev', 'f_merkle', 'f_time', 'f_bits', 'f_nonce'][i])}</dt><dd>${esc(v)}</dd></div>`).join('') + '</dl>';
            const t0 = performance.now(); const hh = T.hex(T.sha256d(T.fromHex(hdr)).reverse()); const ms = performance.now() - t0;
            const z = hh.match(/^0*/)[0].length;
            check = `<p>${L.an.verify(ms)}</p><p class="tc-hash"><span class="z">${hh.slice(0, z)}</span>${hh.slice(z)}</p>
                <p class="${hh === b.id ? 'tc-ok' : 'tc-ko'}">${hh === b.id ? '✓ ' + L.an.match : '✗ ' + L.an.nomatch}</p>
                <p>${L.an.zeros(z)}</p>`;
        }
        const bits = b.bits, exp = bits >>> 24, mant = BigInt(bits & 0xffffff);
        const target = (mant * (256n ** BigInt(exp - 3))).toString(16).padStart(64, '0');
        const tz = target.match(/^0*/)[0].length;
        const tries = b.difficulty * 2 ** 32;
        const depth = Math.ceil(Math.log2(Math.max(2, b.tx_count)));
        const reward = (x.reward || 0) / 1e8, fees = (x.totalFees || 0) / 1e8, sub = reward - fees;
        const msg = (x.coinbaseSignatureAscii || '').replace(/[^\x20-\x7e]/g, '·').replace(/·{2,}/g, '·').trim();
        box.innerHTML = `<h3 class="tc-h3">${L.an.title(b.height)}</h3>
            <div class="tc-an-grid">
              <div class="tc-an-col">
                <h4>${L.an.header}</h4>${headerHtml}${check}
                <p>${L.an.target}</p><p class="tc-hash tc-target"><span class="z">${target.slice(0, tz)}</span>${target.slice(tz)}</p>
                <p>${L.an.tries(sci(tries))}</p>
              </div>
              <div class="tc-an-col">
                ${x.pool ? `<p class="tc-pool">${esc(L.an.minerBy(x.pool.name))}</p>` : ''}
                ${msg ? `<h4>${L.an.miner} ${q('coinbase')}</h4><p class="tc-coinbase">${esc(msg)}</p>` : ''}
                <p>${L.an.merkle(b.tx_count, depth)}</p>
                <p>${L.an.money(sub, fees, reward ? 100 * fees / reward : 0)}</p>
                <p>${L.an.size(b.size / 1e6, b.weight / 40000)}</p>
                <a class="section-more font-tech" href="https://mempool.space/block/${esc(b.id)}" target="_blank" rel="noopener">${L.an.open}</a>
              </div>
            </div>`;
    }

    async function poll() {
        try {
            const h = +(await fetch(API + '/blocks/tip/height').then(r => r.text()));
            if (h > tipHeight) {
                await loadNetwork(); renderChain(true);
                const s = $('tc-status'); s.textContent = L.newBlock + ' ' + nf(h); s.classList.add('flash');
                setTimeout(() => { s.textContent = L.online + ' · ' + nf(tipHeight); s.classList.remove('flash'); }, 6000);
            }
        } catch (e) { /* try again at the next tick */ }
    }

    const connectBtns = document.querySelectorAll('.tc-connect-btn');
    async function connect() {
        if (root.classList.contains('online')) return;
        connectBtns.forEach(b => { b.disabled = true; }); $('tc-status').textContent = L.connecting;
        try {
            await loadNetwork();
            root.classList.add('online'); renderChain();
            $('tc-status').textContent = L.online + ' · ' + nf(tipHeight);
            clearInterval(pollTimer); pollTimer = setInterval(() => { if (!document.hidden) poll(); }, 60000);
        } catch (e) {
            $('tc-status').textContent = L.fail; connectBtns.forEach(b => { b.disabled = false; });
        }
    }
    connectBtns.forEach(b => b.addEventListener('click', connect));

    // Tabs (the address bar keeps the open tab: #blocchi, #sigillo…)
    const tabs = [...root.querySelectorAll('.tcx-tab')];
    function openTab(id, focus) {
        const t = tabs.find(x => x.dataset.tab === id) || tabs[0];
        tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('tcp-' + x.dataset.tab).hidden = !on; });
        if (focus) t.focus();
        if (t.dataset.tab === 'blocchi' && blocks.length) renderChain();
        root.querySelectorAll('#tcp-' + t.dataset.tab + ' .reveal').forEach(el => el.classList.add('in'));
    }
    tabs.forEach((t, i) => {
        t.addEventListener('click', () => { openTab(t.dataset.tab); history.replaceState(null, '', '#' + t.dataset.tab); });
        t.addEventListener('keydown', (e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
            e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; openTab(n.dataset.tab, true); history.replaceState(null, '', '#' + n.dataset.tab);
        });
    });
    openTab(location.hash.slice(1));
    $('tc-chain').addEventListener('click', (e) => {
        const el = e.target.closest('.tc-block'); if (!el || el.dataset.i === undefined) return;
        analyse(blocks[+el.dataset.i]);
        $('tc-block').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    // ===================================================================
    // 2. Hash: the avalanche effect
    // ===================================================================
    let prevHash = null;
    function doHash() {
        const h = T.sha256(T.utf8($('tc-hash-in').value));
        const hx = T.hex(h);
        if (prevHash) {
            let bits = 0; for (let i = 0; i < 32; i++) { let v = h[i] ^ prevHash[i]; while (v) { bits += v & 1; v >>= 1; } }
            const old = T.hex(prevHash);
            $('tc-hash-out').innerHTML = [...hx].map((c, i) => c !== old[i] ? `<span class="ch">${c}</span>` : c).join('');
            $('tc-hash-diff').innerHTML = L.hashChanged(bits);
        } else {
            $('tc-hash-out').textContent = hx; $('tc-hash-diff').textContent = L.hashFirst;
        }
        prevHash = h;
    }
    $('tc-hash-in').addEventListener('input', doHash);
    doHash();

    // ===================================================================
    // 3. Keys and signatures
    // ===================================================================
    let key = null, Q = null, sig = null, signedMsg = '';
    function row(step, label, value, tip) { return `<li><span class="tc-step">${step}</span><span class="tc-k-label">${label} ${tip ? q(tip) : ''}</span><code>${value}</code></li>`; }
    $('tc-key-gen').addEventListener('click', () => {
        key = T.randomKey(); Q = T.mul(key);
        const pub = T.compress(Q), h160 = T.ripemd160(T.sha256(pub)), addr = T.segwitAddress('tb', 0, h160);
        const xo = T.xonly(Q), tw = T.taprootTweak(xo);
        $('tc-key-out').innerHTML = row('01', L.keySteps[0], T.hex(T.toBytes(key)), 'k_priv') + row('', L.wif, T.wifTestnet(key), 'k_wif') +
            row('02', L.keySteps[1], T.hex(pub), 'k_pub') + row('03', L.keySteps[2], T.hex(h160), 'k_h160') + row('04', L.keySteps[3], addr, 'k_addr') +
            row('05', L.xonly, T.hex(xo), 'k_xonly') + row('06', L.tweak, T.hex(tw), 'k_tweak') + row('07', L.p2tr, T.segwitAddressM('tb', 1, tw), 'k_p2tr');
        sig = null; $('tc-sig-out').innerHTML = ''; $('tc-sign').disabled = false;
    });
    const alg = () => (document.querySelector('input[name="tc-alg"]:checked') || {}).value || 'schnorr';
    function checkSig() {
        if (!sig) return;
        const m = T.sha256(T.utf8($('tc-msg').value));
        const ok = sig.schnorr ? T.schnorrVerify(m, T.xonly(Q), sig.bytes) : T.verify(m, sig, Q);
        $('tc-sig-check').className = ok ? 'tc-ok' : 'tc-ko';
        $('tc-sig-check').textContent = ok ? L.valid : L.invalid;
    }
    $('tc-sign').addEventListener('click', () => {
        if (!key) { $('tc-sig-out').textContent = L.needKey; return; }
        signedMsg = $('tc-msg').value;
        const m = T.sha256(T.utf8(signedMsg));
        let sigHtml;
        if (alg() === 'schnorr') {
            const aux = new Uint8Array(32); crypto.getRandomValues(aux);
            sig = { schnorr: true, bytes: T.schnorrSign(m, key, aux) };
            sigHtml = `<p>${L.signedS}</p><p class="tc-hash">${T.hex(sig.bytes)}</p>`;
        } else {
            sig = T.sign(m, key);
            sigHtml = `<p>${L.signed}</p><p class="tc-hash">r = ${sig.r.toString(16).padStart(64, '0')}<br>s = ${sig.s.toString(16).padStart(64, '0')}</p>`;
        }
        $('tc-sig-out').innerHTML = `<p>${L.msgHash}</p><p class="tc-hash">${T.hex(m)}</p>${sigHtml}<p id="tc-sig-check"></p>`;
        checkSig();
    });
    $('tc-msg').addEventListener('input', checkSig);
    document.querySelectorAll('input[name="tc-alg"]').forEach(r => r.addEventListener('change', () => { sig = null; $('tc-sig-out').innerHTML = ''; }));

    // ===================================================================
    // 4. Mining a toy block
    // ===================================================================
    let mining = false, mineRate = 0, benchRate = 0;
    const zIn = $('tc-mine-z');
    const showExpected = () => { $('tc-mine-z-out').textContent = zIn.value; $('tc-mine-exp').textContent = L.expected(+zIn.value); };
    zIn.addEventListener('input', showExpected); showExpected();

    function updateMinerCompare() {
        const el = $('tc-mine-cmp'); if (!el || !mineRate) return;
        if (!net.hashrate) { el.textContent = L.compareNoNet; return; }
        const yrs = net.difficulty * 2 ** 32 / mineRate / 31557600;
        el.innerHTML = L.compare(mineRate, sci(net.hashrate), sci(yrs));
    }

    $('tc-mine-go').addEventListener('click', () => {
        const btn = $('tc-mine-go');
        if (mining) { mining = false; btn.textContent = L.start; return; }
        mining = true; btn.textContent = L.stop;
        // Quick benchmark, so the speed comparison is meaningful even when a nonce is found at once
        { const b0 = performance.now(), pre = T.utf8('benchmark'); let k = 0; while (performance.now() - b0 < 150) { T.sha256d(T.concat(pre, T.utf8(String(k++)))); } benchRate = k / ((performance.now() - b0) / 1000); }
        const zeros = +zIn.value, want = '0'.repeat(zeros);
        const prefix = T.utf8('Studio Greco Ingegneria | ' + new Date().toISOString() + ' | nonce ');
        let nonce = 0, batch = 2000; const t0 = performance.now();
        const step = () => {
            if (!mining) return;
            const ts = performance.now();
            for (let i = 0; i < batch; i++, nonce++) {
                const h = T.sha256d(T.concat(prefix, T.utf8(String(nonce))));
                if (h[0] === 0 || zeros === 1) {
                    const hx = T.hex(h);
                    if (hx.startsWith(want)) {
                        mining = false; btn.textContent = L.start;
                        const secs = (performance.now() - t0) / 1000; mineRate = secs > 1.5 ? (nonce + 1) / secs : benchRate;
                        $('tc-mine-live').innerHTML = `nonce = <b>${nf(nonce)}</b><br><span class="tc-hash"><span class="z">${hx.slice(0, zeros)}</span>${hx.slice(zeros)}</span>`;
                        $('tc-mine-res').innerHTML = L.found(nonce + 1, secs);
                        updateMinerCompare();
                        return;
                    }
                }
            }
            const dt = performance.now() - ts; batch = Math.max(500, Math.min(50000, Math.round(batch * 14 / Math.max(dt, 1))));
            const secs = (performance.now() - t0) / 1000; mineRate = nonce / Math.max(secs, 0.001);
            $('tc-mine-live').innerHTML = `nonce = ${nf(nonce)}`;
            $('tc-mine-res').textContent = L.mining(nonce, mineRate);
            requestAnimationFrame(step);
        };
        $('tc-mine-res').textContent = ''; requestAnimationFrame(step);
    });
    // ===================================================================
    // 5. Digital notary seal (OpenTimestamps)
    // ===================================================================
    const O = window.OTS, S = L.seal;
    const fileDigest = async (f) => new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()));
    const download = (bytes, name) => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
        a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    };
    const dlBtn = (label) => `<button type="button" class="hero-btn font-tech tc-dl">${label}</button>`;
    let sealDigest = null, sealName = '';
    if (O && $('tc-seal-file')) {
        $('tc-seal-file').addEventListener('change', async (e) => {
            const f = e.target.files[0]; if (!f) return;
            sealName = f.name; $('tc-seal-out').innerHTML = ''; $('tc-seal-hash').textContent = S.hashing;
            e.target.nextElementSibling.textContent = f.name;
            sealDigest = await fileDigest(f);
            $('tc-seal-hash').innerHTML = `<span class="tc-sub">${S.fp}</span><br>${T.hex(sealDigest)}`;
            $('tc-seal-go').disabled = false;
        });
        $('tc-seal-go').addEventListener('click', async () => {
            const out = $('tc-seal-out'); $('tc-seal-go').disabled = true; out.innerHTML = `<p class="tc-sub">${S.sending}</p>`;
            try {
                const proof = await O.stamp(sealDigest);
                const bytes = O.serialize(proof);
                out.innerHTML = `<p class="tc-ok">${S.done(proof.calendars)}</p>${dlBtn(S.dl)}<p class="tc-sub">${S.keep}</p>`;
                out.querySelector('.tc-dl').addEventListener('click', () => download(bytes, sealName + '.ots'));
                download(bytes, sealName + '.ots');
            } catch (err) { out.innerHTML = `<p class="tc-ko">${S.fail}</p>`; $('tc-seal-go').disabled = false; }
        });
        const verReady = () => { $('tc-ver-go').disabled = !($('tc-ver-file').files[0] && $('tc-ver-ots').files[0]); };
        ['tc-ver-file', 'tc-ver-ots'].forEach(id => $(id).addEventListener('change', (e) => {
            if (e.target.files[0]) e.target.nextElementSibling.textContent = e.target.files[0].name; verReady();
        }));
        $('tc-ver-go').addEventListener('click', async () => {
            const out = $('tc-ver-out'), f = $('tc-ver-file').files[0], o = $('tc-ver-ots').files[0];
            let proof;
            try { proof = O.parse(new Uint8Array(await o.arrayBuffer())); } catch (e) { out.innerHTML = `<p class="tc-ko">${S.badOts}</p>`; return; }
            const d = await fileDigest(f);
            if (T.hex(d) !== T.hex(proof.digest)) { out.innerHTML = `<p class="tc-ko">${S.mismatch}</p>`; return; }
            out.innerHTML = `<p class="tc-ok">${S.match}</p><p class="tc-sub">${S.checking}</p>`;
            const upgraded = await O.upgrade(proof);
            const btc = O.attestations(proof).filter(a => a.att.tag === O.TAG_BITCOIN).sort((a, b) => a.att.height - b.att.height);
            let html = `<p class="tc-ok">${S.match}</p>`;
            if (!btc.length) html += `<p class="tc-sub">${S.pending}</p>`;
            else {
                const a = btc[0];
                try {
                    const hash = await fetch(API + '/block-height/' + a.att.height).then(r => r.text());
                    const blk = await fetch(API + '/block/' + hash).then(r => r.json());
                    const mr = T.hex(a.msg.slice().reverse());
                    if (mr === blk.merkle_root) {
                        const when = new Date(blk.timestamp * 1000).toLocaleString(it ? 'it-IT' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' });
                        html += `<p class="tc-ok">${S.proven(nf(a.att.height), when)}</p><p class="tc-sub">${S.merkle}</p><p class="tc-hash">${mr}</p>`;
                    } else html += `<p class="tc-ko">${S.btcFail}</p>`;
                } catch (e) { html += `<p class="tc-ko">${L.fail}</p>`; }
            }
            if (upgraded) html += dlBtn(S.updated);
            out.innerHTML = html;
            const b = out.querySelector('.tc-dl'); if (b) b.addEventListener('click', () => download(O.serialize(proof), o.name));
        });
    }
})();
