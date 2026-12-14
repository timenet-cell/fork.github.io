// O formulario "Request the beta" da home e da pagina de download: o mesmo bloco BETA-BEGIN..END nas duas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const le = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const home = le('index.html'), dl = le('download/index.html');
const bloco = h => h.match(/\/\/ BETA-BEGIN[^\n]*\n([\s\S]*?)\/\/ BETA-END/)[1];
const FN = 'https://bxxscrkhcqdxgdhiuuoa.supabase.co/functions/v1/beta_request';

async function envia(html, { email = 'a@x.pt', isca = '', resposta = { status: 200, body: { ok: true } }, offline = false, plats = ['macos'] } = {}) {
  const el = () => { const c = new Set(); return { value: '', textContent: '', disabled: false, c, classList: { add: x => c.add(x), remove: x => c.delete(x) }, focus() {} }; };
  const ids = Object.fromEntries(['f-beta', 'v-done', 'b-msg', 'b-email', 'b-site', 'b-go'].map(i => [i, el()]));
  ids['v-done'].c.add('hidden'); ids['b-email'].value = email; ids['b-site'].value = isca;
  const pedidos = [], visitas = [];
  const fetch = async (url, o) => {
    if (offline) throw new TypeError('Failed to fetch');
    pedidos.push([url, JSON.parse(o.body)]);
    return { status: resposta.status, ok: resposta.status === 200, json: async () => resposta.body };
  };
  const document = { querySelectorAll: s => s.includes(':checked') ? plats.map(value => ({ value })) : [] };
  const pede = async (nome, corpo) => {
    const r = await fetch(FN.replace('beta_request', nome), { body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  new Function('$', 'document', 'fetch', 'pede', 'visita', 'SUPABASE_URL', bloco(html))(i => ids[i], document, fetch, pede,
    e => visitas.push(e), 'https://bxxscrkhcqdxgdhiuuoa.supabase.co');
  await ids['f-beta'].onsubmit({ preventDefault() {} });
  return { pedidos, visitas, msg: ids['b-msg'].textContent, feito: !ids['v-done'].c.has('hidden'), preso: ids['b-go'].disabled };
}

for (const [nome, html, visitas] of [['home', home, ['join']], ['download', dl, []]]) {
  test(nome + ': sends email, platform and an empty honeypot, then says check your inbox', async () => {
    const r = await envia(html, { email: ' a@x.pt ' });
    assert.deepEqual(r.pedidos, [[FN, { email: 'a@x.pt', platforms: ['macos'], website: '' }]]);
    assert.deepEqual([r.feito, r.msg, r.preso, r.visitas], [true, '', false, visitas]);
  });
  test(nome + ': honeypot pretends ok and sends nothing; bad email is refused', async () => {
    const bot = await envia(html, { isca: 'x' });
    assert.deepEqual([bot.pedidos, bot.feito], [[], true]);
    const mau = await envia(html, { email: 'nope' });
    assert.deepEqual([mau.pedidos, mau.feito], [[], false]);
    assert.match(mau.msg, /valid email/);
  });
  test(nome + ': server error and offline never say it was sent', async () => {
    const erro = await envia(html, { resposta: { status: 500, body: { ok: false } } });
    assert.deepEqual([erro.feito, erro.preso, erro.msg], [false, false, 'Something went wrong. Try again.']);
    assert.match((await envia(html, { offline: true })).msg, /offline/);
  });
}

test('both pages require the email: same button and success text, no direct insert, no direct download link', () => {
  for (const h of [home, dl]) {
    assert.ok(h.includes('>Request the beta</button>'));
    assert.ok(h.includes('Check your inbox: we’ve sent you the download link.'));
    assert.ok(!h.includes("from('beta_requests')"));
  }
  assert.ok(!home.includes('href="download/"'));
  assert.ok(!home.includes('Download the beta'));
});
