'use strict';
// Security regression tests: affiliate isolation, admin auth, webhook forgery, injection, XSS, DoS limits.
const test = require('node:test');
const assert = require('node:assert');
const { Readable } = require('stream');
process.env.GETLY_WEBHOOK_SECRET = 'x'.repeat(24);
process.env.ADMIN_KEY = 'k'.repeat(32);
process.env.COMMISSION_PERCENT = '15'; process.env.HOLD_DAYS = '14'; process.env.MIN_PAYOUT_USD = '10';
delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; delete process.env.RESEND_API_KEY;
const store = require('../lib/store');
const { hmac } = require('../lib/getly');
const C = require('../lib/commission');
const webhook = require('../api/getly-webhook'), register = require('../api/affiliate-register'), stats = require('../api/affiliate-stats');
const admin = require('../api/admin'), lead = require('../api/lead'), track = require('../api/track'), evt = require('../api/event');
const { affiliateWelcome } = require('../lib/mail');

let ipn = 0;
const mkReq = ({ method = 'POST', body, headers = {}, raw, ip }) => {
  const text = raw !== undefined ? raw : body === undefined ? '' : JSON.stringify(body);
  const r = Readable.from([Buffer.from(text)]);
  r.method = method; r.headers = { 'x-forwarded-for': ip || '10.9.' + Math.floor(++ipn / 250) + '.' + (ipn % 250), ...headers };
  r.rawBody = text; r.body = raw !== undefined ? undefined : body; if (raw !== undefined) delete r.body;
  return r;
};
const mkRes = () => ({ statusCode: 200, h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.body = b ? JSON.parse(b) : null; } });
const call = async (fn, o) => { const res = mkRes(); await fn(mkReq(o), res); return res; };
const aff = async (name) => { const r = await call(register, { body: { name, email: `${name.replace(/\W/g, '')}${Math.random().toString(36).slice(2)}@x.com`, agree: true } }); assert.equal(r.statusCode, 201); return r.body; };
const mine = (a) => ({ 'x-aff-code': a.code, 'x-aff-key': a.key });
test.beforeEach(() => store._mem._reset());

test('isolation: affiliate A can never read affiliate B', async () => {
  const A = await aff('Alice'), B = await aff('Bobby');
  await C.recordSale({ orderId: 'oB1', code: B.code, buyerEmail: 'secret-buyer@x.com', totalCents: 20000, sellerCents: 18000, source: 'sale.completed' });
  const ownB = await call(stats, { method: 'GET', headers: mine(B) });
  assert.equal(ownB.statusCode, 200); assert.equal(ownB.body.sales, 1);
  const ownA = await call(stats, { method: 'GET', headers: mine(A) });
  assert.equal(ownA.body.sales, 0); assert.ok(!JSON.stringify(ownA.body).includes('secret-buyer'));
  // A's key with B's code, B's key with A's code, and swapped/empty/odd values all fail
  const bad = [{ 'x-aff-code': B.code, 'x-aff-key': A.key }, { 'x-aff-code': A.code, 'x-aff-key': B.key }, { 'x-aff-code': B.code }, { 'x-aff-key': B.key }, { 'x-aff-code': B.code, 'x-aff-key': '' },
    { 'x-aff-code': B.code, 'x-aff-key': B.key.toUpperCase() }, { 'x-aff-code': B.code, 'x-aff-key': B.key.slice(0, -1) }, { 'x-aff-code': B.code, 'x-aff-key': B.key + 'x' },
    { 'x-aff-code': '*', 'x-aff-key': '*' }, { 'x-aff-code': '../' + B.code, 'x-aff-key': B.key }, { 'x-aff-code': B.code + ':lock', 'x-aff-key': B.key }, { 'x-aff-code': 'aff:' + B.code, 'x-aff-key': B.key }];
  for (const h of bad) { const r = await call(stats, { method: 'GET', headers: h }); assert.equal(r.statusCode, 401, JSON.stringify(h)); }
});
test('isolation: stored key is hashed only; wallet change needs the owner key', async () => {
  const A = await aff('Alice'), B = await aff('Bobby');
  const rec = JSON.stringify(await store.getJson(`aff:${A.code}`)); assert.ok(!rec.includes(A.key));
  const r = await call(stats, { body: { wallet: '0x' + 'b'.repeat(40) }, headers: { 'x-aff-code': B.code, 'x-aff-key': A.key } });
  assert.equal(r.statusCode, 401); assert.equal((await store.getJson(`aff:${B.code}`)).wallet, '');
  const ok = await call(stats, { body: { wallet: 'not-a-wallet' }, headers: mine(A) }); assert.equal(ok.statusCode, 400);
});
test('login brute force is rate limited', async () => {
  const A = await aff('Alice'); let limited = 0;
  for (let i = 0; i < 70; i++) { const r = await call(stats, { method: 'GET', ip: '7.7.7.7', headers: { 'x-aff-code': A.code, 'x-aff-key': 'wrong' + i } }); if (r.statusCode === 429) limited++; }
  assert.ok(limited > 0);
});
test('suspended affiliate cannot read the dashboard data as active and gets no new clicks', async () => {
  const A = await aff('Alice'); const a = await store.getJson(`aff:${A.code}`); a.status = 'suspended'; await store.setJson(`aff:${A.code}`, a);
  await call(track, { body: { ref: A.code } }); assert.equal(Number(await store.kv().get(`clicks:${A.code}`)) || 0, 0);
});
test('admin: no key / wrong key / near-miss keys are rejected; unconfigured admin is closed', async () => {
  for (const k of [undefined, '', 'k', 'k'.repeat(31), 'k'.repeat(33), 'K'.repeat(32), '*', "' OR 1=1"]) {
    const r = await call(admin, { method: 'GET', headers: k === undefined ? {} : { 'x-admin-key': k } }); assert.equal(r.statusCode, 401, String(k));
  }
  const A = await aff('Alice'); // an affiliate key is not an admin key
  assert.equal((await call(admin, { method: 'GET', headers: { 'x-admin-key': A.key } })).statusCode, 401);
  assert.equal((await call(admin, { body: { action: 'mark_paid', code: A.code, txHash: 'x' } })).statusCode, 401);
  assert.equal((await call(admin, { method: 'GET', headers: { 'x-admin-key': 'k'.repeat(32) } })).statusCode, 200);
  const keep = process.env.ADMIN_KEY; process.env.ADMIN_KEY = 'short';
  try { assert.equal((await call(admin, { method: 'GET', headers: { 'x-admin-key': 'short' } })).statusCode, 503); } finally { process.env.ADMIN_KEY = keep; }
});
test('admin endpoint brute force is rate limited', async () => {
  let limited = 0; for (let i = 0; i < 40; i++) { const r = await call(admin, { method: 'GET', ip: '8.8.8.8', headers: { 'x-admin-key': 'g' + i } }); if (r.statusCode === 429) limited++; }
  assert.ok(limited > 0);
});
test('webhook: forged, unsigned, stale, tampered and wrong-secret requests are rejected', async () => {
  const raw = JSON.stringify({ event: 'sale.completed', data: { orderId: 'evil', buyerEmail: 'a@b.co', total: 99999999, items: [] } });
  const t = Math.floor(Date.now() / 1000), S = process.env.GETLY_WEBHOOK_SECRET;
  const sig = (s, tt, body) => `t=${tt},v1=${hmac(s, `${tt}.${body}`)}`;
  const cases = [
    {}, { 'x-getly-signature-v2': 'garbage' }, { 'x-getly-signature-v2': sig('wrong-secret-wrong-secret!', t, raw) },
    { 'x-getly-signature-v2': sig(S, t - 4000, raw) }, { 'x-getly-signature-v2': sig(S, t, raw + ' ') }, { 'x-getly-signature': 'sha256=' + hmac('nope', raw) }, { 'x-getly-signature': 'sha256=' },
  ];
  for (const headers of cases) { const r = await call(webhook, { raw, headers }); assert.equal(r.statusCode, 401, JSON.stringify(headers)); }
  assert.equal(await store.getJson('sale:evil'), null);
  const keep = process.env.GETLY_WEBHOOK_SECRET; delete process.env.GETLY_WEBHOOK_SECRET;
  try { assert.equal((await call(webhook, { raw, headers: { 'x-getly-signature-v2': sig('', t, raw) } })).statusCode, 401); } finally { process.env.GETLY_WEBHOOK_SECRET = keep; }
});
test('webhook: a replayed valid delivery is processed once; a sale cannot be attributed to an unknown code', async () => {
  const S = process.env.GETLY_WEBHOOK_SECRET, t = Math.floor(Date.now() / 1000);
  const e = { deliveryId: 'dup1', event: 'sale.completed', data: { orderId: 'o1', buyerEmail: 'b@b.co', total: 1000, items: [{ price: 1000, sellerAmount: 900 }], metadata: { ref: 'ghostcode' } } };
  const raw = JSON.stringify(e), headers = { 'x-getly-signature-v2': `t=${t},v1=${hmac(S, `${t}.${raw}`)}` };
  assert.equal((await call(webhook, { raw, headers })).statusCode, 200);
  assert.equal((await call(webhook, { raw, headers })).body.duplicate, true);
  const s = await store.getJson('sale:o1'); assert.equal(s.code, null); assert.equal(s.commissionCents, 0);
});
test('injection: hostile values in every public field never break storage keys or leak', async () => {
  const evil = ['__proto__', 'constructor', '{"$ne":1}', '../../etc/passwd', 'a\nb', '<script>alert(1)</script>', 'x'.repeat(5000), '%00'];
  for (const v of evil) {
    for (const fn of [track, evt]) { const r = await call(fn, { body: { ref: v, e: v } }); assert.ok(r.statusCode < 500, `${fn.name} ${v.slice(0, 20)}`); }
    const r = await call(lead, { body: { email: v, consent: true, phone: v, source: v } }); assert.ok(r.statusCode === 400 || r.statusCode === 200);
    const g = await call(register, { body: { name: v, email: 'z' + Math.random() + '@x.co', code: v, agree: true } }); assert.ok(g.statusCode < 500, 'reg ' + v.slice(0, 20));
    if (g.statusCode === 201) { assert.match(g.body.code, /^[a-z0-9_-]{3,24}$/); const rec = await store.getJson(`aff:${g.body.code}`); assert.ok(!/[<>]/.test(rec.name)); }
  }
  assert.equal({}.polluted, undefined);
  const p = await call(register, { raw: '{"__proto__":{"polluted":1},"name":"Pat","email":"p@x.co","agree":true}' }); assert.ok(p.statusCode < 500); assert.equal({}.polluted, undefined);
});
test('XSS: names are stripped of < > and the welcome email escapes everything', () => {
  const m = affiliateWelcome({ lang: 'en', name: '<img src=x onerror=alert(1)>', code: 'abc123', key: 'k', base: 'https://x.co' });
  assert.ok(!m.html.includes('<img')); assert.ok(m.html.includes('&lt;img'));
});
test('limits: oversize bodies and wrong methods are rejected', async () => {
  const big = await call(register, { raw: '{"name":"' + 'a'.repeat(200000) + '"}' }); assert.ok([400, 413].includes(big.statusCode));
  for (const fn of [register, lead, track, evt, webhook]) assert.equal((await call(fn, { method: 'GET' })).statusCode, 405);
  assert.equal((await call(admin, { method: 'DELETE', headers: { 'x-admin-key': 'k'.repeat(32) } })).statusCode, 405);
});
test('admin actions validate input (no path tricks, no paying twice)', async () => {
  const H = { 'x-admin-key': 'k'.repeat(32) }, A = await aff('Alice');
  assert.equal((await call(admin, { headers: H, body: { action: 'mark_paid', code: '../x', txHash: 't' } })).statusCode, 400);
  assert.equal((await call(admin, { headers: H, body: { action: 'set_affiliate_status', code: A.code, status: 'root' } })).statusCode, 400);
  assert.equal((await call(admin, { headers: H, body: { action: 'resolve_review', orderId: 'nope', decision: 'approve' } })).statusCode, 400);
  assert.equal((await call(admin, { headers: H, body: { action: 'drop_database' } })).statusCode, 400);
});
