// Testes da fase e da build minima em Platform settings (migracao 109) (node --test admin/*.test.js). Corre o codigo real de index.html.
const fs = require('fs'), assert = require('assert'), test = require('node:test');
const adm = fs.readFileSync(__dirname + '/index.html', 'utf8');
const corta = (a, b) => { const i = adm.indexOf(a), j = adm.indexOf(b, i); assert(i > 0 && j > i, a); return adm.slice(i, j); };
const codigo = corta('const PS_UNIT = {', '// ── reserva da cadeia') + corta('async function definicoes()', "$('refresh').onclick");
const linha = (key, unit, value) => ({ key, unit, value, label: key, description: 'd', min_value: null, max_value: null, applies_to_new_only: false });
const BASE = () => [linha('app.min_build', 'build', null), linha('app.phase', 'phase', 'beta'), linha('app.studio.swarm.enabled', 'bool', true),
  { ...linha('network.seed_min_gb', 'gb', 10), min_value: 1, max_value: 100 }];

// Os elementos nascem do HTML desenhado (so os ids que la estao); erro = o que a base responde ao gravar
async function painel(dados = BASE(), erro = null) {
  const els = {}, gravados = [];
  const novo = () => ({ value: '', checked: false, textContent: '', classList: { toggle(c, v) { this.bad = v; } }, ev: {}, addEventListener(t, f) { this.ev[t] = f; } });
  const ps = { set innerHTML(h) { this.h = h; for (const x of h.matchAll(/ id="([^"]+)"/g)) els[x[1]] = novo(); } };
  const $ = id => id === 'ps' ? ps : els[id];
  const sb = { from: () => ({
    select: () => ({ order: async () => ({ data: dados }) }),
    update: c => ({ eq: (_, key) => ({ select: async () => { gravados.push([key, c.value]); return erro ? { error: { message: erro } } : { data: [{ value: c.value }] }; } }) }) }) };
  const definicoes = new Function('$', 'sb', 'esc', 'reserva', 'betaSwitch', codigo + '; return definicoes;')($, sb, t => String(t), () => {}, () => {});
  await definicoes();
  const escreve = (id, v) => { els[id].value = v; els[id].ev.input(); };
  return { h: ps.h, els, gravados, escreve };
}
const FASE = 'ps-app_phase', BUILD = 'ps-app_min_build';

test('the phase is a Beta / Alpha selector with the beta switch note next to it', async () => {
  const { h } = await painel(), l = h.slice(h.indexOf('app.phase'), h.indexOf('app.min_build'));
  assert.match(l, /<option value="beta" selected>Beta<\/option><option value="alpha">Alpha<\/option><\/select>/);
  assert(l.includes('Alpha also needs the beta switch closed: otherwise Account settings still says Free during the beta.'));
  assert.match(l, /-cur">Beta</);
  assert.strictEqual(h.split('Alpha also needs').length, 2);       // so na linha da fase
  assert.match((await painel([linha('app.phase', 'phase', 'alpha')])).h, /<option value="alpha" selected>/);
});
test('only app.phase and app.min_build show from the app settings; other groups stay', async () => {
  const { h, els } = await painel();
  assert(!h.includes('swarm')); assert(els['ps-network_seed_min_gb']); assert.match(h, /<h2>Network<\/h2>/);
  assert(h.indexOf('<h2>App</h2>') < h.indexOf('new listings only'));   // a nota das listagens nao fala da App
  assert(!(await painel([BASE()[3]])).h.includes('<h2>App</h2>'));
});
test('saving the phase sends "alpha" and shows Alpha', async () => {
  const p = await painel(); p.escreve(FASE, 'alpha');
  assert.strictEqual(p.els[FASE + '-save'].disabled, false); assert.match(p.els[FASE + '-fb'].textContent, /Will change Beta → Alpha/);
  await p.els[FASE + '-save'].onclick();
  assert.deepStrictEqual(p.gravados, [['app.phase', 'alpha']]); assert.strictEqual(p.els[FASE + '-cur'].textContent, 'Alpha');
});
test('the minimum build saves a number, and empty saves null (Not set)', async () => {
  const p = await painel(); assert.match(p.h, /min_build-cur">Not set</);
  p.escreve(BUILD, ' 590 '); await p.els[BUILD + '-save'].onclick();
  assert.strictEqual(p.els[BUILD + '-cur'].textContent, '590');
  p.escreve(BUILD, ''); assert.match(p.els[BUILD + '-fb'].textContent, /Will change 590 → Not set/);
  await p.els[BUILD + '-save'].onclick();
  assert.deepStrictEqual(p.gravados, [['app.min_build', 590], ['app.min_build', null]]);
  assert.strictEqual(p.els[BUILD + '-cur'].textContent, 'Not set');
});
test('a bad build number is refused and never sent', async () => {
  const p = await painel();
  for (const v of ['0', '-1', '1.5', '007', '10000000', 'A590', '1e3']) {
    p.escreve(BUILD, v); assert.strictEqual(p.els[BUILD + '-save'].disabled, true, v); await p.els[BUILD + '-save'].onclick();
    assert.match(p.els[BUILD + '-fb'].textContent, /whole number from 1 to 9999999/, v);
  }
  assert.deepStrictEqual(p.gravados, []);
  p.escreve(BUILD, '9999999'); assert.strictEqual(p.els[BUILD + '-save'].disabled, false);
});
test('a refusal from the database is shown and the current value stays', async () => {
  const p = await painel([linha('app.min_build', 'build', 590)], 'refused'); p.escreve(BUILD, ''); await p.els[BUILD + '-save'].onclick();
  assert.strictEqual(p.els[BUILD + '-fb'].textContent, 'Could not save: refused'); assert.strictEqual(p.els[BUILD + '-save'].disabled, false);
  assert.match(p.h, /min_build-cur">590</); assert.strictEqual(p.els[BUILD + '-cur'].textContent, '');   // nao reescreveu o Current
});
