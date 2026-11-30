// Testes do separador Accounts (plano e Founder; migracao 107) (node --test admin/*.test.js). Corre o bloco real de index.html.
const fs = require('fs'), assert = require('assert'), test = require('node:test');
const adm = fs.readFileSync(__dirname + '/index.html', 'utf8');
const m = adm.match(/\/\/ ── Accounts \([^\n]*\n([\s\S]*?)\/\/ ── QA \(/); assert(m, 'bloco Accounts nao encontrado');

const CONTAS = () => [
  { id: 'u1', email: 'a@fork.test', plan: 'free', founder: false }, { id: 'u2', email: 'b@fork.test', plan: 'pro', founder: true },
  { id: 'u3', email: 'c@fork.test', plan: 'pro_plus', founder: false }];
async function painel(erro) {
  const els = {}, rpcs = [];
  const el = id => els[id] ||= { textContent: '', innerHTML: '', ev: {}, classList: { contains: () => false }, addEventListener(t, f) { this.ev[t] = f; } };
  const sb = {
    rpc: async (nome, args) => { if (nome === 'admin_list_accounts') return { data: CONTAS() }; rpcs.push([nome, args]); return { error: erro ? { message: erro } : null }; },
    from: () => ({ select: () => ({ order: async () => ({ data: [] }) }) }), auth: { onAuthStateChange() {} } };
  new Function('document', 'sb', m[1])({ getElementById: el }, sb);
  el('tab-accounts').ev.click(); await new Promise(r => setImmediate(r));
  const plano = (i, p) => { const b = { dataset: { i, p }, classList: { contains: () => false }, closest: () => ({ querySelectorAll: () => [] }) };
    return el('ac-rows').ev.click({ target: { closest: () => b } }); };
  const founder = (i, checked) => el('ac-rows').ev.change({ target: { closest: () => ({ dataset: { f: i }, checked }) } });
  const linha = i => el('ac-rows').innerHTML.split('</tr>')[i];
  return { el, rpcs, plano, founder, linha };
}

test('each account has one Free / Pro / Pro+ selector and a separate Founder switch', async () => {
  const p = await painel();
  for (const i of [0, 1, 2]) {
    assert.deepStrictEqual([...p.linha(i).matchAll(/data-p="(\w+)" class="\w*">([^<]+)</g)].map(x => [x[1], x[2]]), [['free', 'Free'], ['pro', 'Pro'], ['pro_plus', 'Pro+']]);
    assert.strictEqual((p.linha(i).match(/class="on"/g) || []).length, 1);
    assert.strictEqual((p.linha(i).match(/role="switch"/g) || []).length, 1);
  }
  assert.match(p.linha(1), /data-p="pro" class="on"/); assert.match(p.linha(1), / checked> Founder/);   // Pro e Founder ao mesmo tempo
  assert.match(p.linha(2), /data-p="pro_plus" class="on"/); assert.doesNotMatch(p.linha(2), / checked/);
});
test('the counts include Pro+ and Founder', async () => {
  assert.strictEqual((await painel()).el('ac-count').textContent, '3 · 1 Pro · 1 Pro+ · 1 Founder');
});
test('changing the plan sends pro_plus and leaves Founder alone', async () => {
  const p = await painel(); await p.plano(1, 'pro_plus');
  assert.deepStrictEqual(p.rpcs, [['admin_set_plan', { p_user: 'u2', p_plan: 'pro_plus' }]]);
  assert.match(p.linha(1), /data-p="pro_plus" class="on"/); assert.match(p.linha(1), / checked> Founder/);
  assert.strictEqual(p.el('ac-count').textContent, '3 · 0 Pro · 2 Pro+ · 1 Founder');
});
test('the Founder switch turns on and off and leaves the plan alone', async () => {
  const p = await painel(); await p.founder(2, true); await p.founder(1, false);
  assert.deepStrictEqual(p.rpcs, [['admin_set_founder', { p_user: 'u3', p_founder: true }], ['admin_set_founder', { p_user: 'u2', p_founder: false }]]);
  assert.match(p.linha(2), /data-p="pro_plus" class="on"/); assert.match(p.linha(2), / checked> Founder/); assert.doesNotMatch(p.linha(1), / checked/);
});
test('an error is shown and nothing changes on screen', async () => {
  const p = await painel('admins only');
  await p.founder(0, true);
  assert.strictEqual(p.el('ac-err').textContent, 'Could not change Founder: admins only'); assert.doesNotMatch(p.linha(0), / checked/);
  await p.plano(0, 'pro_plus');
  assert.strictEqual(p.el('ac-err').textContent, 'Could not change the plan: admins only'); assert.match(p.linha(0), /data-p="free" class="on"/);
});
