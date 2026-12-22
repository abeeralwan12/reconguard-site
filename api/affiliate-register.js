'use strict';
const { getJson, setJson, kv, rateLimit } = require('../lib/store');
const { send, readJson, cleanText, isEmail, isBscWallet, randHex, sha256, clientIp, config } = require('../lib/util');
const { sendMail, affiliateWelcome } = require('../lib/mail');

function slug(name) {
  const base = (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 10);
  return base.length >= 3 ? base : 'rg';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    if (!(await rateLimit(`reg:${clientIp(req)}`, 5, 3600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const b = await readJson(req);
    const name = cleanText(b.name, 60), email = String(b.email || '').trim().toLowerCase();
    const wallet = String(b.wallet || '').trim();
    if (name.length < 2) return send(res, 400, { error: 'NAME_REQUIRED' });
    if (!isEmail(email)) return send(res, 400, { error: 'EMAIL_INVALID' });
    if (wallet && !isBscWallet(wallet)) return send(res, 400, { error: 'WALLET_INVALID' });
    if (b.agree !== true) return send(res, 400, { error: 'TERMS_REQUIRED' });
    if (await kv().get(`affmail:${email}`)) return send(res, 409, { error: 'EMAIL_ALREADY_REGISTERED' });

    let code = null;
    for (let i = 0; i < 8 && !code; i++) {
      const c = `${slug(b.code || name)}${randHex(2)}`.slice(0, 24);
      if (await kv().setnx(`aff:${c}:lock`, '1')) code = c;
    }
    if (!code) return send(res, 503, { error: 'TRY_AGAIN' });
    if (!(await kv().setnx(`affmail:${email}`, code))) return send(res, 409, { error: 'EMAIL_ALREADY_REGISTERED' });

    const key = randHex(24);
    await setJson(`aff:${code}`, { code, name, email, wallet, keyHash: sha256(key), status: 'active', createdAt: Date.now() });
    await kv().sadd('affs', code);
    const base = config().siteUrl || ('https://' + (req.headers.host || 'localhost'));
    const emailed = await sendMail({ to: email, ...affiliateWelcome({ lang: b.lang === 'en' ? 'en' : 'ar', name, code, key, base }) });
    send(res, 201, { code, key, emailed }); // key is shown once and stored hashed; the email copy is best-effort
  } catch (e) { send(res, e.status || 500, { error: e.status ? e.message : 'SERVER_ERROR' }); }
};
