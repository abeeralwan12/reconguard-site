'use strict';
// Optional email capture after the free scan. Stored only with explicit consent; exported from the admin page.
const { kv, setJson, rateLimit } = require('../lib/store');
const { send, readJson, clientIp, isEmail, sha256, cleanText } = require('../lib/util');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    if (!(await rateLimit(`lead:${clientIp(req)}`, 10, 3600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const b = await readJson(req), email = String(b.email || '').trim().toLowerCase().slice(0, 160);
    if (!isEmail(email)) return send(res, 400, { error: 'EMAIL_INVALID' });
    if (b.consent !== true) return send(res, 400, { error: 'CONSENT_REQUIRED' });
    let phone = '';
    if (b.phone != null && String(b.phone).trim() !== '') {
      const raw = String(b.phone).trim().slice(0, 25);
      const digits = raw.replace(/\D/g, '');
      if (!/^\+?[0-9 ()\-]{8,25}$/.test(raw) || digits.length < 8 || digits.length > 15) return send(res, 400, { error: 'PHONE_INVALID' });
      phone = '+' + digits;
    }
    const h = sha256(email);
    await setJson(`lead:${h}`, { email, phone, source: cleanText(b.source, 20) || 'scan', lang: b.lang === 'en' ? 'en' : 'ar', consent: true, ts: Date.now() });
    await kv().sadd('leads', h);
    const k = `ev:lead:${new Date().toISOString().slice(0, 10)}`; const n = await kv().incr(k); if (n === 1) await kv().expire(k, 40 * 86400);
    send(res, 200, { ok: true });
  } catch (e) { send(res, 500, { error: 'SERVER_ERROR' }); }
};
