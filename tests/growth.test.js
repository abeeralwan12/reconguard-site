'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Readable } = require('stream');
const store = require('../lib/store');
const event = require('../api/event'), lead = require('../api/lead'), config = require('../api/config'), admin = require('../api/admin'), sitemap = require('../api/sitemap'), robots = require('../api/robots');
const mk = (body, h = {}, method = 'POST') => Object.assign(Readable.from([Buffer.from(JSON.stringify(body || {}))]), { method, headers: { 'x-forwarded-for': '5.5.5.' + Math.floor(Math.random() * 250), ...h }, body });
const run = async (fn, req) => { const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.raw = b; try { this.body = JSON.parse(b); } catch {} } }; await fn(req, res); return res; };
test.beforeEach(() => store._mem._reset());

test('event: whitelist, counts per day, no personal data stored', async () => {
  assert.equal((await run(event, mk({ e: 'hack' }))).statusCode, 400);
  for (let i = 0; i < 3; i++) assert.equal((await run(event, mk({ e: 'view' }))).statusCode, 200);
  const day = new Date().toISOString().slice(0, 10);
  assert.equal(await store.kv().get(`ev:view:${day}`), '3');
});
test('lead: needs valid email + consent, stores once per email, rate limited', async () => {
  assert.equal((await run(lead, mk({ email: 'bad', consent: true }))).body.error, 'EMAIL_INVALID');
  assert.equal((await run(lead, mk({ email: 'a@b.co', consent: false }))).body.error, 'CONSENT_REQUIRED');
  assert.equal((await run(lead, mk({ email: 'A@B.co', consent: true }))).statusCode, 200);
  assert.equal((await run(lead, mk({ email: 'a@b.co', consent: true }))).statusCode, 200);
  assert.equal((await store.kv().smembers('leads')).length, 1);
  const r = mk({ email: 'x@y.co', consent: true }, { 'x-forwarded-for': '6.6.6.6' }); let last;
  for (let i = 0; i < 12; i++) last = await run(lead, mk({ email: 'x@y.co', consent: true }, { 'x-forwarded-for': '6.6.6.6' }));
  assert.equal(last.statusCode, 429);
});
test('admin returns funnel + leads only with the key', async () => {
  process.env.ADMIN_KEY = 'k'.repeat(30);
  await run(event, mk({ e: 'try_done' })); await run(lead, mk({ email: 'a@b.co', consent: true }));
  assert.equal((await run(admin, mk(null, {}, 'GET'))).statusCode, 401);
  const r = await run(admin, mk(null, { 'x-admin-key': 'k'.repeat(30) }, 'GET'));
  assert.equal(r.body.funnel.try_done, 1); assert.equal(r.body.leads[0].email, 'a@b.co');
});
test('config exposes only sanitised optional fields', async () => {
  process.env.WHATSAPP_NUMBER = '+966 50-123-4567'; process.env.VIDEO_URL = 'javascript:alert(1)'; process.env.INSTALL_OFFER = '1'; process.env.LEGAL_ENTITY = '<b>Acme</b>';
  let r = await run(config, mk(null, {}, 'GET'));
  assert.equal(r.body.whatsapp, '966501234567'); assert.equal(r.body.videoUrl, ''); assert.equal(r.body.installOffer, true); assert.ok(!r.body.legalEntity.includes('<'));
  process.env.VIDEO_URL = 'https://www.youtube.com/embed/abc'; r = await run(config, mk(null, {}, 'GET')); assert.equal(r.body.videoUrl, 'https://www.youtube.com/embed/abc');
  ['WHATSAPP_NUMBER', 'VIDEO_URL', 'INSTALL_OFFER', 'LEGAL_ENTITY'].forEach((k) => delete process.env[k]);
});
test('sitemap and robots', async () => {
  process.env.SITE_URL = 'https://shop.example.com/';
  const s = await run(sitemap, mk(null, {}, 'GET')); assert.ok(s.raw.includes('<loc>https://shop.example.com/try</loc>') && !s.raw.includes('/admin'));
  assert.ok((await run(robots, mk(null, {}, 'GET'))).raw.includes('Disallow: /admin')); delete process.env.SITE_URL;
});

test('lead: optional WhatsApp number is validated and stored normalised', async () => {
  assert.equal((await run(lead, mk({ email: 'p@q.co', phone: '12', consent: true }, { 'x-forwarded-for': '7.7.7.7' }))).body.error, 'PHONE_INVALID');
  assert.equal((await run(lead, mk({ email: 'p@q.co', phone: 'abc', consent: true }, { 'x-forwarded-for': '7.7.7.7' }))).body.error, 'PHONE_INVALID');
  assert.equal((await run(lead, mk({ email: 'p@q.co', phone: '+966 50 123 4567', consent: true }, { 'x-forwarded-for': '7.7.7.7' }))).statusCode, 200);
  const l = await store.getJson(`lead:${require('../lib/util').sha256('p@q.co')}`);
  assert.equal(l.phone, '+966501234567');
});
