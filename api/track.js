'use strict';
const { kv, getJson, rateLimit } = require('../lib/store');
const { send, readJson, cleanRef, clientIp } = require('../lib/util');

// Counts a landing-page visit that arrived with ?ref=CODE (once per browser session; the page enforces that).
module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    const body = await readJson(req);
    const ref = cleanRef(body.ref);
    if (!ref) return send(res, 200, { ok: true, valid: false });
    if (!(await rateLimit(`track:${clientIp(req)}`, 60, 3600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const aff = await getJson(`aff:${ref}`);
    if (!aff || aff.status !== 'active') return send(res, 200, { ok: true, valid: false });
    await kv().incr(`clicks:${ref}`);
    send(res, 200, { ok: true, valid: true });
  } catch (e) { send(res, e.status || 500, { error: e.status ? e.message : 'SERVER_ERROR' }); }
};
