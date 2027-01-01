// Os dados privados do estado (ADMIN_DADOS) e o ecra que os mostra.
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
test('every task of an app is in exactly one part of its row', () => {
  for (const a of Object.keys(E.COR)) assert.equal(E.partes(data, a).reduce((k, x) => k + x[1].length, 0), data.tasks.filter(t => t.app === a && t.phase === 'beta').length, a);
});
test('Overview: the five apps with the installed build, then what needs him', () => {
  const h = E.overview(data), x = texto(h);
  for (const a of Object.keys(data.installed)) assert.match(x, new RegExp(a + '.*?' + data.installed[a]));
  for (const o of data.owner) assert.ok(h.includes(o.t.replace(/&/g, '&amp;')), o.t);
  assert.ok(x.length < 9000, 'too much text: ' + x.length);
});
test('a newer build is announced only when there is one', () => {
  const d = (i, running) => texto(E.overview({ installed: { 'Fork Music': i }, control: { build: 'D9', running } }));
  assert.match(d('8', true), /9 is being tested/); assert.match(d('8', false), /9 is next/); assert.doesNotMatch(d('9', true), /being tested|is next/);
});
test('the next build is the one being prepared, not the last one tested', () => {
  assert.match(texto(E.overview({ installed: { 'Fork Music': '8' }, next: 10, control: { build: 'D9' } })), /10 is next/);
});
test('seed: the figures come from the measurement', () => {
  assert.match(texto(E.overview({ seed: { times: [3, 700, 5200] } })), /2 of 3 connections in under 1 s The slowest took 5.2 s/);
  assert.match(texto(E.overview({ seed: { times: [3, 700] } })), /All 2 connections in 0.7 s/);
});
test('with no data the screen says so, and text from the data is escaped', () => {
  assert.match(E.overview({}), /Nothing needs you/); assert.match(E.overview({}), /No measurement yet/);
  assert.equal((E.people(null, null, agora).match(/<b>…<\/b>/g) || []).length, 4);
  assert.ok(!E.overview({ owner: [{ t: '<i>x</i>', d: '' }] }).includes('<i>x'));
});
test('people: only the last seven days count', () => {
  const x = d => new Date(agora - d * 864e5).toISOString();
  const h = E.people({ total: 3, views: [{ event: 'view', ts: x(1) }, { event: 'view', ts: x(8) }, { event: 'signup', ts: x(1) }] }, [{ created_at: x(2) }, { created_at: x(30) }], agora);
  assert.deepEqual([...h.matchAll(/<b>([^<]*)<\/b>/g)].map(m => m[1]), ['3', '2', '1', '1']);
});
test('every old page is still reachable from More', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) === i);
  assert.deepEqual(tabs.sort(), Object.keys(E.SUB).sort());
  for (const id of tabs) assert.ok(html.includes(`id="${id}"`), id);
});
test('the five bottom buttons stay where they are', () => {
  assert.deepEqual(E.TABS.map(t => t[1]), ['Overview', 'Builds', 'Tasks', 'People', 'More']);
});
test('a running build has a bar only when there is an earlier run to compare with', () => {
  const d = u => E.builds({ builds: { now: [{ app: 'Fork Labels', t: 'x', lane: 'Lane 1', since: new Date(agora - 300e3).toISOString(), ...u }] } }, agora);
  assert.match(d({ usual: 600 }), /width:50%/); assert.match(d({ usual: 600 }), /About 5 min left/);
  assert.match(d({ usual: 100 }), /width:95%/); assert.match(d({ usual: 100 }), /longer than usual/);
  assert.doesNotMatch(d({}), /class="pg"/); assert.match(d({}), /No earlier run/);
});
test('tasks: three steps, none invented', () => {
  const h = p => E.tasks({ tasks: [{ app: 'Fork Labels', t: 'x', p, phase: 'beta', s: '' }] }, 'All');
  assert.match(h(50), /aria-valuenow="1"/); assert.match(h(90), /aria-valuenow="2"/); assert.match(h(0), /aria-valuenow="0"/); assert.doesNotMatch(h(100), /class="ps"/);
});
test('tasks are short topics, and a paused one never reads as being made', () => {
  for (const t of data.tasks) if (t.p < 100) assert.ok(t.t.length <= 40, t.t);
  const d = { installed: {}, tasks: [{ app: 'Fork Labels', t: 'x', p: 50, phase: 'beta', s: '', paused: true }] };
  assert.match(E.tasks(d, 'All'), /Paused, waiting for the quota/); assert.doesNotMatch(texto(E.overview(d)), /Now: x/);
});
