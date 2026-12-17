// Pedidos da beta no admin: envio e aberturas por pedido (node --test admin/*.test.js).
const fs = require('fs'), assert = require('assert'), test = require('node:test');
const adm = fs.readFileSync(__dirname + '/index.html', 'utf8');
const BR = new Function(adm.match(/\/\/ BR-PURE-BEGIN[^\n]*\n([\s\S]*?)\/\/ BR-PURE-END/)[1] + '; return BR;')();
const d = t => 'at ' + t;

test('email sent, failed (with the error) or unknown', () => {
  assert.equal(BR.enviado({ email_sent_at: 'x' }, d), 'at x');
  assert.equal(BR.enviado({ email_sent_at: 'x', email_error: 'smtp down' }, d), 'Failed: smtp down');
  assert.equal(BR.enviado({}, d), '—');
});
test('opened: first time and count', () => {
  assert.equal(BR.aberto({ first_opened_at: 'y', open_count: 3 }, d), 'at y · 3×');
  assert.equal(BR.aberto({ open_count: 0 }, d), 'Not yet');
});
test('the query and the table have the new columns', () => {
  assert(adm.includes("select('email, platforms, created_at, email_sent_at, email_error, first_opened_at, open_count')"));
  assert(adm.includes('<th>Requested</th><th>Email sent</th><th>Opened</th>'));
});

test('downloaded: date, platforms and count; not yet; unknown without migration 121', () => {
  assert.equal(BR.descarregou({ downloaded_at: 'x', download_platforms: ['macos', 'windows'], download_count: 3 }, d), 'at x · Mac, Win · 3×');
  assert.equal(BR.descarregou({ download_count: 0 }, d), 'Not yet');
  assert.equal(BR.descarregou({}, d, true), '—');
});
test('account, last sign-in and requested for people who never asked on the site', () => {
  assert.equal(BR.pedido({}, d), '—');
  assert.equal(BR.pedido({ requested_at: 'r' }, d), 'at r');
  assert.equal(BR.conta({ account_created_at: 'c' }, d), 'at c');
  assert.equal(BR.conta({}, d), 'No');
  assert.equal(BR.entrou({}, d), '—');
  assert.equal(BR.entrou({ last_sign_in_at: 'l' }, d), 'at l');
});
test('totals count requests, downloads and accounts once per person', () => {
  const people = [{ requested_at: 'a', downloaded_at: 'b', account_created_at: 'c' }, { requested_at: 'a' }, { account_created_at: 'c' }];
  assert.deepEqual(BR.totais(people), { requests: 2, downloaded: 1, accounts: 2 });
});
test('the table and the CSV read the per-person list', () => {
  assert(adm.includes("sb.rpc('admin_signups')"));
  assert(adm.includes('<th>Downloaded</th><th>Account</th><th>Last sign-in</th>'));
  assert(adm.includes("'downloaded_at', 'last_downloaded_at', 'download_count'"));
});
