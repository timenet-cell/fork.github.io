// Fork Labels: as paginas de quem nao tem conta (os endereços antigos, app.py:8791-9799 e 10707-10744, e About/Privacy,
// 9114). A pagina e fixa; abre da copia selada que a label deixou no enxame (box.js) e, se o computador da label estiver
// ligado, do proprio (a porta de visitantes, packages/labels-web), que so e o caminho mais rapido.
// O link e `label.html#<porta>~<k>.<fp>/<endereco antigo>`: o que vai depois de `#` nunca chega a servidor nenhum.
(function () {
  const SEM_LIGACAO = 'The connection dropped. Please try again.';
  const caiu = () => Object.assign(new Error(SEM_LIGACAO), { ligacao: true });
  const PEDACO = 40 * 1024;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mb = b => (b / 1048576).toFixed(b > 1e8 ? 0 : 1) + ' MB';
  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  function le(hash) {
    const h = String(hash || '').replace(/^#/, '');
    if (h === 'about' || h === 'privacy') return { publica: h };
    const m = h.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:~([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22}))?(\/[A-Za-z0-9_\-/]{2,120})$/);
    return m ? Object.assign({ porta: m[1], link: m[4] }, m[2] ? { k: m[2], fp: m[3] } : {}) : null;
  }

  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const uuid = () => (globalThis.crypto.randomUUID ? globalThis.crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ globalThis.crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16)));

  // Abre o canal com o computador da label. `sinais` = { ouve(conn, recebe) -> fecha, envia(porta, sinal) };
  // `cria` = () => RTCPeerConnection. Sem resposta no prazo, o computador esta desligado.
  async function liga({ porta, sinais, cria, prazo = 12000 }) {
    const conn = uuid(), eu = uuid(), pc = cria(), dc = pc.createDataChannel('api');
    dc.binaryType = 'arraybuffer';
    const sinal = (kind, extra) => sinais.envia(porta, Object.assign({ v: 1, kind, conn, from: eu, to: porta, ts: Math.floor(Date.now() / 1000) }, extra));
    let fecha = () => {}, relogio;
    const fim = () => { clearTimeout(relogio); try { fecha(); } catch {} };
    try {
      await new Promise((ok, falha) => {
        relogio = setTimeout(() => falha(caiu()), prazo);
        const pendentes = []; let descrita = false;
        const candidato = c => pc.addIceCandidate({ candidate: c.candidate, sdpMid: c.sdp_mid ?? '0', sdpMLineIndex: c.sdp_mline_index ?? 0 }).catch(() => {});
        dc.onopen = ok;
        Promise.resolve(sinais.ouve(conn, async s => {
          if (s.conn !== conn) return;
          if (s.kind === 'answer') { await pc.setRemoteDescription({ type: 'answer', sdp: s.sdp }); descrita = true; pendentes.splice(0).forEach(candidato); }
          else if (s.kind === 'ice' && s.candidate) { descrita ? candidato(s.candidate) : pendentes.push(s.candidate); }
          else if (s.kind === 'bye') falha(caiu());
        })).then(async f => {
          fecha = f || fecha;
          pc.onicecandidate = e => { if (e.candidate) sinal('ice', { candidate: { candidate: e.candidate.candidate, sdp_mid: e.candidate.sdpMid, sdp_mline_index: e.candidate.sdpMLineIndex } }); };
          const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
          await sinal('offer', { sdp: offer.sdp });
        }).catch(() => falha(caiu()));
      });
    } catch (e) { fim(); try { pc.close(); } catch {} throw e; }
    fim();
    return { canal: canal(dc), fecha: () => pc.close() };
  }

  // Os pedidos sobre o data channel: o mesmo formato do telemovel (`req`, `res` e os bocados binarios).
  function canal(dc) {
    let n = 0; const pend = new Map();
    dc.onmessage = ev => {
      if (typeof ev.data !== 'string') {
        const v = new Uint8Array(ev.data), k = v[0], id = new TextDecoder().decode(v.subarray(1, 1 + k)), p = pend.get(id);
        if (!p) return;
        if (v.length > 2 + k) p.partes.push(v.slice(2 + k));
        if (v[1 + k] === 1) fecha(id, p);
        return;
      }
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      const p = m.t === 'res' && pend.get(m.id);
      if (!p) return;
      if (m.seq === 0) { p.status = m.status; p.headers = m.headers || {}; }
      if (m.body) p.partes.push(Uint8Array.from(atob(m.body), c => c.charCodeAt(0)));
      if (m.last) fecha(m.id, p);
    };
    function fecha(id, p) { pend.delete(id); clearTimeout(p.relogio); p.ok({ status: p.status, headers: p.headers, partes: p.partes }); }
    dc.onclose = () => { for (const p of pend.values()) { clearTimeout(p.relogio); p.falha(caiu()); } pend.clear(); };
    function pede(path, bytes, headers) {
      return new Promise((ok, falha) => {
        const id = 'v' + (++n);
        const p = { ok, falha, partes: [], headers: {}, status: 0, relogio: setTimeout(() => { pend.delete(id); falha(caiu()); }, 120000) };
        if (dc.readyState !== 'open') { clearTimeout(p.relogio); return falha(caiu()); }
        pend.set(id, p);
        dc.send(JSON.stringify({ t: 'req', id, method: 'POST', path, headers: headers || {}, body: b64(bytes), bin: true }));
      });
    }
    const texto = partes => partes.map(x => new TextDecoder().decode(x)).join('');
    async function json(path, obj) {
      const r = await pede(path, new TextEncoder().encode(JSON.stringify(obj)));
      let d; try { d = JSON.parse(texto(r.partes)); } catch { d = { ok: false, error: 'Something went wrong. Please try again.' }; }
      d.status = r.status; return d;
    }
    async function ficheiro(link, what) {
      const r = await pede('/g/file', new TextEncoder().encode(JSON.stringify({ link, what })));
      if (r.status !== 200) return null;
      return new Blob(r.partes, { type: r.headers['content-type'] || 'application/octet-stream' });
    }
    // Um ficheiro aos bocados; devolve o id do envio.
    async function sobe(link, field, file, progresso) {
      const c = await json('/g/up/start', { link, field, name: file.name, size: file.size });
      if (!c.ok) throw new Error(c.error);
      const total = Math.ceil(file.size / PEDACO); let feitos = 0, prox = 0;
      const um = async () => {
        while (prox < total) {
          const i = prox++, parte = new Uint8Array(await file.slice(i * PEDACO, (i + 1) * PEDACO).arrayBuffer());
          const r = await pede('/g/up/chunk', parte, { 'x-upload': c.id, 'x-seq': String(i) });
          if (r.status !== 200) throw new Error(JSON.parse(texto(r.partes) || '{}').error || 'The upload failed. Please try again.');
          feitos++; progresso && progresso(feitos / total);
        }
      };
      await Promise.all(Array.from({ length: 4 }, um));
      return c.id;
    }
    return { pede, json, ficheiro, sobe };
  }

  // ── as paginas (os textos sao os dos templates antigos) ──
  const botao = (t, id) => `<button class="go" id="${id || 'send'}" type="submit">${esc(t)}</button>`;
  const campo = (k, lab, req, v) => `<label for="${k}" class="${req ? 'req' : ''}">${esc(lab)}</label><input id="${k}" name="${k}" ${req ? 'required' : ''} value="${esc(v)}" ${k === 'email' ? 'type="email" autocomplete="email"' : k === 'phone' ? 'type="tel" autocomplete="tel"' : ''}>`;
  const barra = '<div class="bar" id="bar"><i id="barfill"></i></div><div class="err" id="err"></div>';
  const escolha = (id, accept, texto, req) => `<label class="drop"><input type="file" id="${id}" accept="${esc(accept)}" ${req ? 'required' : ''}><span>${esc(texto)}</span></label>`;
  const resposta = '<div class="form answer"><div class="row"><button class="go" type="button" data-a="yes">Approve</button><button class="ghost" type="button" data-a="no">Reject</button></div><div id="reason-box" hidden><label for="reason" class="req">Why are you rejecting it?</label><textarea id="reason" placeholder="Tell us what should change"></textarea><div class="row"><button class="ghost" type="button" data-a="no">Send rejection</button></div></div><div class="err" id="err"></div></div>';

  const passos = s => `<div class="steps">${s.map(x => `<span class="${esc(x.st)}">${x.st === 'done' ? '✓ ' : ''}${esc(x.name)}</span>`).join('')}</div>`;
  function area(a, dentro) {
    const promo = a.promo.map(p => `<a class="trk hd" data-go="${esc(p.url)}"><div class="t1"><span class="tt">${esc(p.title)} — bio and photos</span><span class="wait">Send bio and photos</span></div></a>`).join('');
    return promo + a.tracks.map(t => t.me
      ? `<div class="trk me"><div class="t1"><span class="tt">${esc(t.title)}</span><span class="wait">${esc(t.text)}</span></div>${passos(t.steps)}<div class="open">${dentro}</div></div>`
      : t.url ? `<a class="trk hd" data-go="${esc(t.url)}"><div class="t1"><span class="tt">${esc(t.title)}</span><span class="wait${t.todo ? ' todo' : ''}">${esc(t.text)}</span></div>${passos(t.steps)}</a>`
      : `<div class="trk"><div class="t1"><span class="tt">${esc(t.title)}</span><span class="wait">${esc(t.text)}</span></div>${passos(t.steps)}</div>`).join('');
  }

  const VISTAS = {
    done: d => `<div class="note"><span class="ok">✓</span> ${esc(d.message)}</div>`,
    hub: () => '',
    data: d => `<form class="form" id="f" data-kind="data">${d.fields.map(([k, l, r]) => campo(k, l, r, d.values[k])).join('')}<div class="err" id="err"></div><div class="row">${botao('Send my details')}</div></form>`,
    codata: d => `<form class="form" id="f" data-kind="codata"><label for="name">Your artist name</label><input id="name" name="name" value="${esc(d.values.name)}"><div class="help">If you are a separate artist on this track, write your artist name. If you are a member of ${esc(d.display)}, leave it empty.</div>${d.fields.filter(f => f[0] !== 'name').map(([k, l, r]) => campo(k, l, r, d.values[k])).join('')}<div class="err" id="err"></div><div class="row">${botao('Send my details')}</div></form>`,
    coconfirm: d => `<form id="f" data-kind="confirm"><div class="note">Please confirm within ${esc(d.days)} days. The submission only goes ahead once every person has confirmed.</div><div class="row">${botao('Yes, I confirm — I’m on this track')}</div><div class="err" id="err"></div></form>`,
    agreement: d => (d.signed ? `<div class="note">${d.accepted ? `<span class="ok">✓</span> Accepted by ${esc(d.label.name)}` : 'Uploaded'}: <b>${esc(d.signed.name)}</b> · ${esc(String(d.signed.at).slice(0, 16))} <button class="ghost sm" type="button" data-get="signed" data-name="${esc(d.signed.name)}">Download</button></div><div class="help">${d.accepted ? `No new uploads — you can view and download it here until ${esc(d.signed.until)}.` : `Any of you can view it or upload a corrected version until ${esc(d.label.name)} accepts it. Visible here until ${esc(d.signed.until)}.`}</div>` : '')
      + (d.accepted ? '' : `<form class="form" id="f" data-kind="agreement">${escolha('file', d.accept, d.pick_text, true)}${barra}<div class="row">${botao('Upload')}</div></form>`),
    premaster: d => `<form class="form" id="f" data-kind="premaster"><div class="note"><b>Mixdown specs</b><br>· WAV or AIFF, <b>24/32-bit</b>, <b>44.1/88.2 kHz</b><br>· <b>Unlimited</b> — no limiter on the master<br>· Loudness preferably <b>not going below -10.5 LUFS</b></div><label for="track_name" class="req">Track name</label><input id="track_name" required value="${esc(d.track_name)}"><label for="mix_name">Mix name</label><input id="mix_name" placeholder="e.g. Original Mix, Extended Mix" value="${esc(d.mix_name)}">${escolha('file', d.accept, d.pick_text, true)}${escolha('reference', '.mp3,.wav,.aif,.aiff', 'Choose one reference track — MP3 320 kbps, or .wav / .aiff', true)}<div class="help">Accepted: <b>MP3 at 320 kbps</b> (never lower), or <b>.wav / .aiff</b>. The reference is a released track whose sound you would like the master to follow.</div><div class="note"><b>Your own master</b> (optional)<div class="help">Only if you already have a master of this track and would like us to consider it. You can leave this empty.</div>${escolha('artist_master', '.wav,.aif,.aiff,.flac', 'Choose your master (.wav / .aiff) — optional', false)}</div>${barra}<div class="row">${botao('Upload')}</div></form>`,
    stems: d => `<form class="form" id="f" data-kind="stems">${escolha('file', d.accept, d.pick_text, true)}${barra}<div class="row">${botao('Upload')}</div></form>`,
    artwork: d => `<form class="form" id="f" data-kind="artwork">${escolha('file', d.accept, d.pick_text, true)}${barra}<div class="row">${botao('Upload')}</div></form>`,
    master: d => `<h3>Master${d.masters.length > 1 ? 's' : ''}</h3><div class="list">${d.masters.map(m => `<div class="li"><div class="main"><div class="name">${esc(m.name)}</div><div class="help">Playing: MP3 320 kbps</div></div><button class="ghost sm" type="button" data-play="${esc(m.id)}">Play</button><button class="ghost sm" type="button" data-get="master:${esc(m.id)}:aiff" data-name="${esc(m.name.replace(/\.[^.]+$/, ''))}.aiff">Download .aiff</button><button class="ghost sm" type="button" data-get="master:${esc(m.id)}:wav" data-name="${esc(m.name.replace(/\.[^.]+$/, ''))}.wav">Request .wav</button></div>`).join('')}</div><div class="note"><b>About these files</b><br>· The player streams the master as <b>MP3 at 320 kbps</b>, the highest MP3 quality — fine for checking, not the final file.<br>· <b>Download .aiff</b> gives you the master itself, lossless.<br>· <b>Request .wav</b> makes a lossless WAV copy on request; it takes a moment, then downloads by itself.<br>· <b>Your approval only counts when it is given here, on this page</b> — not by email or message. If something should change, say what below.</div>${resposta.replace('class="form answer"', 'class="form answer" data-kind="master"')}`,
    review: d => (d.art ? '<h3>Artwork</h3><div class="art"><img id="art" alt="Artwork"></div>' : '') + d.texts.map(t => `<h3>Release text ${esc(t.language)}</h3><div class="text">${esc(t.content)}</div>`).join('') + resposta.replace('class="form answer"', 'class="form answer" data-kind="review"'),
    promo: d => (d.done ? '<div class="note"><span class="ok">✓</span> Thank you — we received your bio and photos.</div>' : '') + `<div class="note">2-3 photos of you, 1080×1920 or above in 9:16 proportions (vertical), for use during the non-exclusive promo phase (Spotify, Apple Music, Beatport), and your bio.<br><br><b>On timing:</b> the release goes out first, exclusively, on Bandcamp and SoundCloud, and only 6 weeks later does it become available on the other platforms (Spotify, Apple Music, Beatport, etc.).</div><div class="form"><label for="bio">Bio</label><textarea id="bio" ${d.promo_open ? '' : 'disabled'} placeholder="Paste your bio here">${esc(d.bio)}</textarea>${d.promo_open ? '<div class="row"><button class="ghost sm" type="button" id="bio-save">Save the bio</button><span id="bio-ok" class="help"></span></div>' : ''}<label>Photos — up to ${esc(d.max_photos)}, 1080×1920 or above, 9:16</label><div class="photos">${d.photos.map(p => `<div class="ph"><img data-photo="${esc(p.id)}" alt=""><div class="help">${esc(p.width)}×${esc(p.height)}</div>${d.promo_open ? `<button type="button" class="ghost sm" data-del="${esc(p.id)}">Remove</button>` : ''}</div>`).join('')}${d.promo_open && d.photos.length < d.max_photos ? escolha('photo', '.jpg,.jpeg,.png,.heic,.tif,.tiff', '+ Add a photo', false) : ''}</div><div class="err" id="err"></div>${d.promo_open ? '<div class="row"><button class="go" type="button" id="promo-done">Send bio and photos</button></div>' : ''}</div>`,
    premasters: d => `<p class="lead">Send us the premasters.</p><div class="rel"><b>${esc(d.release.cat)} · ${esc(d.release.title)}</b>${d.release.artist ? ' — ' + esc(d.release.artist) : ''}</div><div class="tabs"><button class="tab on" type="button" data-tab="wav">.WAV — one per track</button><button class="tab" type="button" data-tab="zip">.ZIP — all in one</button></div><form id="f" data-kind="wav">${d.tracks.length ? d.tracks.map(t => `<div class="trk"><span class="help">${esc(t.number)}</span><div class="t"><b>${esc(t.title)}${t.mix_name ? ` (${esc(t.mix_name)})` : ''}</b><small>${t.have ? '✓ already received: ' + esc(t.have) : esc(t.artist)}</small></div><input type="file" accept=".wav,audio/wav" data-track="${esc(t.id)}"></div>`).join('') : '<p class="lead">This release has no tracks yet — use the .zip.</p>'}<div class="row">${botao('Send .wav files')}</div></form><form id="z" data-kind="zip" hidden>${escolha('zip', '.zip,application/zip', `Choose a .zip — all premasters in one file · up to ${d.max_gb} GB`, false)}<div class="row"><button class="go" type="submit">Send .zip</button></div></form>${barra}<p class="fine">Only the ${esc(d.label.name)} team can access these files.</p>`,
    send: d => `<p class="lead">Send us your demo. We listen to everything that comes in.</p><form id="f" data-kind="send" novalidate><label for="artist">Display Name</label><input id="artist" autocomplete="off" required><div class="help">Your artist name — e.g. Artist A</div><label class="chk"><input type="checkbox" id="multi"> More than one person on this track? (several artists, or a duo / group)</label><p class="hint" id="multi-hint" hidden>Write all the artists in <b>Display Name</b>, the way they should appear — e.g. Artist A &amp; Artist B. Then add the first name and email of every person below.</p><label for="first">Your first name</label><input id="first" autocomplete="given-name" required><label for="email">Your email</label><input id="email" type="email" autocomplete="email" required><div id="co" hidden><div id="co-list"></div><button type="button" class="add" id="co-add">+ Add another person</button><p class="warn">Everyone receives an email to confirm the track. The submission only goes ahead once everyone has confirmed within ${esc(d.co_days)} days — if an email is wrong or not confirmed in time, the submission is cancelled automatically. Please double-check every email.</p></div><label for="title">Title (optional)</label><input id="title" placeholder="Track or EP name"><label>Audio files</label><label class="drop" id="drop"><input type="file" id="pick" multiple accept=".mp3,audio/mpeg"><span><b>Choose files</b> or drop them here<small>MP3 at 320 kbps only · up to ${esc(d.max_files)} files · ${esc(d.max_mb)} MB in total</small></span></label><p class="help">Accepted format: <b>MP3 at 320 kbps</b>. WAV, AIFF, FLAC and lower MP3 bitrates are not accepted — if your track is approved, we will ask you for the full-quality files.</p><div class="files" id="files"></div><label for="message">Message (optional)</label><textarea id="message"></textarea><div class="hp" aria-hidden="true"><input id="website" tabindex="-1" autocomplete="off"></div>${botao('Send demo')}${barra}<p class="fine">Your files are only heard by the ${esc(d.label.name)} team.</p></form>`,
  };

  function desenha(d) {
    const dentro = (d.subtitle ? `<div class="sub">${esc(d.subtitle)}</div>` : '') + (VISTAS[d.view] ? VISTAS[d.view](d) : '');
    const cab = `<header><span class="dot"></span><div class="brand">${d.logo ? `<img id="logo" alt="${esc(d.label.name)}">` : esc(d.label.name)}</div></header>`;
    if (d.view === 'send' || d.view === 'premasters') return cab + `<main>${dentro}</main>`;
    if (d.view === 'hub') return cab + `<main><h1>${esc(d.heading)}</h1>${d.subtitle ? `<div class="sub">${esc(d.subtitle)}</div>` : ''}${area(d.area, '')}</main>`;
    if (d.area && d.area.tracks.some(t => t.me)) return cab + `<main><h1>Your tracks</h1>${area(d.area, dentro)}</main>`;
    return cab + `<main><h1>${esc(d.heading)}</h1>${dentro}</main>`;
  }

  // As regras do envio de demos (send.html:send) antes de sair do browser; o computador volta a ve-las todas.
  function confereDemo(f, ficheiros, maxMb) {
    if (f.multi) {
      const l = f.coartists.filter(r => r.name || r.email), me = f.email.toLowerCase();
      if (!l.length) return 'Add the first name and email of each other person, or uncheck the box.';
      if (l.some(r => !r.name || !r.email)) return 'Every person needs a first name and an email.';
      const mau = l.find(r => !EMAIL.test(r.email));
      if (mau) return `This email doesn't look right: ${mau.email}`;
      if (l.some(r => r.email.toLowerCase() === me)) return 'The other emails must be different from yours.';
      if (new Set(l.map(r => r.email.toLowerCase())).size !== l.length) return 'The same email is there twice.';
    }
    if (!f.artist) return 'Please add your artist name.';
    if (!f.first_name) return 'Please add your first name.';
    if (!EMAIL.test(f.email)) return 'Please add a valid email.';
    if (!ficheiros.length) return 'Add at least one audio file.';
    const total = ficheiros.reduce((n, x) => n + x.size, 0);
    if (total > maxMb * 1048576) return `That's ${mb(total)} — the limit is ${mb(maxMb * 1048576)}.`;
    return '';
  }

  globalThis.ForkLabel = { le, liga, canal, desenha, confereDemo, esc, mb, SEM_LIGACAO, EMAIL, PEDACO };
})();
