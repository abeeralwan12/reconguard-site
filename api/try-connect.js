'use strict';
const { rateLimit } = require('../lib/store');
const { send, readJson, clientIp } = require('../lib/util');
const { pullWoo, pullShopify } = require('../lib/storefetch');
const P = require('../lib/platforms');
const tok = (v, min = 8, max = 4000) => { v = String(v == null ? '' : v).trim().replace(/^bearer\s+/i, ''); return v.length >= min && v.length <= max && !/[\s\u0000-\u001f]/.test(v) ? v : null; };
const FIXED = ['salla', 'zid', 'bigcommerce', 'wix'];

// Trial: read-only pull of the visitor's recent orders so the browser can scan them. Nothing is stored or logged; keys live in memory for this request.
module.exports = async (req, res, deps = {}) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    if (!(await rateLimit(`tc:${clientIp(req)}`, 8, 3600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const b = await readJson(req);
    const url = String(b.url || '').trim().slice(0, 200);
    if (!url && !FIXED.includes(b.platform)) return send(res, 400, { error: 'URL_INVALID' });
    let orders;
    if (b.platform === 'woocommerce') {
      const key = String(b.key || '').trim(), secret = String(b.secret || '').trim();
      if (!/^ck_[A-Za-z0-9]{10,80}$/.test(key) || !/^cs_[A-Za-z0-9]{10,80}$/.test(secret)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await pullWoo({ url, key, secret }, deps);
    } else if (b.platform === 'shopify') {
      const token = String(b.token || '').trim();
      if (!/^shp[a-z]{1,3}_[A-Za-z0-9]{16,80}$/.test(token)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await pullShopify({ url, token }, deps);
    } else if (b.platform === 'salla') {
      const token = tok(b.token); if (!token) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await P.pullSalla({ token }, deps);
    } else if (b.platform === 'zid') {
      const token = tok(b.token), manager = tok(b.manager); if (!token || !manager) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await P.pullZid({ token, manager }, deps);
    } else if (b.platform === 'bigcommerce') {
      const token = tok(b.token), hash = String(b.storeHash || '').trim();
      if (!token || !/^[a-z0-9]{4,20}$/i.test(hash)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await P.pullBigCommerce({ storeHash: hash, token }, deps);
    } else if (b.platform === 'wix') {
      const token = tok(b.token), siteId = String(b.siteId || '').trim();
      if (!token || !/^[0-9a-f-]{30,40}$/i.test(siteId)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await P.pullWix({ token, siteId }, deps);
    } else if (b.platform === 'magento') {
      const token = tok(b.token); if (!token) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await P.pullMagento({ url, token }, deps);
    } else if (b.platform === 'prestashop') {
      const key = String(b.key || '').trim(); if (!/^[A-Z0-9]{16,64}$/i.test(key)) return send(res, 400, { error: 'KEYS_INVALID' });
      orders = await P.pullPresta({ url, key }, deps);
    } else return send(res, 400, { error: 'PLATFORM_UNSUPPORTED' });
    send(res, 200, { platform: b.platform, count: orders.length, orders });
  } catch (e) {
    const known = ['URL_INVALID', 'HTTPS_REQUIRED', 'PORT_NOT_ALLOWED', 'HOST_NOT_ALLOWED', 'STORE_AUTH_FAILED', 'NOT_WOOCOMMERCE', 'NOT_SHOPIFY', 'USE_MYSHOPIFY_DOMAIN', 'NOT_MAGENTO', 'NOT_PRESTASHOP', 'PLATFORM_RATE_LIMITED', 'STORE_ERROR', 'TIMEOUT', 'REDIRECT_BLOCKED', 'RESPONSE_TOO_LARGE', 'NETWORK_ERROR'];
    send(res, e.status || (known.includes(e.code) ? 422 : 500), { error: known.includes(e.code) ? e.code : e.status ? e.message : 'SERVER_ERROR' });
  }
};
