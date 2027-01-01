// Cinco botoes em baixo, sempre os mesmos (01-01, o dono: "mudou os botoes em baixo nao sei pq"; "os processos deviam ter barras de progresso"). O Overview diz
// so o concreto (31-12: "é mta info e nao diz coisas concretas que me interessam"): cada app com a build instalada, o que lhe falta e o que ja
// se pode experimentar; o tempo real do seed; o que espera por ele. As partes puras testam-se em status.test.js.
(function (root) {
  const COR = { 'Fork Studio': '#0A6CFF', 'Fork Music': '#00B85C', 'Fork Labels': '#6D28D9', 'Fork Manager': '#F59300', 'Fork Events': '#E5232B', 'Fork Network': '#6E6E73', Platform: '#A1A1A6' };
  const APPS = Object.keys(COR), CINCO = APPS.slice(0, 5);
  const IC = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    builds: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
    people: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M11 7.4L6 15.8M13 7.4l5 8.4M7.5 18h9"/>',
    store: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3 3 7 3s7-1.3 7-3v-6"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    server: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7h.01M8 17h.01"/>',
    book: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M9 9h6M9 13h6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  };
  const TABS = [['overview', 'Overview'], ['builds', 'Builds'], ['tasks', 'Tasks'], ['people', 'People'], ['more', 'More']];
  // as paginas que ja existiam: separador antigo -> [titulo, icone, ecra de onde se abre]
  const SUB = {
    't-traffic': ['Beta requests and visits', 'chart', 'people'], 't-accounts': ['Accounts', 'people', 'people'], 't-netcap': ['Computers and seed', 'network', 'people'],
    't-signer': ['Store and signer', 'store', 'more'], 't-reports': ['Reports', 'flag', 'more'], 't-settings': ['Platform settings', 'gear', 'more'],
    't-services': ['Services', 'server', 'more'], 't-arch': ['Architecture', 'overview', 'more'], 't-manual': ['Manual', 'book', 'more'],
    't-sitetabs': ['Site tabs', 'tasks', 'more'], 't-qa': ['QA', 'builds', 'more'],
  };
  const ST = { GREEN: ['Pass', 'ok'], FAIL: ['Failed', 'mau'], RUNNING: ['Running', 'az'], WAITING: ['Waiting', ''] };
  const CK = { P: ['Pass', 'ok'], F: ['Failed', 'mau'], R: ['Running', 'az'], N: ['Not run yet', ''] };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
  const ha = (iso, agora) => {
    const m = Math.floor(Math.max(0, agora - new Date(iso)) / 60000);
    return m < 1 ? 'now' : m < 60 ? m + ' min' : m < 1440 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : Math.floor(m / 1440) + ' days';
  };
  const num = b => String(b || '?').replace(/^D/, '');
  const sq = a => `<span class="sq" style="background:${COR[a] || COR.Platform}"></span>`;
  const pt = c => `<span class="pt ${c || ''}"></span>`, hora = d => d.updated ? 'Updated ' + new Date(d.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  const linha = t => `<div class="r"><div>${esc(t)}</div></div>`;
  const fila = (esq, t, s, d, cl, b) => `<div class="r">${esq}<div>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}${b || ''}</div>${d ? `<em class="${cl || ''}">${esc(d)}</em>` : ''}</div>`;
  // barras: uma parte de um todo que se conta, ou passos. Nunca uma percentagem inventada
  const barra = (n, tot, diz, cor) => `<span class="pg" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${n}" aria-label="${esc(diz)}"><i style="width:${tot ? Math.round(100 * n / tot) : 0}%${cor ? ';background:' + cor : ''}"></i></span>`;
  const passos = (n, tot, diz, cor) => `<span class="ps" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${n}" aria-label="${esc(diz)}">${Array.from({ length: tot }, (_, i) => `<i${i < n ? ` style="background:${cor}"` : ''}></i>`).join('')}</span>`;
  const passo = t => t.p >= 100 ? 3 : t.p >= 75 ? 2 : t.p > 0 ? 1 : 0, diz = t => t.paused ? 'Paused, waiting for the quota' : PASSO[passo(t)], PASSO = ['Not started', 'Being written', 'Written, waits for the build', 'In the app'];
  // uma compilacao nao diz em que ponto vai: a barra e o tempo que leva contra o que costuma levar, e para em 95% ate acabar
  function tempo(x, agora) {
    const s = Math.max(0, (agora - new Date(x.since)) / 1000);
    if (!x.usual) return ['No earlier run to compare with', ''];
    const f = x.usual - s, t = f > 90 ? `About ${Math.round(f / 60)} min left` : f > 0 ? 'Almost done' : 'Taking longer than usual';
    return [t, barra(Math.min(95, Math.round(100 * s / x.usual)), 100, t)];
  }
  const vazio = t => `<div class="c"><div class="r"><div style="color:var(--muted)">${esc(t)}</div></div></div>`;
  const cartao = l => `<div class="c">${l.join('')}</div>`, h3 = (t, x) => `<h3>${esc(t)}<span>${esc(x ?? '')}</span></h3>`;
  const seg = ms => (ms / 1000).toFixed(1) + ' s';
  const fora = t => String(t.s || '').includes('outside this computer');

  // o que falta e o que ja esta, de uma app: so com os nomes, sem percentagens
  function partes(d, app) {
    const t = (d.tasks || []).filter(x => x.app === app && x.phase === 'beta').sort((a, b) => (a.prio ?? 9) - (b.prio ?? 9));
    return [
      ['Being made now', t.filter(x => x.p > 0 && x.p < 90 && !x.paused)], ['Paused, waiting for the quota', t.filter(x => x.p > 0 && x.p < 90 && x.paused)], ['Finished, comes in the next build', t.filter(x => x.p >= 90 && x.p < 100)],
      ['Not started', t.filter(x => x.p === 0 && !fora(x))], ['Needs a test on real equipment', t.filter(fora)], ['Done', t.filter(x => x.p >= 100)],
    ].filter(x => x[1].length);
  }
  const detalhe = p => `<div class="dt">${p.map(([t, x]) => `<b class="g">${esc(t)}</b>${t === 'Done' ? linha(x.length + (x.length === 1 ? ' task' : ' tasks')) : x.map(y => linha(y.t)).join('')}`).join('') || linha('Nothing listed yet.')}</div>`;
  function linhaApp(d, app, nome) {
    const p = partes(d, app), i = (d.installed || {})[app], c = d.control, k = c ? Number(num(c.build)) || 0 : 0, n = Math.max(k, d.next || 0), falta = p.filter(x => x[0] !== 'Done').reduce((k, x) => k + x[1].length, 0);
    const ja = p.find(x => x[0] === 'Being made now');
    const tot = p.reduce((k, x) => k + x[1].length, 0);
    const nova = i && n > Number(i) ? `${n} is ${c && c.running && k === n ? 'being tested' : 'next'}. ` : '';
    return `<details><summary class="r ch">${sq(app)}<div>${esc(nome || app)}<small>${esc(nova + (falta && tot ? `${tot - falta} of ${tot} done. ` : '') + (ja ? 'Now: ' + ja[1][0].t : falta ? '' : 'Nothing left to finish'))}</small>${tot ? barra(tot - falta, tot, `${tot - falta} of ${tot} done`, COR[app]) : ''}</div>${i ? `<em>${esc(i)}</em>` : ''}</summary>${detalhe(p)}</details>`;
  }
  function seed(d) {
    const s = d.seed, p = detalhe(partes(d, 'Fork Network'));
    if (!s || !s.times || !s.times.length) return `<details><summary class="r ch"><div>No measurement yet</div></summary>${p}</details>`;
    const r = s.times.filter(x => x < 1000).length, max = Math.max(...s.times), n = s.times.length;
    return `<details><summary class="r ch"><div>${r === n ? `All ${n} connections in ${seg(max)}` : `${r} of ${n} connections in under 1 s`}<small>${r === n ? '' : `The slowest took ${seg(max)}. `}Goal: 0.35 s</small></div></summary>${p}</details>`;
  }
  function overview(d) {
    const own = d.owner || [];
    return `<h1>Fork<small>${esc(d.updated ? 'Updated ' + new Date(d.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '')}</small></h1>` +
      h3('Apps', 'Installed build') + cartao(CINCO.map(a => linhaApp(d, a)).concat(linhaApp(d, 'Platform', 'All apps'))) +
      h3('Seed, last start of Studio') + cartao([seed(d)]) +
      h3('Needs your decision', own.length || '') +
      (own.length ? cartao(own.map(o => `<details><summary class="r ch"><div>${esc(o.t)}</div></summary><div class="dt"><p>${esc(o.d)}</p></div></details>`)) : vazio('Nothing needs you.'));
  }
  const abertas = d => (d.tasks || []).filter(t => t.phase === 'beta' && t.p < 100), curso = t => t.p > 0 && t.p < 90, pronta = t => t.p >= 90 && t.p < 100;
  function build(c) {
    if (!c || !c.blocks || !c.blocks.length) return vazio('No build has been checked yet.');
    const n = c.blocks.reduce((k, b) => k + b.passed, 0), tot = c.blocks.reduce((k, b) => k + b.total, 0);
    const mau = c.blocks.filter(b => b.status === 'FAIL').map(b => b.name), ag = c.blocks.find(b => b.status === 'RUNNING');
    const resto = (mau.length ? ' · failed: ' + mau.join(', ') : '') + (ag ? ' · now ' + ag.name : n === tot || c.running ? '' : ' · stopped');
    return `<div class="c hr"><b>Checks of build ${esc(num(c.build))}</b><p>${n} of ${tot} checks passed${esc(resto)}</p><span class="pg"><i style="width:${tot ? Math.round(100 * n / tot) : 0}%"></i></span></div>`;
  }
  function builds(d, agora) {
    const b = d.builds || {}, now = b.now || [], w = b.waiting || [], c = d.control, ant = (d.control_history || []).slice(0, -1).reverse();
    const nome = x => { const a = x.app.replace('Fork ', ''); return x.app === 'Platform' || x.t.startsWith(a) ? x.t : a + ': ' + x.t; };
    return `<h1>Builds<small>${esc(hora(d))}</small></h1>` +
      h3('Building now', now.length || '') + (now.length ? cartao(now.map(x => { const [t, g] = tempo(x, agora); return fila(pt('az'), nome(x), x.lane + ' · ' + t, ha(x.since, agora), '', g); })) : vazio('Nothing is building.')) +
      h3('Waiting for a turn', w.length || '') + (w.length ? cartao(w.map(x => fila('', nome(x), '', ha(x.since, agora)))) : vazio('Nothing is waiting.')) +
      h3('Last full check') + build(c) + (c && c.blocks ? '<div style="height:12px"></div>' + cartao(c.blocks.map(k => {
        const s = ST[k.status] || [k.status, ''];
        return `<details><summary class="r ch">${pt(s[1])}<div>${esc(k.name)}</div><em class="${s[1]}">${esc(s[0])}</em></summary><div class="dt">${(k.checks || []).map(([t, v]) => fila('', t, '', (CK[v] || [v])[0], (CK[v] || [])[1])).join('')}</div></details>`;
      })) : '') +
      (ant.length ? h3('Earlier runs') + cartao(ant.map(r => fila('', 'Build ' + num(r.build), new Date(r.date).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + r.commit, r.green + ' of ' + r.total_blocks + ' green'))) : '');
  }
  function tasks(d, app) {
    const da = t => app === 'All' || t.app === app, todas = (d.tasks || []).filter(da), ab = abertas(d).filter(da);
    const fora = t => String(t.s || '').includes('outside this computer');
    const grupos = [
      ['In progress', ab.filter(t => curso(t) && !t.paused)], ['Paused, waiting for the quota', ab.filter(t => curso(t) && t.paused)], ['Ready for the next build', ab.filter(pronta)], ['Next in the queue', ab.filter(t => t.p === 0 && !fora(t))],
      ['Needs a test outside this computer', ab.filter(fora)], ['For later', todas.filter(t => t.phase !== 'beta'), true],
    ].filter(x => x[1].length);
    const l = x => x.slice().sort((a, b) => (a.prio ?? 9) - (b.prio ?? 9)).map(t => fila(sq(t.app), t.t, '', '', '', t.phase === 'beta' && passo(t) < 3 ? passos(passo(t), 3, diz(t), COR[t.app]) : ''));
    const n = a => abertas(d).filter(t => a === 'All' || t.app === a).length;
    const filtros = ['All', ...APPS].map(a => `<button type="button" data-f="${esc(a)}" class="${a === app ? 'on' : ''}" aria-pressed="${a === app}">${esc(a.replace('Fork ', ''))} ${n(a)}</button>`).join('');
    return `<h1>Tasks<small>${ab.length} open · ${todas.filter(t => t.phase === 'beta' && t.p >= 100).length} done</small></h1><div class="sg" role="group" aria-label="App">${filtros}</div>` +
      (grupos.length ? grupos.map(([t, x, fecha]) => fecha
        ? `<div class="c" style="margin-top:22px"><details><summary class="r ch"><div>${esc(t)}</div><em>${x.length}</em></summary>${l(x).join('')}</details></div>`
        : h3(t, x.length) + cartao(l(x))).join('') : vazio('No tasks.'));
  }
  const paginas = de => cartao(Object.entries(SUB).filter(([, x]) => x[2] === de).map(([id, [t, i]]) => `<button type="button" class="r ch" data-sub="${id}">${ic(i)}<div>${t}</div></button>`));
  function people(g, contas, agora) {
    const s7 = x => agora - new Date(x) < 7 * 864e5;
    const k = [['Beta requests', g ? g.total : '…'], ['Accounts', contas ? contas.length : '…'],
      ['Site views, 7 days', g ? g.views.filter(v => v.event === 'view' && s7(v.ts)).length : '…'], ['New accounts, 7 days', contas ? contas.filter(a => s7(a.created_at)).length : '…']];
    return `<h1>People</h1><div class="k">${k.map(([t, n]) => `<div><b>${esc(n)}</b><span>${t}</span></div>`).join('')}</div>${h3('Lists')}${paginas('people')}`;
  }
  const api = { COR, SUB, TABS, partes, overview, builds, tasks, people };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ── a pagina ──
  let d = null, falha = '', app = 'All', gente = null, contas = null, onde = 'overview', sub = '';
  const feito = {}, $ = id => document.getElementById(id), titulo = x => x.querySelector('summary > div').firstChild.textContent;
  // redesenhar nao fecha o que esta aberto nem mexe na fila de filtros
  function poe(id, html) {
    if (feito[id] === html) return;
    const e = $(id), ab = [...e.querySelectorAll('details[open]')].map(titulo), sx = e.querySelector('.sg')?.scrollLeft;
    e.innerHTML = feito[id] = html;
    for (const x of e.querySelectorAll('details')) if (ab.includes(titulo(x))) x.open = true;
    if (sx && e.querySelector('.sg')) e.querySelector('.sg').scrollLeft = sx;
  }
  function desenha() {
    const agora = Date.now(), velho = d && agora - new Date(d.updated) > 2 * 3600e3 ? 'Not updated for more than 2 hours. What is below may be out of date.' : '';
    const aviso = falha || velho ? `<div class="av" role="status">${esc(falha || velho)}</div>` : '';
    poe('e-overview', aviso + (d ? overview(d) : falha ? '' : '<h1>Loading…</h1>'));
    poe('e-builds', aviso + (d ? builds(d, agora) : ''));
    poe('e-tasks', aviso + (d ? tasks(d, app) : ''));
    poe('e-people', people(gente, contas, agora));
  }
  function mostra() {
    if (sub) { onde = SUB[sub][2]; $('sub-t').textContent = SUB[sub][0]; $('volta').querySelector('span').textContent = TABS.find(t => t[0] === onde)[1]; }
    for (const [k] of TABS) $('e-' + k).classList.toggle('hidden', !!sub || k !== onde);
    $('sub').classList.toggle('hidden', !sub);
    for (const a of $('tb').querySelectorAll('a')) { const on = a.dataset.e === onde; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  }
  // o endereco diz o ecra (#more, #p-signer, #manual/<pagina>): recarregar e o gesto de voltar do telemovel funcionam. O p- evita que o browser
  // salte para o elemento com o mesmo nome. So depois de entrar: antes disso as paginas nao podem ler nada.
  const morada = t => t === 't-manual' ? 'manual' : 'p' + t.slice(1);
  function rota() {
    if ($('v-dash').classList.contains('hidden')) return;
    const h = location.hash.slice(1), t = 't' + h.slice(1), antes = onde + sub;
    if (h.startsWith('manual')) sub = 't-manual';
    else if (h.startsWith('p-') && SUB[t]) { if (sub !== t) { sub = t; document.querySelector(`.tabs button[data-tab="${t}"]`).click(); } }
    else { sub = ''; onde = TABS.some(t => t[0] === h) ? h : 'overview'; }
    mostra();
    if (antes !== onde + sub) scrollTo(0, 0);
  }
  const vai = h => { if (location.hash === '#' + h) rota(); else location.hash = h; };
  async function leContas() { const r = await sb.rpc('admin_list_accounts'); if (!r.error) { contas = r.data; desenha(); } }
  root.Ecras = {
    entra() { rota(); },
    estado(x, f) { d = x; falha = f; desenha(); if (!contas) leContas(); },
    gente(x) { gente = x; desenha(); },
    // ao sair nao fica nada na pagina
    limpa() { d = null; falha = ''; gente = null; contas = null; app = 'All'; sub = ''; for (const [k] of TABS) if (k !== 'more') { $('e-' + k).innerHTML = ''; delete feito['e-' + k]; } $('who').textContent = ''; },
  };
  document.addEventListener('DOMContentLoaded', () => {
    $('tb').innerHTML = TABS.map(([k, t]) => `<a href="#${k}" data-e="${k}">${ic(k)}${t}</a>`).join('');
    $('more-l').innerHTML = paginas('more');
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-sub],[data-f]'); if (!b) return;
      if (b.dataset.sub) vai(morada(b.dataset.sub)); else { app = b.dataset.f; desenha(); }
    });
    $('volta').addEventListener('click', () => vai(onde));
    // um atalho de uma pagina para outra (do Signer para as Platform settings) segue o mesmo caminho
    for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => { const t = b.dataset.tab; if (sub !== t) { sub = t; if (t === 't-manual') mostra(); else vai(morada(t)); } });
    addEventListener('hashchange', rota);
    setInterval(() => { if (!document.hidden && d) desenha(); }, 30000);
    rota();   // se ja se entrou antes de a barra existir
  });
})(typeof self !== 'undefined' ? self : this);
