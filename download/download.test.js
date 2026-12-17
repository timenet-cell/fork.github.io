// Corre o <script> da página de download com um DOM mínimo, um beta_download falso e uma releases/latest falsa.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

const BASE = 'https://github.com/timenet-cell/fork-native-releases/releases/download/A597/';
const MAC = 'Fork.Studio.macOS.universal.zip';
const WIN = 'Fork.Studio.Setup.Windows.x86_64.exe';
const asset = (name, size) => ({ name, size, browser_download_url: BASE + name });
const release = assets => ({ tag_name: 'A597', body: 'A597 — First line.\r\nSecond line.', assets });
const updater = ['Fork-Studio-macOS-universal.tar.gz', 'Fork-Studio-macOS-universal.tar.gz.sig', 'Fork.Studio.Windows.x86_64.zip', 'latest.json'].map(n => asset(n, 10));

const TOKEN = 'ab'.repeat(32);
const GH = 'https://api.github.com/repos/timenet-cell/fork-native-releases/releases/latest';
const FN = 'https://bxxscrkhcqdxgdhiuuoa.supabase.co/functions/v1/beta_download';

async function pagina(status, json, { query = '?t=' + TOKEN, link = { status: 200, body: { ok: true } } } = {}) {
  const el = tag => {
    const classes = new Set(tag === 'gate' ? ['hidden'] : []);
    return { tag, className: '', textContent: '', value: '', children: [], classes,
      classList: { add: c => classes.add(c), remove: c => classes.delete(c) }, focus() {},
      append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); } };
  };
  const ids = Object.fromEntries(['files', 'msg', 'notes', 'gate', 'f-beta', 'v-done', 'b-msg', 'b-email', 'b-site', 'b-go'].map(i => [i, el(i)]));
  const pedidos = [], corpos = [], opcoes = [];
  const fetch = async (url, o) => {
    pedidos.push(url);
    if (url === FN) { opcoes.push(o); corpos.push(JSON.parse(o.body)); return { status: link.status, ok: link.status === 200, json: async () => link.body }; }
    return { status, ok: status === 200, json: async () => json };
  };
  new Function('document', 'fetch', 'location', script)({ getElementById: i => ids[i], createElement: el, querySelectorAll: () => [] }, fetch, { search: query });
  for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r));
  const botoes = ids.files.children.map(c => ({ tag: c.tag, href: c.href, texto: c.children.map(x => x.textContent).join(' | ') }));
  const clicar = async i => { ids.files.children[i].onclick(); for (let k = 0; k < 3; k++) await new Promise(r => setImmediate(r)); };
  return { clicar, opcoes, botoes, msg: ids.msg.textContent, notes: ids.notes.textContent, pedidos, corpos, formulario: !ids.gate.classes.has('hidden') };
}

test('both platforms: exactly two buttons, updater files are not offered', async () => {
  const p = await pagina(200, release([...updater, asset(WIN, 14069774), asset(MAC, 35562504)]));
  assert.deepEqual(p.pedidos, [FN, GH]);
  assert.deepEqual(p.corpos, [{ t: TOKEN }]);
  assert.equal(p.formulario, false);
  assert.deepEqual(p.botoes, [
    { tag: 'a', href: BASE + MAC, texto: 'Download for macOS | Build A597 · 34 MB · Intel and Apple silicon' },
    { tag: 'a', href: BASE + WIN, texto: 'Download for Windows | Build A597 · 13 MB · 64-bit installer' }
  ]);
  assert.equal(p.notes, '', 'the download page never shows the build notes (owner, 14-12)');
  assert.equal(p.msg, '');
});

test('one asset missing: says so, with no link', async () => {
  const p = await pagina(200, release([...updater, asset(MAC, 35562504)]));
  assert.equal(p.botoes.length, 2);
  assert.equal(p.botoes[0].href, BASE + MAC);
  assert.deepEqual(p.botoes[1], { tag: 'div', href: undefined, texto: 'Windows | Not published yet for Windows.' });
});

test('no release: message only, no buttons', async () => {
  const p = await pagina(404, {});
  assert.deepEqual(p.botoes, []);
  assert.match(p.msg, /isn’t published yet/);
});

test('no token or a malformed one: the email form, no buttons, nothing asked', async () => {
  for (const query of ['', '?t=abc', '?t=' + TOKEN.toUpperCase()]) {
    const p = await pagina(200, release([asset(MAC, 1)]), { query });
    assert.deepEqual([p.botoes, p.pedidos, p.formulario, p.msg], [[], [], true, ''], query);
  }
});

test('unknown token: the email form and no buttons', async () => {
  const p = await pagina(200, release([asset(MAC, 1)]), { link: { status: 200, body: { ok: false } } });
  assert.deepEqual([p.botoes, p.pedidos, p.formulario], [[], [FN], true]);
});

test('link check unavailable: says so, no buttons and no form', async () => {
  const p = await pagina(200, release([asset(MAC, 1)]), { link: { status: 503, body: { ok: false } } });
  assert.deepEqual([p.botoes, p.formulario], [[], false]);
  assert.match(p.msg, /check your link/);
});

test('clicking a file records the download (platform and build only) without blocking it', async () => {
  const p = await pagina(200, release([...updater, asset(WIN, 14069774), asset(MAC, 35562504)]));
  assert.equal(p.corpos.length, 1);                      // so a abertura da pagina
  await p.clicar(0);
  await p.clicar(1);
  assert.deepEqual(p.corpos.slice(1), [
    { t: TOKEN, event: 'download', platform: 'macos', build: 'A597' },
    { t: TOKEN, event: 'download', platform: 'windows', build: 'A597' }]);
  assert(p.opcoes.slice(1).every(o => o.keepalive === true));
});
