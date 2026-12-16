'use strict';
const { getJson, kv, rateLimit } = require('../lib/store');
const { send, readJson, cleanRef, randHex, clientIp } = require('../lib/util');
const { createCheckoutLink } = require('../lib/getly');

// Creates a Getly checkout link server-side (API key never reaches the browser) carrying the affiliate code.
module.exports = async (req, res, deps = {}) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    if (!(await rateLimit(`co:${clientIp(req)}`, 20, 600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const body = await readJson(req);
    let ref = cleanRef(body.ref);
    if (ref) {
      const aff = await getJson(`aff:${ref}`);
      if (!aff || aff.status !== 'active') ref = null;
    }
    const apiKey = process.env.GETLY_API_KEY, productId = process.env.GETLY_PRODUCT_ID;
    if (!apiKey || !productId) {
      if (process.env.GETLY_PRODUCT_URL) return send(res, 200, { url: process.env.GETLY_PRODUCT_URL, tracked: false });
      return send(res, 503, { error: 'STORE_NOT_CONFIGURED' });
    }
    const nonce = randHex(8);
    const link = await createCheckoutLink({
      apiKey, productId,
      reference: `rg:${ref || 'direct'}:${nonce}`,
      metadata: { ref: ref || '', site: 'reconguard-store' },
      expiresInHours: 24,
      idempotencyKey: `rg-${nonce}`,
      fetchImpl: deps.fetchImpl || fetch,
    });
    if (ref) await kv().incr(`checkouts:${ref}`);
    send(res, 200, { url: link.url, tracked: !!ref });
  } catch (e) {
    send(res, e.status && e.status < 500 && e.status !== 401 && e.status !== 403 ? e.status : 502, { error: 'CHECKOUT_UNAVAILABLE' });
  }
};
