'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

process.env.GETLY_WEBHOOK_SECRET = 'whsec_test_secret';
process.env.ADMIN_KEY = 'a'.repeat(32);
process.env.COMMISSION_PERCENT = '15';
process.env.HOLD_DAYS = '14';
process.env.MIN_PAYOUT_USD = '10';
process.env.GETLY_API_KEY = 'getly_sk_live_test';
process.env.GETLY_PRODUCT_ID = 'prod_1';
delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN;

const store = require('../lib/store');
const { verifySignature, hmac } = require('../lib/getly');
const C = require('../lib/commission');
const webhook = require('../api/getly-webhook');
const register = require('../api/affiliate-register');
const stats = require('../api/affiliate-stats');
const admin = require('../api/admin');
const checkout = require('../api/checkout');
const track = require('../api/track');

// ---- fake req/res helpers
function mkReq({ method = 'POST', body, headers = {}, raw }) {
  const text = raw !== undefined ? raw : body === undefined ? '' : JSON.stringify(body);
  const { Readable } = require('stream');
  const r = Readable.from([Buffer.from(text)]);
  r.method = method; r.headers = { 'x-forwarded-for': headers.ip || '1.1.1.' + Math.floor(Math.random() * 250), ...headers };
  r.rawBody = text; r.body = raw !== undefined ? raw : body;
  return r;
}
function mkRes() {
  return { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b ? JSON.parse(b) : null; this.done = true; } };
}
async function call(fn, opts, deps) { const res = mkRes(); await fn(mkReq(opts), res, deps); return res; }

function signedEvent(evt, { secret = process.env.GETLY_WEBHOOK_SECRET, t = Math.floor(Date.now() / 1000), legacy = false } = {}) {
  const raw = JSON.stringify(evt);
  const headers = legacy ? { 'x-getly-signature': 'sha256=' + hmac(secret, raw) } : { 'x-getly-signature-v2': `t=${t},v1=${hmac(secret, `${t}.${raw}`)}` };
  return { raw, headers };
}
const hook = (evt, o) => { const s = signedEvent(evt, o); return call(webhook, { raw: s.raw, headers: s.headers }); };

async function newAffiliate(name = 'Sara', email = `${Math.random().toString(36).slice(2)}@x.com`) {
  const r = await call(register, { body: { name, email, wallet: '0x' + 'a'.repeat(40), agree: true } });
  assert.equal(r.statusCode, 201, JSON.stringify(r.body));
  return { ...r.body, email };
}
let n = 0;
const sale = (code, over = {}) => ({
  deliveryId: 'd' + (++n) + Math.random(), event: 'sale.completed', timestamp: new Date().toISOString(),
  data: { orderId: 'o' + n + Math.random(), buyerId: 'b1', buyerEmail: 'buyer@x.com', total: 20000,
    items: [{ orderItemId: 'i1', productId: 'prod_1', price: 20000, sellerAmount: 18000, isGift: false, licenseKey: 'K' }],
    reference: code ? `rg:${code}:abc` : 'rg:direct:abc', metadata: { ref: code || '' }, ...over },
});

test.beforeEach(() => store._mem._reset());

test('commission math rounds down, supports decimals', () => {
  assert.equal(C.commissionCents(18000, 15), 2700);
  assert.equal(C.commissionCents(19999, 15), 2999); // 2999.85 -> down
  assert.equal(C.commissionCents(10000, 12.5), 1250);
  assert.equal(C.commissionCents(-5, 15), 0);
  assert.equal(C.commissionCents('x', 15), 0);
});

test('signature: v2 ok, tampered body, wrong secret, stale, future, legacy, missing', () => {
  const evt = { a: 1 }, raw = JSON.stringify(evt), now = Date.now(), t = Math.floor(now / 1000), secret = 's3';
  const h = { 'x-getly-signature-v2': `t=${t},v1=${hmac(secret, `${t}.${raw}`)}` };
  assert.equal(verifySignature({ rawBody: raw, headers: h, secret, now }).ok, true);
  assert.equal(verifySignature({ rawBody: raw + ' ', headers: h, secret, now }).ok, false);
  assert.equal(verifySignature({ rawBody: raw, headers: h, secret: 'other', now }).ok, false);
  assert.equal(verifySignature({ rawBody: raw, headers: h, secret, now: now + 301000 }).reason, 'STALE_TIMESTAMP');
  assert.equal(verifySignature({ rawBody: raw, headers: h, secret, now: now - 301000 }).reason, 'STALE_TIMESTAMP');
  assert.equal(verifySignature({ rawBody: raw, headers: { 'x-getly-signature': 'sha256=' + hmac(secret, raw) }, secret }).ok, true);
  assert.equal(verifySignature({ rawBody: raw, headers: {}, secret }).reason, 'NO_SIGNATURE');
  assert.equal(verifySignature({ rawBody: raw, headers: h, secret: '' }).reason, 'NO_SECRET');
  assert.equal(verifySignature({ rawBody: raw, headers: { 'x-getly-signature-v2': 'garbage' }, secret }).ok, false);
  // a valid legacy header must not rescue a bad v2 header
  assert.equal(verifySignature({ rawBody: raw, headers: { 'x-getly-signature-v2': `t=${t},v1=00`, 'x-getly-signature': 'sha256=' + hmac(secret, raw) }, secret, now }).ok, false);
});

test('webhook rejects unsigned / forged / wrong-method', async () => {
  assert.equal((await call(webhook, { raw: '{}', headers: {} })).statusCode, 401);
  const s = signedEvent(sale('x'), { secret: 'wrong' });
  assert.equal((await call(webhook, { raw: s.raw, headers: s.headers })).statusCode, 401);
  assert.equal((await call(webhook, { method: 'GET', raw: '' })).statusCode, 405);
  const bad = signedEvent({}); const raw = '{not json';
  const t = Math.floor(Date.now() / 1000);
  const r = await call(webhook, { raw, headers: { 'x-getly-signature-v2': `t=${t},v1=${hmac(process.env.GETLY_WEBHOOK_SECRET, `${t}.${raw}`)}` } });
  assert.equal(r.statusCode, 400);
});

test('register: validation, duplicate email, code format, key shown once and hashed', async () => {
  assert.equal((await call(register, { body: { name: 'A', email: 'bad', agree: true } })).statusCode, 400);
  assert.equal((await call(register, { body: { name: 'Ali', email: 'a@b.co', agree: false } })).statusCode, 400);
  assert.equal((await call(register, { body: { name: 'Ali', email: 'a@b.co', wallet: '0x12', agree: true } })).statusCode, 400);
  const a = await newAffiliate('علي أحمد', 'ali@x.com');
  assert.match(a.code, /^[a-z0-9_-]{3,24}$/);
  assert.equal(a.key.length, 48);
  assert.equal((await call(register, { body: { name: 'Ali', email: 'ALI@x.com', agree: true } })).statusCode, 409);
  const stored = JSON.parse(await store.kv().get(`aff:${a.code}`));
  assert.ok(!JSON.stringify(stored).includes(a.key));
});

test('full flow: sale with ref -> 15% of seller amount, pending, then approved after hold', async () => {
  const a = await newAffiliate();
  const r = await hook(sale(a.code));
  assert.equal(r.statusCode, 200);
  const st = await call(stats, { method: 'GET', headers: { 'x-aff-code': a.code, 'x-aff-key': a.key } });
  assert.equal(st.statusCode, 200);
  assert.equal(st.body.sales, 1);
  assert.equal(st.body.totals.pendingCents, 2700);
  assert.equal(st.body.recent[0].buyer, 'b***@x.com');
  const s = (await C.allSales())[0];
  assert.equal(C.effectiveStatus(s, s.createdAt + 13 * 86400000), 'pending');
  assert.equal(C.effectiveStatus(s, s.createdAt + 14 * 86400000), 'approved');
});

test('idempotency: same delivery, same order via 2 events, retries', async () => {
  const a = await newAffiliate();
  const e = sale(a.code);
  await hook(e); const dup = await hook(e);
  assert.equal(dup.body.duplicate, true);
  // new deliveryId, same order (Getly retry/other event) must not double count
  await hook({ ...e, deliveryId: 'other' });
  await hook({ event: 'checkout_link.completed', deliveryId: 'c1', data: { orderId: e.data.orderId, checkoutLinkId: 'l1', reference: e.data.reference, metadata: e.data.metadata, amountCents: 20000, currency: 'USD' } });
  const sales = await C.allSales();
  assert.equal(sales.length, 1);
  assert.equal(sales[0].commissionCents, 2700);
});

test('checkout_link.completed first, then sale.completed corrects amounts', async () => {
  const a = await newAffiliate();
  const id = 'ordX';
  await hook({ event: 'checkout_link.completed', deliveryId: 'z1', data: { orderId: id, reference: `rg:${a.code}:n`, metadata: { ref: a.code }, amountCents: 20000, currency: 'USD' } });
  await hook(sale(a.code, { orderId: id }));
  const s = (await C.allSales())[0];
  assert.equal(s.sellerCents, 18000);
  assert.equal(s.commissionCents, 2700);
});

test('no ref / unknown ref -> no commission; unknown ref flagged', async () => {
  await hook(sale(null));
  await hook(sale('nosuchcode'));
  const s = await C.allSales();
  assert.equal(s.length, 2);
  assert.ok(s.every((x) => x.commissionCents === 0 && x.code === null));
  assert.ok(s.some((x) => x.flags.includes('UNKNOWN_OR_SUSPENDED_REF')));
});

test('self-referral goes to review, admin can approve/reject', async () => {
  const a = await newAffiliate('Self', 'self@x.com');
  await hook(sale(a.code, { buyerEmail: 'SELF@x.com' }));
  const s = (await C.allSales())[0];
  assert.equal(s.status, 'review');
  const H = { 'x-admin-key': process.env.ADMIN_KEY };
  const r = await call(admin, { body: { action: 'resolve_review', orderId: s.orderId, decision: 'reject' }, headers: H });
  assert.equal(r.statusCode, 200);
  const s2 = (await C.allSales())[0];
  assert.equal(s2.status, 'reversed'); assert.equal(s2.commissionCents, 0);
});

test('payload hinting Getly-native affiliate is flagged for review (no silent double payment)', async () => {
  const a = await newAffiliate();
  const e = sale(a.code); e.data.affiliateId = 'aff_getly_9';
  await hook(e);
  const s = (await C.allSales())[0];
  assert.equal(s.status, 'review'); assert.ok(s.flags.includes('GETLY_AFFILIATE_SUSPECTED'));
});

test('refund: request holds approval; full refund reverses; partial scales; paid -> clawback', async () => {
  const a = await newAffiliate();
  const e1 = sale(a.code); await hook(e1);
  await hook({ event: 'refund.created', deliveryId: 'r1', data: { orderId: e1.data.orderId, refundRequestId: 'rr', amountCents: 20000 } });
  let s = (await C.allSales())[0];
  assert.equal(C.effectiveStatus(s, s.createdAt + 30 * 86400000), 'pending'); // held while refund is open
  await hook({ event: 'order.refunded', deliveryId: 'r2', data: { orderId: e1.data.orderId, orderItemIds: ['i1'], amountCents: 20000, currency: 'USD' } });
  s = (await C.allSales())[0];
  assert.equal(s.status, 'reversed'); assert.equal(s.commissionCents, 0);

  const e2 = sale(a.code); await hook(e2);
  await hook({ event: 'order.refunded', deliveryId: 'r3', data: { orderId: e2.data.orderId, amountCents: 10000 } });
  s = (await C.allSales()).find((x) => x.orderId === e2.data.orderId);
  assert.equal(s.commissionCents, 1350); assert.notEqual(s.status, 'reversed');

  const e3 = sale(a.code); await hook(e3);
  const sx = JSON.parse(await store.kv().get(`sale:${e3.data.orderId}`)); sx.status = 'paid'; await store.kv().set(`sale:${e3.data.orderId}`, JSON.stringify(sx));
  await hook({ event: 'order.refunded', deliveryId: 'r4', data: { orderId: e3.data.orderId, amountCents: 20000 } });
  s = (await C.allSales()).find((x) => x.orderId === e3.data.orderId);
  assert.equal(s.status, 'paid'); assert.equal(s.clawbackCents, 2700); assert.ok(s.flags.includes('CLAWBACK_DUE'));
});

test('refund for unknown order is harmless; unknown event acknowledged', async () => {
  assert.equal((await hook({ event: 'order.refunded', deliveryId: 'u1', data: { orderId: 'nope', amountCents: 1 } })).statusCode, 200);
  assert.equal((await hook({ event: 'something.new', deliveryId: 'u2', data: { orderId: 'q' } })).statusCode, 200);
});

test('stats: auth required, wrong key rejected, other affiliate cannot see mine', async () => {
  const a = await newAffiliate(), b = await newAffiliate('Omar');
  await hook(sale(a.code));
  assert.equal((await call(stats, { method: 'GET', headers: {} })).statusCode, 401);
  assert.equal((await call(stats, { method: 'GET', headers: { 'x-aff-code': a.code, 'x-aff-key': b.key } })).statusCode, 401);
  const rb = await call(stats, { method: 'GET', headers: { 'x-aff-code': b.code, 'x-aff-key': b.key } });
  assert.equal(rb.body.sales, 0);
  const w = await call(stats, { body: { wallet: '0x' + 'b'.repeat(40) }, headers: { 'x-aff-code': a.code, 'x-aff-key': a.key } });
  assert.equal(w.statusCode, 200);
  assert.equal((await call(stats, { body: { wallet: 'junk' }, headers: { 'x-aff-code': a.code, 'x-aff-key': a.key } })).statusCode, 400);
});

test('admin: auth, list, pay respects min payout and approval, no double pay', async () => {
  const a = await newAffiliate();
  const H = { 'x-admin-key': process.env.ADMIN_KEY };
  assert.equal((await call(admin, { method: 'GET', headers: {} })).statusCode, 401);
  assert.equal((await call(admin, { method: 'GET', headers: { 'x-admin-key': 'b'.repeat(32) } })).statusCode, 401);
  await hook(sale(a.code));
  // still in hold period -> nothing approved
  assert.equal((await call(admin, { body: { action: 'mark_paid', code: a.code, txHash: '0xabc' }, headers: H })).body.error, 'NOTHING_TO_PAY');
  // age the sale past the hold window
  const s = (await C.allSales())[0]; s.payableAt = Date.now() - 1000; await store.kv().set(`sale:${s.orderId}`, JSON.stringify(s));
  // raise the minimum above 27.00 -> refused unless forced
  process.env.MIN_PAYOUT_USD = '50';
  const low = await call(admin, { body: { action: 'mark_paid', code: a.code, txHash: '0xabc' }, headers: H });
  assert.equal(low.body.error, 'BELOW_MINIMUM');
  process.env.MIN_PAYOUT_USD = '10';
  const ok = await call(admin, { body: { action: 'mark_paid', code: a.code, txHash: '0xabc' }, headers: H });
  assert.equal(ok.statusCode, 200);
});

test('admin pay flow end to end', async () => {
  const a = await newAffiliate();
  const H = { 'x-admin-key': process.env.ADMIN_KEY };
  await hook(sale(a.code));
  const s = (await C.allSales())[0]; s.payableAt = Date.now() - 1000; await store.kv().set(`sale:${s.orderId}`, JSON.stringify(s));
  const r = await call(admin, { body: { action: 'mark_paid', code: a.code, txHash: '0xdeadbeef' }, headers: H });
  assert.equal(r.statusCode, 200); assert.equal(r.body.paidCents, 2700);
  assert.equal((await call(admin, { body: { action: 'mark_paid', code: a.code, txHash: '0x2' }, headers: H })).body.error, 'NOTHING_TO_PAY');
  const l = await call(admin, { method: 'GET', headers: H });
  assert.equal(l.body.affiliates[0].totals.paidCents, 2700);
});

test('suspended affiliate earns nothing on new sales; checkout ignores their ref', async () => {
  const a = await newAffiliate();
  const H = { 'x-admin-key': process.env.ADMIN_KEY };
  assert.equal((await call(admin, { body: { action: 'set_affiliate_status', code: a.code, status: 'suspended' }, headers: H })).statusCode, 200);
  await hook(sale(a.code));
  assert.equal((await C.allSales())[0].commissionCents, 0);
  let sent;
  const fetchImpl = async (url, init) => { sent = JSON.parse(init.body); return { ok: true, status: 201, json: async () => ({ id: 'L1', url: 'https://www.getly.store/go/L1' }) }; };
  const r = await call(checkout, { body: { ref: a.code } }, { fetchImpl });
  assert.equal(r.body.tracked, false); assert.equal(sent.metadata.ref, '');
});

test('checkout: builds Getly link with ref, idempotency key, hides API key; handles Getly failure', async () => {
  const a = await newAffiliate();
  let url, init;
  const ok = async (u, i) => { url = u; init = i; return { ok: true, status: 201, json: async () => ({ id: 'L9', url: 'https://www.getly.store/go/L9' }) }; };
  const r = await call(checkout, { body: { ref: a.code } }, { fetchImpl: ok });
  assert.equal(r.statusCode, 200); assert.equal(r.body.url, 'https://www.getly.store/go/L9'); assert.equal(r.body.tracked, true);
  assert.equal(url, 'https://www.getly.store/api/v1/checkout-links');
  assert.match(init.headers.Authorization, /^Bearer getly_sk_live_/);
  assert.ok(init.headers['Idempotency-Key']);
  const b = JSON.parse(init.body);
  assert.equal(b.productId, 'prod_1'); assert.match(b.reference, new RegExp(`^rg:${a.code}:`)); assert.equal(b.metadata.ref, a.code);
  assert.ok(b.reference.length <= 200);
  assert.ok(!JSON.stringify(r.body).includes('getly_sk'));
  // junk ref -> direct
  const r2 = await call(checkout, { body: { ref: '<script>' } }, { fetchImpl: ok });
  assert.equal(r2.body.tracked, false); assert.match(JSON.parse(init.body).reference, /^rg:direct:/);
  const fail = async () => ({ ok: false, status: 500, json: async () => ({}) });
  const r3 = await call(checkout, { body: {} }, { fetchImpl: fail });
  assert.equal(r3.statusCode, 502); assert.equal(r3.body.error, 'CHECKOUT_UNAVAILABLE');
});

test('track counts only valid refs', async () => {
  const a = await newAffiliate();
  await call(track, { body: { ref: a.code } }); await call(track, { body: { ref: a.code } }); await call(track, { body: { ref: 'ghost1' } });
  assert.equal(await store.kv().get(`clicks:${a.code}`), '2');
  assert.equal((await call(track, { method: 'GET' })).statusCode, 405);
});

test('rate limit blocks brute force on admin', async () => {
  let last;
  for (let i = 0; i < 35; i++) last = await call(admin, { method: 'GET', headers: { 'x-admin-key': 'x', ip: '9.9.9.9' } });
  assert.equal(last.statusCode, 429);
});

test('admin disabled when ADMIN_KEY too short', async () => {
  const old = process.env.ADMIN_KEY; process.env.ADMIN_KEY = 'short';
  assert.equal((await call(admin, { method: 'GET', headers: { 'x-admin-key': 'short' } })).statusCode, 503);
  process.env.ADMIN_KEY = old;
});

test('register: emails a copy of code+key when mail is configured, and still works when it fails', async () => {
  const realFetch = global.fetch; let sent = null;
  process.env.RESEND_API_KEY = 're_test'; process.env.MAIL_FROM = 'RG <n@example.test>';
  try {
    global.fetch = async (url, opt) => { sent = { url, body: JSON.parse(opt.body), auth: opt.headers.Authorization }; return { ok: true }; };
    const r = await call(register, { body: { name: 'Mail <b>Test</b>', email: 'mail1@b.co', agree: true, lang: 'ar' }, headers: { 'x-forwarded-for': '9.9.1.1' } });
    assert.equal(r.statusCode, 201); assert.equal(r.body.emailed, true);
    assert.equal(sent.url, 'https://api.resend.com/emails'); assert.deepEqual(sent.body.to, ['mail1@b.co']);
    assert.ok(sent.body.text.includes(r.body.code) && sent.body.text.includes(r.body.key));
    assert.ok(!sent.body.html.includes('<b>Test</b>'), 'name must be escaped in html');
    global.fetch = async () => { throw new Error('network'); };
    const r2 = await call(register, { body: { name: 'Mail Two', email: 'mail2@b.co', agree: true }, headers: { 'x-forwarded-for': '9.9.1.2' } });
    assert.equal(r2.statusCode, 201); assert.equal(r2.body.emailed, false); assert.ok(r2.body.key);
  } finally { global.fetch = realFetch; delete process.env.RESEND_API_KEY; delete process.env.MAIL_FROM; }
});
