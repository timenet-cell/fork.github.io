// O admin num so ecra (31-12, o dono: "é mta info e nao diz coisas concretas que me interessam"): cada app com a build instalada, o que lhe falta e o que ja
// se pode experimentar; o tempo real do seed; o que espera por ele. As paginas antigas ficam em More. As partes puras testam-se em status.test.js.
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
  const TABS = [['overview', 'Now'], ['more', 'More']];
  // as paginas que ja existiam: separador antigo -> [titulo, icone, ecra de onde se abre]
  const SUB = {
    't-traffic': ['Beta requests and visits', 'chart', 'more'], 't-accounts': ['Accounts', 'people', 'more'], 't-netcap': ['Computers and seed', 'network', 'more'],
    't-signer': ['Store and signer', 'store', 'more'], 't-reports': ['Reports', 'flag', 'more'], 't-settings': ['Platform settings', 'gear', 'more'],
    't-services': ['Services', 'server', 'more'], 't-arch': ['Architecture', 'overview', 'more'], 't-manual': ['Manual', 'book', 'more'],
    't-sitetabs': ['Site tabs', 'tasks', 'more'], 't-qa': ['QA', 'builds', 'more'],
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
  const num = b => String(b || '?').replace(/^D/, '');
  const sq = a => `<span class="sq" style="background:${COR[a] || COR.Platform}"></span>`;
  const linha = t => `<div class="r"><div>${esc(t)}</div></div>`;
  const vazio = t => `<div class="c"><div class="r"><div style="color:var(--muted)">${esc(t)}</div></div></div>`;
  const cartao = l => `<div class="c">${l.join('')}</div>`, h3 = (t, x) => `<h3>${esc(t)}<span>${esc(x ?? '')}</span></h3>`;
  const seg = ms => (ms / 1000).toFixed(1) + ' s';
  const fora = t => String(t.s || '').includes('outside this computer');

  // o que falta e o que ja esta, de uma app: so com os nomes, sem percentagens
  function partes(d, app) {
    const t = (d.tasks || []).filter(x => x.app === app && x.phase === 'beta').sort((a, b) => (a.prio ?? 9) - (b.prio ?? 9));
    return [
      ['Being made now', t.filter(x => x.p > 0 && x.p < 90)], ['Finished, comes in the next build', t.filter(x => x.p >= 90 && x.p < 100)],
      ['Not started', t.filter(x => x.p === 0 && !fora(x))], ['Needs a test on real equipment', t.filter(fora)], ['Done', t.filter(x => x.p >= 100)],
    ].filter(x => x[1].length);
  }
  const detalhe = p => `<div class="dt">${p.map(([t, x]) => `<b class="g">${esc(t)}</b>${x.map(y => linha(y.t)).join('')}`).join('') || linha('Nothing listed yet.')}</div>`;
  function linhaApp(d, app, nome) {
    const p = partes(d, app), i = (d.installed || {})[app], c = d.control, k = c ? Number(num(c.build)) || 0 : 0, n = Math.max(k, d.next || 0), falta = p.filter(x => x[0] !== 'Done').reduce((k, x) => k + x[1].length, 0);
    const ja = p.find(x => x[0] === 'Being made now');
    const nova = i && n > Number(i) ? `${n} is ${c && c.running && k === n ? 'being tested' : 'next'}. ` : '';
    return `<details><summary class="r ch">${sq(app)}<div>${esc(nome || app)}<small>${esc(nova + (ja ? 'Now: ' + ja[1][0].t : falta ? falta + ' to finish' : 'Nothing left to finish'))}</small></div>${i ? `<em>${esc(i)}</em>` : ''}</summary>${detalhe(p)}</details>`;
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
  const paginas = de => cartao(Object.entries(SUB).filter(([, x]) => x[2] === de).map(([id, [t, i]]) => `<button type="button" class="r ch" data-sub="${id}">${ic(i)}<div>${t}</div></button>`));
  function people(g, contas, agora) {
    const s7 = x => agora - new Date(x) < 7 * 864e5;
    const k = [['Beta requests', g ? g.total : '…'], ['Accounts', contas ? contas.length : '…'], ['New accounts, 7 days', contas ? contas.filter(a => s7(a.created_at)).length : '…'],
      ['Site views, 7 days', g ? g.views.filter(v => v.event === 'view' && s7(v.ts)).length : '…']];
    return `${h3('People')}<div class="k">${k.map(([t, n]) => `<div><b>${esc(n)}</b><span>${t}</span></div>`).join('')}</div>`;
  }
  const api = { COR, SUB, TABS, partes, overview, people };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ── a pagina ──
  let d = null, falha = '', gente = null, contas = null, onde = 'overview', sub = '';
  const feito = {}, $ = id => document.getElementById(id);
  // redesenhar nao fecha o que esta aberto
  function poe(id, html) {
    if (feito[id] === html) return;
    const e = $(id), ab = [...e.querySelectorAll('details')].map(x => x.open);
    e.innerHTML = feito[id] = html;
    const n = e.querySelectorAll('details'); if (n.length === ab.length) n.forEach((x, i) => { x.open = ab[i]; });
  }
  function desenha() {
    const agora = Date.now(), velho = d && agora - new Date(d.updated) > 2 * 3600e3 ? 'Not updated for more than 2 hours. What is below may be out of date.' : '';
    const aviso = falha || velho ? `<div class="av" role="status">${esc(falha || velho)}</div>` : '';
    poe('e-overview', aviso + (d ? overview(d) : falha ? '' : '<h1>Loading…</h1>') + people(gente, contas, agora));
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
    limpa() { d = null; falha = ''; gente = null; contas = null; sub = ''; $('e-overview').innerHTML = ''; delete feito['e-overview']; $('who').textContent = ''; },
  };
  document.addEventListener('DOMContentLoaded', () => {
    $('tb').innerHTML = TABS.map(([k, t]) => `<a href="#${k}" data-e="${k}">${ic(k)}${t}</a>`).join('');
    $('more-l').innerHTML = paginas('more');
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-sub]'); if (b) vai(morada(b.dataset.sub));
    });
    $('volta').addEventListener('click', () => vai(onde));
    // um atalho de uma pagina para outra (do Signer para as Platform settings) segue o mesmo caminho
    for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => { const t = b.dataset.tab; if (sub !== t) { sub = t; if (t === 't-manual') mostra(); else vai(morada(t)); } });
    addEventListener('hashchange', rota);
    setInterval(() => { if (!document.hidden && d) desenha(); }, 30000);
    rota();   // se ja se entrou antes de a barra existir
  });
})(typeof self !== 'undefined' ? self : this);
