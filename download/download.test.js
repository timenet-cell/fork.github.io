// Corre o <script> da página de download com um DOM mínimo e uma releases/latest falsa.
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

async function pagina(status, json) {
  const el = tag => ({ tag, className: '', textContent: '', children: [], append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); } });
  const ids = { files: el('div'), msg: el('p'), notes: el('p') };
  const pedidos = [];
  const fetch = async url => { pedidos.push(url); return { status, ok: status === 200, json: async () => json }; };
  new Function('document', 'fetch', script)({ getElementById: i => ids[i], createElement: el }, fetch);
  await new Promise(r => setImmediate(r));
  const botoes = ids.files.children.map(c => ({ tag: c.tag, href: c.href, texto: c.children.map(x => x.textContent).join(' | ') }));
  return { botoes, msg: ids.msg.textContent, notes: ids.notes.textContent, pedidos };
}

test('both platforms: exactly two buttons, updater files are not offered', async () => {
  const p = await pagina(200, release([...updater, asset(WIN, 14069774), asset(MAC, 35562504)]));
  assert.deepEqual(p.pedidos, ['https://api.github.com/repos/timenet-cell/fork-native-releases/releases/latest']);
  assert.deepEqual(p.botoes, [
    { tag: 'a', href: BASE + MAC, texto: 'Download for macOS | Build A597 · 34 MB · Intel and Apple silicon' },
    { tag: 'a', href: BASE + WIN, texto: 'Download for Windows | Build A597 · 13 MB · 64-bit installer' }
  ]);
  assert.equal(p.notes, 'A597 — First line.');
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
