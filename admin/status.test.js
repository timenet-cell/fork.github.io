const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('./phase.js');
const DADOS = process.env.ADMIN_DADOS; if (!DADOS) throw new Error('ADMIN_DADOS: the private data folder is required');
const data = JSON.parse(fs.readFileSync(path.join(DADOS, 'status.json'), 'utf8'));

test('every task has a known phase, and no "after beta" labels remain', () => {
  for (const t of data.tasks) assert.ok(P.PHASES.includes(t.phase), `${t.t}: phase`);
  for (const f of ['status.json', 'architecture.json']) {
    assert.doesNotMatch(fs.readFileSync(path.join(DADOS, f), 'utf8'), /after[ -]?beta|post-beta/i, f);
  }
});

test('phase split: the phases are disjoint and cover every task', () => {
  const s = P.split(data.tasks);
  assert.equal(P.PHASES.reduce((n, k) => n + s[k].length, 0), data.tasks.length);
  for (const k of P.PHASES) assert.ok(s[k].every(t => t.phase === k), k);
  assert.ok(s.alpha.length > 0);
});

test('beta percentage ignores alpha tasks completely', () => {
  const mk = (phase, p) => ({ t: 'x', p, phase });
  const tasks = [mk('beta', 100), mk('beta', 100), mk('beta', 40), mk('beta', 0), mk('alpha', 100), mk('alpha', 100), mk('alpha', 100)];
  const s = P.split(tasks);
  assert.deepEqual(P.progress(s.beta), { done: 2, total: 4, pct: 50 });
  assert.deepEqual(P.progress(s.alpha), { done: 3, total: 3, pct: 100 });
  assert.deepEqual(P.progress([]), { done: 0, total: 0, pct: 0 });
});

test('done tasks removed from the list still count as done', () => {
  const tasks = [{ t: 'a', p: 100, phase: 'beta' }, { t: 'b', p: 0, phase: 'beta' }];
  const arch = { beta: { 'Fork Studio': 2, Platform: 1 } };
  assert.equal(P.archived(arch, 'beta', 'All'), 3);
  assert.equal(P.archived(arch, 'beta', 'Platform'), 1);
  assert.equal(P.archived(arch, 'alpha', 'All'), 0);
  assert.deepEqual(P.progress(tasks, 3), { done: 4, total: 5, pct: 80 });
  for (const ph of Object.keys(data.archived_done || {})) assert.ok(P.PHASES.includes(ph), ph);
});
