// Envio do telemovel para o computador pelo data channel `api`.
//
// 1) `teste` (Details › Upload): N MB de enchimento em frames binarios de 16 KB, com backpressure pelo
//    `bufferedAmount` (1.5 MB: passa o produto banda x RTT de um upload rapido sem deixar crescer a fila de um 4G, onde
//    o Studio ainda tem de carregar). O anfitriao confirma primeiro que sabe contar (`{"t":"sent","ready":true}`), conta
//    os bytes e confirma o total no fim; um anfitriao antigo nao responde e a pagina desiste em 5 s, sem mandar dados
//    para o vazio.
// 2) `envia` (ficheiro a serio): o ficheiro le-se em bocados de 60 KB (a mensagem inteira fica abaixo dos 64 KiB do
//    SCTP), cada bocado vai num frame binario `[tam id][id][seq 4 big-endian][bytes]` com varios em voo e o mesmo
//    limite de 1.5 MB, e o SHA-256 conta-se ao mesmo tempo — um so passe, memoria plana mesmo com dezenas de GB (a
//    WebCrypto so digere um buffer inteiro, que nao cabe). O anfitriao escreve cada bocado direto num temporario e, no
//    fim, confere tamanho e hash antes de o pôr no nome final (`{"t":"put"}` → `ready` → bocados → `{"t":"put-end"}`).
//    Um erro a meio manda `{"t":"cancel","id":…}`: o temporario desaparece no computador.
(function (raiz) {
  const PEDACO = 16 * 1024;          // teste de velocidade: frames pequenos, como a bancada
  const PEDACO_FICHEIRO = 60 * 1024; // ficheiros: um bocado por mensagem, abaixo dos 64 KiB do SCTP
  const BUFFER = 1536 * 1024;
  const BUFFER_MIN = 256 * 1024;      // janela adaptativa: limites
  const BUFFER_MAX = 8 * 1024 * 1024; // = a janela de rececao do SCTP do computador
  const AMOSTRA_MS = 250;             // so se mede a velocidade em janelas de pelo menos isto
  const FOLGA_S = 0.05;               // fila tolerada para alem do RTT
  const PRONTO_MS = 5000;
  const FIM_MS = 60000;

  const dormir = ms => new Promise(ok => setTimeout(ok, ms));
  const emHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

  // ── SHA-256 incremental (um so passe pelo ficheiro) ────────────────────────────────────────────────────────────────
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const ror = (x, n) => (x >>> n) | (x << (32 - n));

  /// SHA-256 sem copiar o ficheiro inteiro: `update(bytes)` quantas vezes for preciso, `digest()` no fim.
  function sha256() {
    const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64), bloco = new Uint8Array(64);
    let usado = 0, total = 0;
    function comprime(p) {
      for (let i = 0; i < 16; i++) w[i] = (p[i * 4] << 24) | (p[i * 4 + 1] << 16) | (p[i * 4 + 2] << 8) | p[i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        const s0 = ror(a, 7) ^ ror(a, 18) ^ (a >>> 3), s1 = ror(b, 17) ^ ror(b, 19) ^ (b >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, k] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g);
        const t1 = (k + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        k = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + k) >>> 0;
    }
    return {
      update(dados) {
        total += dados.length;
        let i = 0;
        if (usado) {
          const n = Math.min(64 - usado, dados.length);
          bloco.set(dados.subarray(0, n), usado);
          usado += n; i = n;
          if (usado === 64) { comprime(bloco); usado = 0; }
        }
        for (; i + 64 <= dados.length; i += 64) comprime(dados.subarray(i, i + 64));
        if (i < dados.length) { bloco.set(dados.subarray(i), 0); usado = dados.length - i; }
        return this;
      },
      digest() {
        const bits = total * 8;
        const fim = new Uint8Array(usado < 56 ? 64 : 128);
        fim.set(bloco.subarray(0, usado), 0);
        fim[usado] = 0x80;
        const dv = new DataView(fim.buffer);
        dv.setUint32(fim.length - 8, Math.floor(bits / 4294967296));
        dv.setUint32(fim.length - 4, bits >>> 0);
        for (let i = 0; i < fim.length; i += 64) comprime(fim.subarray(i, i + 64));
        const s = new Uint8Array(32);
        for (let i = 0; i < 8; i++) { s[i * 4] = h[i] >>> 24; s[i * 4 + 1] = h[i] >>> 16; s[i * 4 + 2] = h[i] >>> 8; s[i * 4 + 3] = h[i]; }
        return s;
      }
    };
  }
  const sha256Hex = bytes => emHex(sha256().update(bytes).digest());

  // ── a fila das respostas do anfitriao ──────────────────────────────────────────────────────────────────────────────
  /// Fila das respostas `{"t":"sent"}` / `{"t":"put"}` do anfitriao: a pagina entrega-as por `recebe`, o teste ou o
  /// envio de ficheiro esperam por elas por ordem. Sem resposta, `espera` falha com o prazo dado.
  function caixa() {
    const fila = [], esperas = [];
    const cx = {
      falha: null,
      recebe(m) {
        if (m && m.ok === false && m.error) cx.falha = m.error;
        const ok = esperas.shift();
        if (ok) ok(m); else fila.push(m);
      },
      espera(ms) {
        if (fila.length) return Promise.resolve(fila.shift());
        return new Promise((ok, falha) => {
          const t = setTimeout(() => falha(new Error('The computer did not answer the upload.')), ms);
          esperas.push(m => { clearTimeout(t); ok(m); });
        });
      }
    };
    return cx;
  }

  // ── ritmo adaptativo ───────────────────────────────────────────────────────────────────────────────────────────────
  /// Janela de bytes em voo (`bufferedAmount` maximo). Parte de 1.5 MB e segue a velocidade medida (bytes que o canal
  /// escoou) x (RTT do aperto de maos + 50 ms): o produto banda x RTT sem deixar crescer a fila. Fica entre 256 KB e
  /// 8 MB, e nunca acima de `maxRecetor` (o que o computador anuncia em `window`).
  function ritmo({ inicial = BUFFER, min = BUFFER_MIN, max = BUFFER_MAX, maxRecetor = 0, rttMs = 0 } = {}) {
    const teto = maxRecetor > 0 ? Math.min(max, Math.max(min, maxRecetor)) : max;
    const limita = v => Math.round(Math.max(min, Math.min(teto, v)));
    let janela = limita(inicial), t0 = null, b0 = 0, ultimo = 0;
    return {
      get janela() { return janela; },
      /// `enviados` = total entregue ao canal; `emFila` = `bufferedAmount`; `t` em ms.
      amostra(enviados, emFila, t) {
        const escoado = enviados - emFila;
        if (t0 === null) { t0 = t; b0 = escoado; return janela; }
        if (t - t0 < AMOSTRA_MS) return janela;
        const bps = (escoado - b0) * 1000 / (t - t0);
        t0 = t; b0 = escoado;
        // So aprende com a janela cheia: com a fila vazia a velocidade medida e a do emissor, nao a do canal.
        if (bps > 0 && emFila >= janela * 0.5) {
          ultimo = bps;
          janela = limita(bps * (Math.max(0, rttMs) / 1000 + FOLGA_S));
        }
        return janela;
      },
      get bps() { return ultimo; },
    };
  }

  // ── teste de velocidade do envio ───────────────────────────────────────────────────────────────────────────────────
  async function teste({ dc, bytes, id, caixa: cx, chunk = PEDACO, buffer = BUFFER, agora = () => performance.now(),
                        dormir: espera = dormir, prontoMs = PRONTO_MS, fimMs = FIM_MS }) {
    if (!dc || dc.readyState !== 'open') throw new Error('Connect to your device first.');
    if (!(bytes > 0)) throw new Error('Nothing to upload.');
    const manda = d => {
      try { dc.send(d); } catch { throw new Error('The connection closed during the upload.'); }
    };
    manda(JSON.stringify({ t: 'send', id }));
    let ack;
    try { ack = await cx.espera(prontoMs); }
    catch { throw new Error('Your device needs the latest Fork Studio for the upload speed test.'); }
    if (!ack || ack.ready !== true) throw new Error('Your device needs the latest Fork Studio for the upload speed test.');
    // A medida comeca depois do `ready`: o pedido e a resposta sao so o aperto de maos, nao entram no Mbit/s.
    const t0 = agora();
    let enviados = 0;
    const bloco = new Uint8Array(chunk);
    while (enviados < bytes) {
      if (dc.bufferedAmount > buffer) { await espera(2); continue; }
      const n = Math.min(chunk, bytes - enviados);
      manda(n === chunk ? bloco : bloco.subarray(0, n));
      enviados += n;
    }
    manda(JSON.stringify({ t: 'sent', id }));
    let fim;
    try { fim = await cx.espera(fimMs); }
    catch { throw new Error('The computer did not confirm the upload in time.'); }
    if (fim.bytes !== enviados) throw new Error('The computer received ' + fim.bytes + ' of ' + enviados + ' bytes.');
    const ms = agora() - t0;
    return { bytes: fim.bytes, ms, mbit: ms > 0 ? fim.bytes * 8 / (ms / 1000) / 1e6 : 0 };
  }

  // ── um ficheiro a serio ────────────────────────────────────────────────────────────────────────────────────────────
  /// Manda `file` ao computador. `progresso(enviados, total)` a cada bocado (a pagina mostra a percentagem). Devolve
  /// `{ bytes, ms, mbit, name, path }` — o caminho que o computador confirma. Sem `ready` (anfitriao antigo) nao se
  /// envia um unico byte. A qualquer falha manda `cancel`, para o temporario do outro lado nao ficar no disco.
  async function envia({ dc, file, id, caixa: cx, buffer = BUFFER, agora = () => performance.now(),
                        dormir: espera = dormir, prontoMs = PRONTO_MS, fimMs = FIM_MS, progresso,
                        maxMensagem = 65536, adapta = true }) {
    if (!dc || dc.readyState !== 'open') throw new Error('Connect to your device first.');
    if (!file || !(file.size > 0)) throw new Error('That file is empty.');
    const total = file.size;
    const idBytes = new TextEncoder().encode(id);
    const manda = d => {
      if (dc.readyState !== 'open') throw new Error('The connection closed during the upload.');
      try { dc.send(d); } catch { throw new Error('The connection closed during the upload.'); }
    };
    const desiste = por => { try { dc.send(JSON.stringify({ t: 'cancel', id })) } catch {} throw new Error(por) };
    const tPedido = agora();
    manda(JSON.stringify({ t: 'put', id, size: total, name: file.name || 'file' }));
    let ack, tPronto;
    try { ack = await cx.espera(prontoMs); }
    catch { throw new Error('Your device needs the latest Fork Studio to receive files.'); }
    tPronto = agora();
    if (!ack || ack.ready !== true) throw new Error(ack && ack.error ? ack.error : 'Your device needs the latest Fork Studio to receive files.');
    // O computador diz o tamanho do bocado que quer; nunca acima do que cabe numa mensagem SCTP.
    const pedaco = Math.max(16 * 1024, Math.min(ack.chunk > 0 ? ack.chunk : PEDACO_FICHEIRO, maxMensagem - 1024));
    const r = adapta === false ? null : ritmo({ inicial: buffer, maxRecetor: ack.window > 0 ? ack.window : 0, rttMs: tPronto - tPedido });
    const hash = sha256();
    const t0 = agora();
    let enviados = 0, seq = 0;
    try {
      while (enviados < total) {
        if (cx && cx.falha) throw new Error(cx.falha);
        const n = Math.min(pedaco, total - enviados);
        const dados = new Uint8Array(await file.slice(enviados, enviados + n).arrayBuffer());
        hash.update(dados);
        const moldura = new Uint8Array(5 + idBytes.length + n); // [tam id][id][seq 4 big-endian][bytes]
        moldura[0] = idBytes.length;
        moldura.set(idBytes, 1);
        new DataView(moldura.buffer, 1 + idBytes.length, 4).setUint32(0, seq);
        moldura.set(dados, 5 + idBytes.length);
        while (dc.bufferedAmount > (r ? r.janela : buffer)) { await espera(2); if (dc.readyState !== 'open') throw new Error('The connection closed during the upload.'); }
        manda(moldura);
        enviados += n; seq += 1;
        if (r) r.amostra(enviados, dc.bufferedAmount, agora());
        if (progresso) progresso(enviados, total);
      }
      const sha256 = emHex(hash.digest());
      manda(JSON.stringify({ t: 'put-end', id, size: total, sha256 }));
      let fim;
      try { fim = await cx.espera(fimMs); }
      catch { throw new Error('The computer did not confirm the file in time.'); }
      if (!fim || fim.ok !== true) throw new Error((fim && fim.error) || 'The computer did not confirm the file.');
      if (fim.bytes !== total) throw new Error('The computer received ' + fim.bytes + ' of ' + total + ' bytes.');
      const ms = agora() - t0;
      return { bytes: fim.bytes, ms, mbit: ms > 0 ? total * 8 / (ms / 1000) / 1e6 : 0, name: fim.name || file.name, path: fim.path || '' };
    } catch (e) {
      desiste((e && e.message) || 'The upload failed.');
    }
  }

  const api = { teste, envia, caixa, sha256, sha256Hex, ritmo, PEDACO, PEDACO_FICHEIRO, BUFFER, BUFFER_MIN, BUFFER_MAX };
  raiz.ForkUpload = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
