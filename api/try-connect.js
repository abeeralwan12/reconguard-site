'use strict';
const { rateLimit } = require('../lib/store');
const { send, readJson, clientIp } = require('../lib/util');
const { pullWoo, pullShopify } = require('../lib/storefetch');

// Trial: read-only pull of the visitor's recent orders so the browser can scan them. Nothing is stored or logged; keys live in memory for this request.
module.exports = async (req, res, deps = {}) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    if (!(await rateLimit(`tc:${clientIp(req)}`, 8, 3600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const b = await readJson(req);
    const url = String(b.url || '').trim().slice(0, 200);
    if (!url) return send(res, 400, { error: 'URL_INVALID' });
    let orders;
    if (b.platform === 'woocommerce') {
      const key = String(b.key || '').trim(), secret = String(b.secret || '').trim();
      if (!/^ck_[A-Za-z0-9]{10,80}$/.test(key) || !/^cs_[A-Za-z0-9]{10,80}$/.test(secret)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await pullWoo({ url, key, secret }, deps);
    } else if (b.platform === 'shopify') {
      const token = String(b.token || '').trim();
      if (!/^shp[a-z]{1,3}_[A-Za-z0-9]{16,80}$/.test(token)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await pullShopify({ url, token }, deps);
    } else return send(res, 400, { error: 'PLATFORM_UNSUPPORTED' });
    send(res, 200, { platform: b.platform, count: orders.length, orders });
  } catch (e) {
    const known = ['URL_INVALID', 'HTTPS_REQUIRED', 'PORT_NOT_ALLOWED', 'HOST_NOT_ALLOWED', 'STORE_AUTH_FAILED', 'NOT_WOOCOMMERCE', 'NOT_SHOPIFY', 'USE_MYSHOPIFY_DOMAIN', 'STORE_ERROR', 'TIMEOUT', 'REDIRECT_BLOCKED', 'RESPONSE_TOO_LARGE', 'NETWORK_ERROR'];
    send(res, e.status || (known.includes(e.code) ? 422 : 500), { error: known.includes(e.code) ? e.code : e.status ? e.message : 'SERVER_ERROR' });
  }
};
