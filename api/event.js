'use strict';
// Privacy-friendly funnel counters: only a name and a day bucket are stored. No IP, no cookie, no user id.
const { kv, rateLimit } = require('../lib/store');
const { send, readJson, clientIp } = require('../lib/util');
const OK = ['view', 'try_start', 'try_done', 'buy_click', 'aff_signup'];
module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    if (!(await rateLimit(`ev:${clientIp(req)}`, 120, 60))) return send(res, 429, { error: 'RATE_LIMITED' });
    const b = await readJson(req), e = String(b.e || '');
    if (!OK.includes(e)) return send(res, 400, { error: 'BAD_EVENT' });
    const k = `ev:${e}:${new Date().toISOString().slice(0, 10)}`;
    const n = await kv().incr(k); if (n === 1) await kv().expire(k, 40 * 86400);
    send(res, 200, { ok: true });
  } catch (e) { send(res, 500, { error: 'SERVER_ERROR' }); }
};
