// Fork Labels: a caixa de entrada no enxame, do lado do browser. A pagina abre a copia selada do formulario que a label
// deixou em anfitrioes, cifra AQUI a resposta e os ficheiros para a publica da label e poe-nos em ate 3 computadores.
// "Recebido" so quando um confirma o envio inteiro pelo hash; diz-se sempre em quantos esta. Formatos: core-crypto/at_rest.rs (FKB2, FKM1, FKX1),
// core-p2p/swarm/caixa.rs (as rotas) e labels-web/caixa.rs (quem abre).
(function (g) {
  'use strict';
  const subtle = g.crypto.subtle, te = new TextEncoder(), td = new TextDecoder();
  const BLOCO = 1024 * 1024 - 8, PEDACO = 40 * 1024, PARTE = 100, COPIAS = 3;
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
  const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sha256 = async b => new Uint8Array(await subtle.digest('SHA-256', b));
  const sorte = n => g.crypto.getRandomValues(new Uint8Array(n));
  const dorme = ms => new Promise(r => setTimeout(r, ms));
  const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  // ── os formatos ──
  async function hkdf(salt, ikm, info) {
    const k = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, 256));
  }
  const aes = (k, uso) => subtle.importKey('raw', k, 'AES-GCM', false, [uso]);
  const gcm = (iv, aad) => ({ name: 'AES-GCM', iv, additionalData: aad });
  const NONCE0 = new Uint8Array(12);

  async function selaBloco(chave, claro) {
    const sha = await sha256(claro);
    const corpo = new Uint8Array(Math.ceil((claro.length + 8) / 65536) * 65536);
    new DataView(corpo.buffer).setBigUint64(0, BigInt(claro.length), true);
    corpo.set(claro, 8);
    const cab = cat(te.encode('FKB2'), chave.epoch);
    const k = await hkdf(chave.epoch, chave.key, cat(te.encode('fork/block-key/v1'), sha));
    const bytes = cat(cab, new Uint8Array(await subtle.encrypt(gcm(NONCE0, cab), await aes(k, 'encrypt'), corpo)));
    return { cid: hex(await sha256(bytes)), sha: hex(sha), len: bytes.length, bytes };
  }
  async function abreBloco(chave, ref, bytes) {
    if (hex(await sha256(bytes)) !== ref.cid) throw new Error('A block does not match its hash.');
    const sha = unhex(ref.sha), cab = bytes.subarray(0, 20);
    const k = await hkdf(chave.epoch, chave.key, cat(te.encode('fork/block-key/v1'), sha));
    const corpo = new Uint8Array(await subtle.decrypt(gcm(NONCE0, cab), await aes(k, 'decrypt'), bytes.subarray(20)));
    const n = Number(new DataView(corpo.buffer).getBigUint64(0, true));
    return corpo.subarray(8, 8 + n);
  }
  const chaveManifesto = c => hkdf(c.epoch, c.key, te.encode('fork/manifest-key/v1'));
  async function selaManifesto(chave, versao, claro) {
    const iv = sorte(12), magia = te.encode('FKM1');
    const ct = await subtle.encrypt(gcm(iv, cat(magia, chave.epoch, te.encode(versao))), await aes(await chaveManifesto(chave), 'encrypt'), claro);
    return cat(magia, chave.epoch, iv, new Uint8Array(ct));
  }
  async function abreManifesto(chave, versao, b) {
    const iv = b.subarray(20, 32), aad = cat(b.subarray(0, 4), chave.epoch, te.encode(versao));
    return new Uint8Array(await subtle.decrypt(gcm(iv, aad), await aes(await chaveManifesto(chave), 'decrypt'), b.subarray(32)));
  }
  /// FKX1: a chave do envio embrulhada para a publica X25519 da label.
  async function embrulha(publica, chave) {
    const efemera = await subtle.generateKey({ name: 'X25519' }, false, ['deriveBits']);
    const eph = new Uint8Array(await subtle.exportKey('raw', efemera.publicKey));
    const dela = await subtle.importKey('raw', publica, { name: 'X25519' }, false, []);
    const comum = new Uint8Array(await subtle.deriveBits({ name: 'X25519', public: dela }, efemera.privateKey, 256));
    const k = await hkdf(cat(eph, publica), comum, te.encode('fork/device-wrap/v1'));
    const cab = cat(te.encode('FKX1'), chave.epoch, eph);
    return cat(cab, new Uint8Array(await subtle.encrypt(gcm(NONCE0, cab), await aes(k, 'encrypt'), chave.key)));
  }

  /// O que vai depois da porta: `~<k>.<fp>`. A chave de cada formulario e SHA-256(dominio | k | link).
  async function chaveDoFormulario(k, link) {
    const junta = d => sha256(cat(te.encode(d), k, te.encode(link)));
    return { key: await junta('fork-box-key/1'), epoch: (await junta('fork-box-epoch/1')).subarray(0, 16) };
  }

  // ── os anfitrioes ──
  /// `liga(porta)` = a ligacao a um computador (a mesma apresentacao da porta da label).
  function anfitrioes({ porta, sinais, liga }) {
    let lista = null;
    const ligados = new Map();
    return {
      async lista(de_novo) { if (!lista || de_novo) lista = await sinais.hosts(porta); return lista; },
      async canal(h) {
        let p = ligados.get(h.door);
        if (!p) { p = liga(h.door); ligados.set(h.door, p); p.catch(() => ligados.delete(h.door)); }
        return (await p).canal;
      },
      larga(h) { ligados.delete(h.door); },
    };
  }

  async function junta(canal, path, obj) {
    const r = await canal.json(path, obj);
    if (!r.ok) { const e = new Error(r.error || 'The computer refused.'); e.status = r.status; throw e; }
    return r;
  }
  async function bytesDe(canal, path, obj) {
    const r = await canal.pede(path, te.encode(JSON.stringify(obj)));
    if (r.status !== 200) throw new Error('A block is not there.');
    return cat(...r.partes);
  }

  /// A copia selada do formulario, do primeiro anfitriao que a der.
  async function formulario({ hosts, porta, k, fp, link }) {
    const chave = await chaveDoFormulario(k, link), id = hex(await sha256(te.encode(link)));
    const todos = await hosts.lista();
    if (!todos.length) throw new Error('No computer is available right now. Please try again later.');
    return Promise.any(todos.map(async h => {
      const canal = await hosts.canal(h);
      const ref = await junta(canal, '/box/head', { door: porta, kind: 'form', id });
      const f = JSON.parse(td.decode(await abreManifesto(chave, 'form', unb64(ref.head))));
      if (!igual((await sha256(unhex(f.box))).subarray(0, 16), fp)) throw new Error('This copy is not from the label.');
      f.ficheiro = async what => {
        const x = f.files[what];
        if (!x) return null;
        const partes = [];
        for (const b of x.blocks) partes.push(await abreBloco(chave, b, await bytesDe(canal, '/box/get', { door: porta, kind: 'form', id, cid: b.cid })));
        return new Blob(partes, { type: x.type });
      };
      return f;
    })).catch(e => { throw new Error((e.errors && e.errors[0] && e.errors[0].message) || 'This form is not available right now. Please try again later.'); });
  }

  // ── o envio ──
  /// O que se envia, ja fechado: blocos (dos ficheiros e da lista do que vai) e a cabeca. `ops` = [{route, body, files: [[campo, File]]}].
  async function pacote(form, link, ops, sid) {
    const chave = { key: sorte(32), epoch: sorte(16) }, blocos = [];
    const manifesto = { v: 1, link, ops: [] };
    const guarda = async (fonte) => {
      const b = await selaBloco(chave, await fonte());
      blocos.push({ cid: b.cid, len: b.len, fonte });
      return { cid: b.cid, sha: b.sha, len: b.len };
    };
    for (const op of ops) {
      const files = [];
      for (const [field, f] of op.files || []) {
        const refs = [];
        for (let i = 0; i < f.size; i += BLOCO) refs.push(await guarda(async () => new Uint8Array(await f.slice(i, i + BLOCO).arrayBuffer())));
        files.push({ field, name: f.name, size: f.size, blocks: refs });
      }
      manifesto.ops.push({ route: op.route, body: op.body, files });
    }
    const texto = te.encode(JSON.stringify(manifesto)), lista = [];
    for (let i = 0; i < texto.length; i += BLOCO) { const p = texto.slice(i, i + BLOCO); lista.push(await guarda(async () => p)); }
    const cabeca = cat(await embrulha(unhex(form.box), chave), await selaManifesto(chave, sid, te.encode(JSON.stringify({ manifest: lista }))));
    return { sid, chave, blocos, cabeca: b64(cabeca), bytes: blocos.reduce((n, b) => n + b.len, 0) };
  }

  /// Um anfitriao: comeca (ou retoma), manda o que falta e fecha. So volta com "guardado".
  async function poeNum(canal, porta, form, p, sinal) {
    const base = { door: porta, kind: 'sub', id: p.sid };
    const tenho = new Set();
    let feito = false;
    for (let de = 0; de < p.blocos.length; de += PARTE) {
      const r = await junta(canal, '/box/start', Object.assign({ ticket: form.ticket, total: p.blocos.length, from: de,
        blocks: p.blocos.slice(de, de + PARTE).map(b => ({ cid: b.cid, len: b.len })) }, base));
      r.have.forEach(c => tenho.add(c)); feito = r.done;
    }
    if (feito) return;
    for (const b of p.blocos) {
      if (tenho.has(b.cid)) { sinal(b.len); continue; }
      const { bytes } = await selaBloco(p.chave, await b.fonte());
      const total = Math.ceil(bytes.length / PEDACO); let prox = 0;
      const um = async () => {
        while (prox < total) {
          const off = prox++ * PEDACO, parte = bytes.subarray(off, off + PEDACO);
          const r = await canal.pede('/box/chunk', parte, { 'x-door': porta, 'x-kind': 'sub', 'x-id': p.sid, 'x-cid': b.cid, 'x-off': String(off) });
          if (r.status !== 200) { let m = {}; try { m = JSON.parse(td.decode(cat(...r.partes))); } catch {} const e = new Error(m.error || 'The sending failed.'); e.status = r.status; throw e; }
          sinal(parte.length);
        }
      };
      await Promise.all(Array.from({ length: 8 }, um));
    }
    await junta(canal, '/box/commit', Object.assign({ head: p.cabeca }, base));
  }

  /// Poe o pacote em ate 3 computadores, varios ao mesmo tempo (um que ja nao esta custa so o prazo da ligacao). Volta
  /// quando o PRIMEIRO confirma tudo, e continua em fundo ate haver 3 enquanto a pagina estiver aberta.
  /// `aviso(confirmados, 3)` = cada vez que muda. Falha so quando o anfitriao diz que nao pode (bilhete, limite, quota)
  /// ou quando nenhum aceitou.
  function envia({ hosts, porta, form, p, progresso, aviso, copias = COPIAS, espera = 4000 }) {
    const guardados = new Set(), andado = new Map();
    let primeiro, falha;
    const feito = new Promise((a, b) => { primeiro = a; falha = b; });
    async function volta() {
      const todos = await hosts.lista(true).catch(() => []);
      let fatal = null, vagas = copias - guardados.size;
      const fila = [];
      const vaga = () => new Promise(r => { if (vagas > 0) { vagas--; r(); } else fila.push(r); });
      const solta = () => { const r = fila.shift(); if (r) r(); else vagas++; };
      await Promise.all(todos.filter(h => !guardados.has(h.door)).map(async h => {
        let canal;
        try { canal = await hosts.canal(h); } catch { return hosts.larga(h); }
        await vaga();
        if (guardados.size >= copias || fatal) return solta();
        try {
          await poeNum(canal, porta, form, p, n => {
            andado.set(h.door, (andado.get(h.door) || 0) + n);
            progresso && progresso(Math.min(1, Math.max(...andado.values()) / p.bytes));
          });
          guardados.add(h.door);
          aviso && aviso(guardados.size, copias);
          primeiro();
          if (guardados.size >= copias) fila.splice(0).forEach(r => r());
        } catch (e) {
          andado.delete(h.door);
          if ([403, 413, 429].includes(e.status)) fatal = e;
          else if (e.status === 507 && e.message === 'quota full') fatal = new Error('The label’s receiving space is full. Please try again later.');
          if (!e.status) hosts.larga(h);
          solta();
        }
      }));
      return fatal;
    }
    (async () => {
      for (let n = 0; guardados.size < copias; n++) {
        const fatal = await volta();
        if (guardados.size >= copias) break;
        // com uma copia o envio esta aceite: continua-se a procurar as outras, sem pressa
        if (fatal && !guardados.size) return falha(fatal);
        if (!guardados.size && n >= 2) return falha(new Error('No computer could take your files right now. Please try again later. What you filled in is still here.'));
        if (!guardados.size) aviso && aviso(0, copias);
        await dorme(espera * Math.min(n + 1, 15));
      }
    })().catch(e => falha(e));
    return feito.then(() => guardados.size);
  }

  // ── o que a label iria recusar, dito antes de sair daqui ──
  /// O kbps medio de um MP3 (labels-web/media.rs); 0 se nao for um.
  async function kbps(file) {
    const b = new Uint8Array(await file.slice(0, 3 * 1024 * 1024).arrayBuffer());
    let i = 0;
    if (td.decode(b.subarray(0, 3)) === 'ID3') i = 10 + b.subarray(6, 10).reduce((a, x) => (a << 7) | (x & 127), 0);
    const h = i >= b.length ? new Uint8Array(await file.slice(i, i + 3 * 1024 * 1024).arrayBuffer()) : b.subarray(i);
    const V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0], V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
    let soma = 0, n = 0, lixo = 0;
    for (let p = 0; p + 4 <= h.length && n < 4000 && lixo <= 4096;) {
      const ver = (h[p + 1] >> 3) & 3, bi = h[p + 2] >> 4, si = (h[p + 2] >> 2) & 3;
      const valido = h[p] === 255 && (h[p + 1] & 0xe0) === 0xe0 && ver !== 1 && ((h[p + 1] >> 1) & 3) === 1 && si < 3;
      const k = (ver === 3 ? V1 : V2)[bi];
      if (valido && k > 0) {
        const taxa = [44100, 48000, 32000][si] >> (ver === 3 ? 0 : ver === 2 ? 1 : 2);
        soma += k; n++; p += Math.floor((ver === 3 ? 144 : 72) * k * 1000 / taxa) + ((h[p + 2] >> 1) & 1);
      } else { lixo++; p++; }
    }
    return n < 3 ? 0 : Math.floor(soma / n);
  }

  g.ForkBox = { anfitrioes, formulario, pacote, envia, kbps, selaBloco, abreBloco, selaManifesto, abreManifesto, embrulha, chaveDoFormulario, unb64, hex, sorte, BLOCO };
})(globalThis);
