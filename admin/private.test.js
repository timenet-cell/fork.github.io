// O repositorio deste site e publico: em admin/ so ha codigo. Um ficheiro de dados aqui (json, svg, md, csv...) ou uma leitura publica reprova (30-12).
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
test('no admin data file is in the public repository', () => {
  const f = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', '.'], { cwd: __dirname, encoding: 'utf8' }).split('\n').filter(x => x && fs.existsSync(path.join(__dirname, x)));
  assert.deepEqual(f.filter(x => x !== 'index.html' && !x.endsWith('.js')), []);
});
test('the page never reads its lists from a public address', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'), /fetch\(\s*['"`][^'"`]*\.(json|svg|md|csv)|arch-[^'"]*'?\s*\+?[^;\n]{0,30}\.svg/);
});
