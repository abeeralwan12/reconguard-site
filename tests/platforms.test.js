'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Readable } = require('stream');
const store = require('../lib/store');
const tryConnect = require('../api/try-connect');
const P = require('../lib/platforms');

const mkReq = (body) => Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '9.9.9.' + Math.floor(Math.random() * 200) }, socket: { remoteAddress: '9.9.9.9' } });
async function call(body, getJson) { const res = { statusCode: 200, setHeader() {}, end(b) { this.body = JSON.parse(b); } }; await tryConnect(mkReq(body), res, { getJson }); return res; }
const seen = [];
const fake = (map) => async (url, opts) => { seen.push({ url: String(url), opts }); for (const k of Object.keys(map)) if (String(url).includes(k)) return typeof map[k] === 'function' ? map[k](url, opts) : map[k]; return { status: 404, json: null }; };
test.beforeEach(() => { store._mem._reset(); seen.length = 0; });

test('salla: bearer, normalises COD + cancelled, stops at totalPages', async () => {
  const r = await call({ platform: 'salla', token: 'x'.repeat(30) }, fake({ 'api.salla.dev/admin/v2/orders': { status: 200, json: { data: [
    { id: 1, reference_id: 1001, total: { amount: 240, currency: 'SAR' }, date: { date: '2026-10-01 10:00:00.000000' }, status: { slug: 'completed' }, payment_method: 'mada' },
    { id: 2, reference_id: 1002, total: { amount: 100, currency: 'SAR' }, date: { date: '2026-10-02 10:00:00.000000' }, status: { slug: 'canceled' }, payment_method: 'cod' }], pagination: { totalPages: 1 } } } }));
  assert.equal(r.statusCode, 200); assert.equal(r.body.count, 2);
  assert.equal(r.body.orders[0].amount, 24000); assert.equal(r.body.orders[0].gateway, 'mada'); assert.equal(r.body.orders[1].method, 'cod'); assert.equal(r.body.orders[1].status, 'cancelled');
  assert.equal(seen[0].opts.headers.Authorization, 'Bearer ' + 'x'.repeat(30)); assert.equal(seen.length, 1);
});
test('zid: needs both tokens, reads order_total_string fallback', async () => {
  assert.equal((await call({ platform: 'zid', token: 'x'.repeat(20) }, fake({}))).statusCode, 400);
  const r = await call({ platform: 'zid', token: 'a'.repeat(20), manager: 'b'.repeat(20) }, fake({ 'api.zid.sa': { status: 200, json: { orders: [{ id: 5, code: 'Z-5', created_at: '2026-10-03 12:00:00', order_total: '', order_total_string: '124.15 SAR', currency_code: 'SAR', order_status: { code: 'new' }, payment: { method: { code: 'cod', name: 'الدفع عند الاستلام' } } }] } } }));
  assert.equal(r.body.orders[0].amount, 12415); assert.equal(r.body.orders[0].method, 'cod');
  assert.equal(seen[0].opts.headers['X-Manager-Token'], 'b'.repeat(20));
});
test('bigcommerce: store hash validated, refunded_amount parsed, 204 ends', async () => {
  assert.equal((await call({ platform: 'bigcommerce', token: 'x'.repeat(20), storeHash: '../evil' }, fake({}))).statusCode, 400);
  const r = await call({ platform: 'bigcommerce', token: 'x'.repeat(20), storeHash: 'abc123' }, fake({ 'stores/abc123/v2/orders': { status: 200, json: [{ id: 9, date_created: 'Tue, 20 Oct 2026 10:00:00 +0000', total_inc_tax: '99.50', currency_code: 'USD', payment_method: 'Cash on Delivery', status: 'Completed', refunded_amount: '10.00', billing_address: { email: 'a@b.co' } }] } }));
  assert.equal(r.body.orders[0].refunded, 1000); assert.equal(r.body.orders[0].method, 'cod'); assert.ok(seen[0].url.startsWith('https://api.bigcommerce.com/stores/abc123/'));
});
test('wix: POST body with cursor paging, site id header, refunded status', async () => {
  const r = await call({ platform: 'wix', token: 'k'.repeat(30), siteId: '11111111-2222-3333-4444-555555555555' }, fake({ 'ecom/v1/orders/search': { status: 200, json: { orders: [{ id: 'o1', number: 10001, createdDate: '2026-10-01T10:00:00Z', currency: 'USD', priceSummary: { total: { amount: '50.00' } }, paymentStatus: 'FULLY_REFUNDED', status: 'APPROVED', buyerInfo: { email: 'a@b.co' } }] } } }));
  assert.equal(r.body.orders[0].refunded, 5000); assert.equal(seen[0].opts.method, 'POST'); assert.equal(seen[0].opts.headers['wix-site-id'], '11111111-2222-3333-4444-555555555555'); assert.ok(JSON.parse(seen[0].opts.body).search.cursorPaging.limit === 100);
});
test('magento: searchCriteria query + bearer + 404 -> NOT_MAGENTO', async () => {
  process.env.RG_TEST_ALLOW_LOCAL = '1';
  const ok = await call({ platform: 'magento', url: 'http://127.0.0.1:9', token: 'm'.repeat(20) }, fake({ '/rest/V1/orders': { status: 200, json: { items: [{ increment_id: '000000012', created_at: '2026-10-05 09:00:00', grand_total: 75.5, order_currency_code: 'SAR', status: 'processing', customer_email: 'a@b.co', total_paid: 75.5, total_refunded: 5, payment: { method: 'cashondelivery' } }] } } }));
  assert.equal(ok.body.orders[0].method, 'cod'); assert.equal(ok.body.orders[0].refunded, 500); assert.ok(seen[0].url.includes('searchCriteria[pageSize]=100'));
  store._mem._reset();
  const nf = await call({ platform: 'magento', url: 'http://127.0.0.1:9', token: 'm'.repeat(20) }, fake({}));
  assert.equal(nf.body.error, 'NOT_MAGENTO'); delete process.env.RG_TEST_ALLOW_LOCAL;
});
test('prestashop: basic key auth, currency lookup, valid flag', async () => {
  process.env.RG_TEST_ALLOW_LOCAL = '1';
  const r = await call({ platform: 'prestashop', url: 'http://127.0.0.1:9', key: 'ABCDEF0123456789ABCDEF0123456789' }, fake({
    '/api/currencies': { status: 200, json: { currencies: [{ id: 1, iso_code: 'KWD' }] } },
    '/api/orders': { status: 200, json: { orders: [{ id: 3, reference: 'XKBKNABJK', date_add: '2026-10-05 09:00:00', total_paid: '12.500', id_currency: '1', payment: 'Cash on delivery', module: 'ps_cashondelivery', valid: '0' }] } } }));
  assert.equal(r.body.orders[0].currency, 'KWD'); assert.equal(r.body.orders[0].amount, 12500); assert.equal(r.body.orders[0].status, 'pending'); assert.equal(r.body.orders[0].method, 'cod');
  assert.equal(seen[0].opts.headers.Authorization, 'Basic ' + Buffer.from('ABCDEF0123456789ABCDEF0123456789:').toString('base64'));
  delete process.env.RG_TEST_ALLOW_LOCAL;
});
test('auth failure maps to STORE_AUTH_FAILED and never echoes the key', async () => {
  const r = await call({ platform: 'salla', token: 'SECRETSECRETSECRET1' }, fake({ 'api.salla.dev': { status: 401, json: {} } }));
  assert.equal(r.body.error, 'STORE_AUTH_FAILED'); assert.ok(!JSON.stringify(r.body).includes('SECRET'));
});
test('self-hosted platforms still block private hosts without the test flag', async () => {
  delete process.env.RG_TEST_ALLOW_LOCAL;
  const r = await call({ platform: 'magento', url: 'https://10.0.0.5', token: 'm'.repeat(20) }, undefined);
  assert.ok(['HOST_NOT_ALLOWED', 'URL_INVALID'].includes(r.body.error), r.body.error);
});

test('salla: date parsed in its own timezone (Riyadh = UTC+3)', async () => {
  const r = await call({ platform: 'salla', token: 'x'.repeat(30) }, fake({ 'api.salla.dev/admin/v2/orders': { status: 200, json: { data: [{ id: 1, reference_id: 1, total: { amount: 10, currency: 'SAR' }, date: { date: '2026-10-01 12:00:00.000000', timezone: 'Asia/Riyadh' }, status: { slug: 'completed' }, payment_method: 'mada' }], pagination: { totalPages: 1 } } } }));
  assert.equal(r.statusCode, 200);
  const d = r.body.orders[0].date; const t = typeof d === 'number' ? d : Date.parse(d);
  assert.equal(t, Date.UTC(2026, 9, 1, 9, 0, 0));
});
test('zid: pasted "Bearer x" is not doubled; paging survives a clamped page size', async () => {
  let n = 0;
  const mk = (id) => ({ id, code: 'Z' + id, created_at: '2026-10-03 12:00:00', order_total: '10', currency_code: 'SAR', order_status: { code: 'new' }, payment: { method: { code: 'mada' } } });
  const r = await call({ platform: 'zid', token: 'Bearer ' + 'a'.repeat(20), manager: 'b'.repeat(20) }, fake({ 'api.zid.sa': () => { n++; return { status: 200, json: { total_order_count: 3, orders: n === 1 ? [mk(1), mk(2)] : n === 2 ? [mk(3)] : [] } }; } }));
  assert.equal(r.statusCode, 200); assert.equal(r.body.count, 3);
  assert.equal(seen[0].opts.headers.Authorization, 'Bearer ' + 'a'.repeat(20));
});
test('wix: status mapping + cursor request carries no sort', async () => {
  let n = 0;
  const mk = (id, status, ps) => ({ id: 'o' + id, number: String(id), createdDate: '2026-10-01T10:00:00Z', status, paymentStatus: ps, currency: 'SAR', priceSummary: { total: { amount: '10' } } });
  const r = await call({ platform: 'wix', token: 'x'.repeat(20), siteId: '00000000-0000-0000-0000-000000000000' }, fake({ 'wixapis.com': () => { n++; return { status: 200, json: n === 1 ? { orders: [mk(1, 'APPROVED', 'PAID'), mk(2, 'APPROVED', 'DECLINED'), mk(3, 'CANCELED', 'NOT_PAID'), mk(4, 'APPROVED', 'FULLY_REFUNDED'), mk(5, 'APPROVED', 'PENDING')], metadata: { cursors: { next: 'CUR' } } } : { orders: [] } }; } }));
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.body.orders.map((o) => o.status), ['paid', 'failed', 'cancelled', 'refunded', 'pending']);
  const second = JSON.parse(seen[1].opts.body); assert.equal(second.search.cursorPaging.cursor, 'CUR'); assert.equal(second.search.sort, undefined);
});
test('prestashop: cancelled state is not reported as pending', async () => {
  const r = await call({ platform: 'prestashop', url: 'https://shop.example.com', key: 'K'.repeat(32) }, fake({
    'currencies': { status: 200, json: { currencies: [{ id: 1, iso_code: 'SAR' }] } },
    'order_states': { status: 200, json: { order_states: [{ id: 6, paid: '0', name: [{ id: 1, value: 'Canceled' }] }, { id: 2, paid: '1', name: 'Payment accepted' }] } },
    '/api/orders': { status: 200, json: { orders: [{ id: 1, reference: 'A', id_currency: 1, total_paid: '10', date_add: '2026-10-01 10:00:00', valid: '0', current_state: 6, payment: 'Visa', module: 'x' }, { id: 2, reference: 'B', id_currency: 1, total_paid: '10', date_add: '2026-10-01 10:00:00', valid: '1', current_state: 2, payment: 'Visa', module: 'x' }] } },
  }));
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.body.orders.map((o) => o.status), ['cancelled', 'paid']);
});
