// Os dados privados do estado (ADMIN_DADOS) e os cinco ecras que os mostram.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const E = require('./ecras.js');
const DADOS = process.env.ADMIN_DADOS; if (!DADOS) throw new Error('ADMIN_DADOS: the private data folder is required');
const data = JSON.parse(fs.readFileSync(path.join(DADOS, 'status.json'), 'utf8')), agora = new Date('2026-12-30T21:00:00Z').getTime();
const texto = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('every task has a known phase and app, and no "after beta" labels remain', () => {
  for (const t of data.tasks) { assert.ok(['beta', 'beta2', 'alpha'].includes(t.phase), t.t + ': phase'); assert.ok(E.COR[t.app], t.t + ': app ' + t.app); }
  for (const f of ['status.json', 'architecture.json']) assert.doesNotMatch(fs.readFileSync(path.join(DADOS, f), 'utf8'), /after[ -]?beta|post-beta/i, f);
});
test('tasks: every task is in exactly one group, in all apps and in each app', () => {
  for (const a of ['All', ...Object.keys(E.COR)]) {
    const n = data.tasks.filter(t => a === 'All' || t.app === a).length;
    assert.equal((E.tasks(data, a).match(/class="sq"/g) || []).length, n, a);
  }
});
test('waiting for you: the number is the number of rows', () => {
  const h = E.overview(data), n = data.owner.length;
  assert.ok(h.includes(`Waiting for you<span>${n}</span>`)); assert.equal((h.match(/<details>/g) || []).length, n);
});
test('build card: passed, failed and running come from the checks; nothing is invented', () => {
  const b = (name, status, passed, total) => ({ name, status, passed, total, checks: [] });
  assert.match(texto(E.build({ build: 'D9', running: true, blocks: [b('One', 'GREEN', 2, 2), b('Two', 'FAIL', 0, 1), b('Three', 'RUNNING', 0, 1)] })), /Build 9 2 of 4 checks passed · failed: Two · now Three/);
  assert.match(texto(E.build({ build: 'D9', running: false, blocks: [b('One', 'GREEN', 1, 2)] })), /1 of 2 checks passed · stopped/);
  assert.match(texto(E.build({ build: 'D9', running: false, blocks: [b('One', 'GREEN', 2, 2)] })), /2 of 2 checks passed\s*$/);
  assert.match(E.build(null), /No build has been checked yet/);
});
test('with no data each screen says so', () => {
  assert.match(E.overview({}), /Nothing is waiting for you/); assert.match(E.builds({}, agora), /Nothing is building/); assert.match(E.tasks({}, 'All'), /No tasks/);
  assert.equal((E.people(null, null, agora).match(/<b>…<\/b>/g) || []).length, 4);
});
test('times and names are readable, and text from the data is escaped', () => {
  const de = m => E.ha(new Date(agora - m * 60000).toISOString(), agora);
  assert.deepEqual([de(0), de(5), de(65), de(3000)], ['now', '5 min', '1 h 05 min', '2 days']);
  const h = E.builds({ builds: { now: [{ app: 'Fork Labels', t: '<b>x</b>', since: new Date(agora).toISOString(), lane: 'Main lane' }], waiting: [] } }, agora);
  assert.ok(h.includes('Labels: &lt;b&gt;x&lt;/b&gt;') && !h.includes('<b>x</b>'));
});
test('people: only the last seven days count', () => {
  const x = d => new Date(agora - d * 864e5).toISOString();
  const h = E.people({ total: 3, views: [{ event: 'view', ts: x(1) }, { event: 'view', ts: x(8) }, { event: 'signup', ts: x(1) }] }, [{ created_at: x(2) }, { created_at: x(30) }], agora);
  assert.deepEqual([...h.matchAll(/<b>([^<]*)<\/b>/g)].map(m => m[1]), ['3', '2', '1', '1']);
});
test('every old page is still reachable from People or More', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) === i);
  assert.deepEqual(tabs.sort(), Object.keys(E.SUB).sort());
  for (const id of tabs) assert.ok(html.includes(`id="${id}"`), id);
});
