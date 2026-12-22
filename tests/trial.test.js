'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { Readable } = require('stream');
const E = require('../public/assets/engine');
const { isPrivateIp, parseStoreUrl } = require('../lib/ssrf');
const store = require('../lib/store');
const tryConnect = require('../api/try-connect');

const ORD = `order_id,order_date,amount,currency,payment_method,gateway,status
A1,2026-01-01,100.00,SAR,card,stripe,paid
A2,2026-01-01,200.00,SAR,card,stripe,paid
A3,2026-01-02,300.00,SAR,card,tabby,paid
A4,2026-01-02,150.00,SAR,cod,,delivered
A5,2026-01-03,80.00,SAR,card,stripe,paid
A6,2026-01-20,50.00,SAR,card,stripe,paid
A1,2026-01-01,100.00,SAR,card,stripe,paid`;
const SET = `order_id,gateway,gross,fee,net,settled_date
A1,stripe,100.00,2.90,97.10,2026-01-03
A2,stripe,200.00,12.00,188.00,2026-01-03
A3,tabby,300.00,20.00,270.00,2026-01-05
A5,stripe,80.00,2.32,77.68,2026-01-04
A5,stripe,80.00,2.32,77.68,2026-01-04
ZZ,stripe,10.00,0.30,9.70,2026-01-04`;
const COD = `order_id,courier,cod_amount,remitted_amount,courier_fee,delivered_date,remitted_date
A4,SMSA,150.00,100.00,20.00,2026-01-04,2026-01-10`;

function run(over = {}) {
  const o = E.normOrders(E.parseCsv(ORD)).rows;
  const s = E.normSettlements(E.parseCsv(SET), o).rows;
  const c = E.normCod(E.parseCsv(COD), o).rows;
  return E.analyze({ orders: o, settlements: s, cod: c, slaDays: 7, contracts: { default: { pct: 2.9, fixed: 0 }, byGateway: { tabby: { pct: 6.5, fixed: 0 } } }, ...over });
}
const by = (r, t) => r.findings.filter((f) => f.type === t);

test('csv: quotes, semicolons, BOM, Arabic digits', () => {
  const p = E.parseCsv('﻿order_id;amount\n"A,1";١٢٫٥٠\n');
  assert.equal(p.rows[0].order_id, 'A,1'); assert.equal(E.num(p.rows[0].amount), 12.5);
  assert.equal(E.toMinor('1,234.567', 'KWD'), 1234567); assert.equal(E.toMinor('100', 'JPY'), 100); assert.equal(E.toMinor('', 'SAR'), null);
});
test('orders file validation errors are explicit', () => {
  assert.match(E.normOrders(E.parseCsv('foo,bar\n1,2')).error, /missing columns order_id, amount/);
  assert.match(E.normOrders(E.parseCsv('')).error, /empty/);
});
test('fee over contract is found, correct fee is not, exact amounts', () => {
  const f = by(run(), 'FEE_OVER').filter((x) => x.orderId !== 'A3');
  assert.equal(f.length, 1); assert.equal(f[0].orderId, 'A2'); assert.equal(f[0].amountMinor, 1200 - 580); // 12.00 vs 2.9% of 200
});
test('tabby custom rate: 20.00 vs 19.50 flagged (0.50 over)', () => {
  const f = by(run(), 'FEE_OVER').filter((x) => x.orderId === 'A3');
  assert.equal(f.length, 1); assert.equal(f[0].amountMinor, 50);
});
test('missing settlement only after SLA, never for COD', () => {
  const m = by(run(), 'MISSING_SETTLEMENT').map((x) => x.orderId);
  assert.deepEqual(m, []); // A6 is recent relative to asOf? asOf = latest date (01-20) -> A6 age 0
  const m2 = by(run({ asOf: Date.parse('2026-02-10') }), 'MISSING_SETTLEMENT').map((x) => x.orderId);
  assert.deepEqual(m2, ['A6']);
});
test('duplicates: duplicate order id, duplicate settlement, orphan settlement', () => {
  const r = run();
  assert.equal(by(r, 'DUPLICATE_ORDER').length, 1);
  const d = by(r, 'DUPLICATE_SETTLEMENT'); assert.equal(d.length, 1); assert.equal(d[0].amountMinor, 7768);
  assert.equal(by(r, 'ORPHAN_SETTLEMENT')[0].orderId, 'ZZ');
});
test('COD shortfall = collected - courier fee - remitted', () => {
  const f = by(run(), 'COD_SHORTFALL'); assert.equal(f.length, 1); assert.equal(f[0].amountMinor, 15000 - 2000 - 10000);
});
test('COD unremitted after SLA', () => {
  const o = E.normOrders(E.parseCsv(ORD)).rows;
  const c = E.normCod(E.parseCsv('order_id,courier,cod_amount,remitted_amount,courier_fee,delivered_date\nA4,DHL,150,,20,2026-01-02'), o).rows;
  const r = E.analyze({ orders: o, cod: c, slaDays: 7 });
  assert.equal(by(r, 'COD_UNREMITTED')[0].amountMinor, 13000);
});
test('net mismatch and amount mismatch', () => {
  const o = E.normOrders(E.parseCsv('order_id,amount\nB1,100\nB2,100')).rows;
  const s = E.normSettlements(E.parseCsv('order_id,gateway,gross,fee,net\nB1,x,100,3,90\nB2,x,90,0,90'), o).rows;
  const r = E.analyze({ orders: o, settlements: s, contracts: { default: { pct: 0, fixed: 0 } } });
  assert.equal(by(r, 'NET_MISMATCH')[0].amountMinor, 700); assert.equal(by(r, 'AMOUNT_MISMATCH')[0].amountMinor, 1000);
});
test('KWD (3 decimals) and per-currency totals never mix', () => {
  const o = E.normOrders(E.parseCsv('order_id,amount,currency,status,order_date\nK1,10.500,KWD,paid,2026-01-01\nS1,100,SAR,paid,2026-01-01')).rows;
  const s = E.normSettlements(E.parseCsv('order_id,gateway,gross,fee,net\nX,x,1,0,1'), o).rows;
  const r = E.analyze({ orders: o, settlements: s, asOf: Date.parse('2026-03-01'), slaDays: 1 });
  assert.equal(r.totals.MISSING_SETTLEMENT.byCurrency.KWD, 10500); assert.equal(r.totals.MISSING_SETTLEMENT.byCurrency.SAR, 10000);
});
test('store-side scan: stuck pending, paid-then-cancelled, duplicates, COD failure, refunds', () => {
  const now = Date.parse('2026-03-01T12:00:00Z'); const O = [];
  for (let i = 0; i < 30; i++) O.push({ id: 'c' + i, date: now - 86400000 * 3, currency: 'SAR', amount: 10000, method: 'cod', status: i < 8 ? 'cancelled' : 'completed', email: 'u' + i + '@x.com', platform: 'woocommerce' });
  O.push({ id: 'p1', date: now - 86400000 * 12, currency: 'SAR', amount: 5000, method: 'online', status: 'pending', platform: 'woocommerce' });
  O.push({ id: 'pc', date: now - 86400000, currency: 'SAR', amount: 7000, method: 'online', status: 'cancelled', paid: true, platform: 'woocommerce' });
  O.push({ id: 'd1', date: now - 5000000, currency: 'SAR', amount: 3000, method: 'online', status: 'completed', email: 'a@x.com', paid: true, txn: 't', platform: 'shopify' });
  O.push({ id: 'd2', date: now - 5000000 + 60000, currency: 'SAR', amount: 3000, method: 'online', status: 'completed', email: 'A@x.com', paid: true, txn: 't2', platform: 'shopify' });
  O.push({ id: 'nt', date: now - 86400000, currency: 'SAR', amount: 4000, method: 'online', status: 'completed', paid: true, txn: '', platform: 'woocommerce' });
  O.push({ id: 'rf', date: now, currency: 'SAR', amount: 10000, method: 'online', status: 'completed', refunded: 90000, platform: 'shopify' });
  const r = E.analyzeStore(O, { asOf: now });
  const types = r.findings.map((f) => f.type);
  ['STUCK_PENDING', 'PAID_THEN_CANCELLED', 'DUPLICATE_ORDER_SUSPECT', 'COD_FAILURE_RATE', 'NO_TRANSACTION_ID', 'HIGH_REFUND_RATE'].forEach((t) => assert.ok(types.includes(t), t));
  assert.equal(r.findings.filter((f) => f.type === 'DUPLICATE_ORDER_SUSPECT')[0].orderId, 'd2');
});
test('clean data yields no findings', () => {
  const o = E.normOrders(E.parseCsv('order_id,amount,order_date\nO1,100,2026-01-01')).rows;
  const s = E.normSettlements(E.parseCsv('order_id,gateway,gross,fee,net\nO1,stripe,100,2.90,97.10'), o).rows;
  assert.equal(E.analyze({ orders: o, settlements: s, contracts: { default: { pct: 2.9, fixed: 0 } } }).findings.length, 0);
});

// ---------- SSRF + connector
test('ssrf: private ranges and url rules', () => {
  ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1'].forEach((ip) => assert.ok(isPrivateIp(ip), ip));
  ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700::1111'].forEach((ip) => assert.ok(!isPrivateIp(ip), ip));
  assert.throws(() => parseStoreUrl('http://shop.example.com'), /HTTPS_REQUIRED/);
  assert.throws(() => parseStoreUrl('https://127.0.0.1'), /HOST_NOT_ALLOWED/);
  assert.throws(() => parseStoreUrl('https://localhost'), /HOST_NOT_ALLOWED/);
  assert.throws(() => parseStoreUrl('https://intranet'), /HOST_NOT_ALLOWED/);
  assert.throws(() => parseStoreUrl('https://x.internal'), /HOST_NOT_ALLOWED/);
  assert.throws(() => parseStoreUrl('https://user:pw@shop.example.com'), /URL_INVALID/);
  assert.throws(() => parseStoreUrl('https://shop.example.com:8443'), /PORT_NOT_ALLOWED/);
  assert.equal(parseStoreUrl('shop.example.com').hostname, 'shop.example.com');
});

function mkReq(body, ip) { const r = Readable.from([Buffer.from(JSON.stringify(body))]); r.method = 'POST'; r.headers = { 'x-forwarded-for': ip || '7.7.7.' + Math.floor(Math.random() * 250) }; r.body = body; return r; }
async function call(body, deps) { const res = { statusCode: 200, setHeader() {}, end(b) { this.body = JSON.parse(b); } }; await tryConnect(mkReq(body), res, deps); return res; }
const CK = 'ck_' + 'a'.repeat(32), CS = 'cs_' + 'b'.repeat(32);

test('try-connect: validation and ssrf refusals (no network)', async () => {
  store._mem._reset();
  assert.equal((await call({ platform: 'woocommerce', url: '', key: CK, secret: CS })).body.error, 'URL_INVALID');
  assert.equal((await call({ platform: 'woocommerce', url: 'https://x.com', key: 'bad', secret: CS })).body.error, 'KEYS_INVALID');
  assert.equal((await call({ platform: 'opencart', url: 'https://x.com' })).body.error, 'PLATFORM_UNSUPPORTED');
  assert.equal((await call({ platform: 'woocommerce', url: 'http://shop.example.com', key: CK, secret: CS })).body.error, 'HTTPS_REQUIRED');
  assert.equal((await call({ platform: 'woocommerce', url: 'https://169.254.169.254', key: CK, secret: CS })).body.error, 'HOST_NOT_ALLOWED');
  assert.equal((await call({ platform: 'shopify', url: 'https://shop.example.com', token: 'shpat_' + 'a'.repeat(32) })).body.error, 'USE_MYSHOPIFY_DOMAIN');
  assert.equal((await call({ platform: 'shopify', url: 'https://x.myshopify.com', token: 'nope' })).body.error, 'KEYS_INVALID');
});

test('try-connect: WooCommerce + Shopify end to end against local mock stores (auth headers, paging, normalisation)', async () => {
  store._mem._reset(); process.env.RG_TEST_ALLOW_LOCAL = '1';
  const seen = [];
  const srv = http.createServer((req, res) => {
    seen.push({ url: req.url, auth: req.headers.authorization, shop: req.headers['x-shopify-access-token'] });
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/wp-json/wc/v3/orders')) {
      if (req.headers.authorization !== 'Basic ' + Buffer.from(`${CK}:${CS}`).toString('base64')) { res.statusCode = 401; return res.end('{}'); }
      const page = Number(new URL(req.url, 'http://x').searchParams.get('page'));
      const n = page === 1 ? 100 : 20;
      return res.end(JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: page * 1000 + i, number: String(page * 1000 + i), status: i % 10 === 0 ? 'cancelled' : 'completed', date_created_gmt: '2026-02-01T10:00:00', total: '120.50', currency: 'SAR', payment_method: i % 3 === 0 ? 'cod' : 'tabby', payment_method_title: 'x', billing: { email: `<b>u${i}</b>@x.com` }, transaction_id: i % 2 ? 't' + i : '', date_paid_gmt: i % 3 ? '2026-02-01T10:01:00' : null, refunds: i === 1 ? [{ total: '-20.00' }] : [] }))));
    }
    if (req.url.startsWith('/admin/api/')) {
      if (req.headers['x-shopify-access-token'] !== 'shpat_' + 'a'.repeat(32)) { res.statusCode = 401; return res.end('{}'); }
      return res.end(JSON.stringify({ orders: [{ id: 1, name: '#1001', created_at: '2026-02-01T10:00:00Z', total_price: '99.00', currency: 'SAR', financial_status: 'paid', payment_gateway_names: ['Cash on Delivery (COD)'], email: 'a@x.com' }, { id: 2, name: '#1002', created_at: '2026-02-01T11:00:00Z', total_price: '50.00', currency: 'SAR', financial_status: 'refunded', cancelled_at: null, gateway: 'stripe', refunds: [{ transactions: [{ kind: 'refund', status: 'success', amount: '50.00' }] }] }] }));
    }
    res.statusCode = 404; res.end('{}');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const w = await call({ platform: 'woocommerce', url: base, key: CK, secret: CS });
    assert.equal(w.statusCode, 200); assert.equal(w.body.count, 120);
    const o = w.body.orders[0];
    assert.equal(o.amount, 12050); assert.equal(o.method, 'cod'); assert.equal(o.platform, 'woocommerce');
    assert.ok(!JSON.stringify(w.body).includes('<b>'), 'html stripped');
    assert.equal(w.body.orders[1].refunded, 2000);
    assert.equal(seen.filter((s) => s.url.startsWith('/wp-json')).length, 2, 'two pages');
    const bad = await call({ platform: 'woocommerce', url: base, key: 'ck_' + 'z'.repeat(32), secret: CS });
    assert.equal(bad.body.error, 'STORE_AUTH_FAILED');
    const s = await call({ platform: 'shopify', url: base, token: 'shpat_' + 'a'.repeat(32) });
    assert.equal(s.statusCode, 200); assert.equal(s.body.orders[0].method, 'cod'); assert.equal(s.body.orders[1].refunded, 5000); assert.equal(s.body.orders[1].status, 'refunded');
    const nf = await call({ platform: 'shopify', url: base, token: 'shpat_' + 'b'.repeat(32) });
    assert.equal(nf.body.error, 'STORE_AUTH_FAILED');
    // keys never echoed back
    assert.ok(!JSON.stringify([w.body, s.body]).includes(CS));
  } finally { srv.close(); delete process.env.RG_TEST_ALLOW_LOCAL; }
});

test('try-connect: redirect and rate limit', async () => {
  store._mem._reset(); process.env.RG_TEST_ALLOW_LOCAL = '1';
  const srv = http.createServer((req, res) => { res.statusCode = 302; res.setHeader('location', 'http://169.254.169.254/'); res.end(); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.equal((await call({ platform: 'woocommerce', url: base, key: CK, secret: CS })).body.error, 'REDIRECT_BLOCKED');
    let last; for (let i = 0; i < 9; i++) last = await call({ platform: 'woocommerce', url: '', key: CK, secret: CS }, undefined, '5.5.5.5');
    const r = { ...mkReq({ platform: 'x' }, '5.5.5.5') }; // rate limit keyed by ip: use same ip for 9 calls
    store._mem._reset(); let code;
    for (let i = 0; i < 9; i++) { const q = mkReq({ url: '' }, '6.6.6.6'); const res = { statusCode: 200, setHeader() {}, end(b) { this.body = JSON.parse(b); } }; await tryConnect(q, res); code = res.statusCode; }
    assert.equal(code, 429);
  } finally { srv.close(); delete process.env.RG_TEST_ALLOW_LOCAL; }
});

test('shopify: pages newest-first with created_at_max, no undocumented `order` param', async () => {
  const { pullShopify } = require('../lib/storefetch');
  process.env.RG_TEST_ALLOW_LOCAL = '1';
  const urls = []; let n = 0;
  const mk = (id, d) => ({ id, name: '#' + id, created_at: d, total_price: '10.00', currency: 'SAR', financial_status: 'paid', gateway: 'mada' });
  const page1 = Array.from({ length: 250 }, (_, i) => mk(1000 - i, '2026-10-02T10:00:00Z')); page1[249] = mk(751, '2026-10-01T10:00:00Z');
  try {
    const out = await pullShopify({ url: 'https://x.myshopify.com', token: 'shpat_x' }, { getJson: async (u) => { urls.push(String(u)); n++; return { status: 200, json: { orders: n === 1 ? page1 : [mk(751, '2026-10-01T10:00:00Z'), mk(700, '2026-09-30T10:00:00Z')] } }; } });
    assert.equal(out.length, 251);
  } finally { delete process.env.RG_TEST_ALLOW_LOCAL; }
  assert.ok(!urls[0].includes('order=')); assert.ok(urls[1].includes('created_at_max='));
});
test('woo: header-stripping hosts fall back to query-string keys over https', async () => {
  const { pullWoo } = require('../lib/storefetch');
  const urls = [];
  const out = await pullWoo({ url: 'https://shop.example.com', key: 'ck_' + 'a'.repeat(20), secret: 'cs_' + 'b'.repeat(20) }, { getJson: async (u) => { urls.push(String(u)); return String(u).includes('consumer_key=') ? { status: 200, json: [] } : { status: 401, json: {} }; } });
  assert.equal(out.length, 0); assert.equal(urls.length, 2);
});
