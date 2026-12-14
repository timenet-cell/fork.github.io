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
