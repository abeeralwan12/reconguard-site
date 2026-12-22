'use strict';
// Pull recent orders (read-only) from WooCommerce or Shopify and normalise them. Keys are used in memory only.
const { parseStoreUrl, getJson } = require('./ssrf');

const MAX_ORDERS = 500;
const money = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const decOf = (c) => (['KWD', 'BHD', 'OMR', 'JOD', 'TND'].includes(c) ? 3 : ['JPY', 'KRW'].includes(c) ? 0 : 2);
const minor = (v, c) => Math.round(money(v) * Math.pow(10, decOf(c)));
const clean = (s, n = 80) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').slice(0, n);

function wooStatus(s) { s = String(s); return s === 'completed' ? 'completed' : s; }

function normWoo(o) {
  const cur = String(o.currency || 'USD').toUpperCase();
  const refunded = Array.isArray(o.refunds) ? o.refunds.reduce((a, r) => a + Math.abs(minor(r.total, cur)), 0) : 0;
  const pm = String(o.payment_method || '') + ' ' + String(o.payment_method_title || '');
  return { id: clean(o.number || o.id, 40), date: Date.parse(o.date_created_gmt ? o.date_created_gmt + 'Z' : o.date_created) || null, currency: cur, amount: minor(o.total, cur), method: /cod|cash/i.test(pm) ? 'cod' : clean(o.payment_method || 'online', 40), gateway: clean(o.payment_method || '', 40).toLowerCase(), status: wooStatus(o.status), refunded, email: clean(o.billing && o.billing.email, 120), paid: !!o.date_paid_gmt || !!o.date_paid, txn: clean(o.transaction_id, 80), platform: 'woocommerce' };
}

function normShopify(o) {
  const cur = String(o.currency || o.presentment_currency || 'USD').toUpperCase();
  const gw = [].concat(o.payment_gateway_names || [], o.gateway || []).join(' ');
  let refunded = 0;
  (o.refunds || []).forEach((r) => (r.transactions || []).forEach((t) => { if (t.kind === 'refund' && t.status !== 'failure') refunded += minor(t.amount, cur); }));
  const fin = String(o.financial_status || '');
  let status = o.cancelled_at ? 'cancelled' : fin === 'paid' ? 'paid' : fin === 'refunded' ? 'refunded' : fin === 'partially_refunded' ? 'paid' : fin === 'voided' ? 'cancelled' : fin || 'pending';
  if (o.fulfillment_status === 'fulfilled' && status === 'paid') status = 'completed';
  return { id: clean(o.name || o.id, 40), date: Date.parse(o.created_at) || null, currency: cur, amount: minor(o.total_price, cur), method: /cod|cash on delivery|cash_on_delivery/i.test(gw) ? 'cod' : 'online', gateway: clean(gw, 60).toLowerCase(), status, refunded, email: clean(o.email, 120), paid: fin === 'paid' || fin === 'partially_refunded' || fin === 'refunded', txn: '', platform: 'shopify' };
}

async function pullWoo({ url, key, secret }, deps) {
  const base = parseStoreUrl(url, { allowHttpLocal: true });
  const auth = 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64');
  const out = [];
  let viaQuery = false; // WooCommerce docs: some hosts strip the Authorization header; keys then work as query parameters over HTTPS.
  for (let page = 1; page <= 5 && out.length < MAX_ORDERS; page++) {
    const mk = (q) => new URL(`/wp-json/wc/v3/orders?per_page=100&page=${page}&orderby=date&order=desc` + (q ? `&consumer_key=${encodeURIComponent(key)}&consumer_secret=${encodeURIComponent(secret)}` : ''), base.origin);
    let r = await (deps.getJson || getJson)(mk(viaQuery), viaQuery ? {} : { headers: { Authorization: auth } });
    if ((r.status === 401 || r.status === 403) && page === 1 && !viaQuery && base.protocol === 'https:') {
      viaQuery = true; r = await (deps.getJson || getJson)(mk(true), {});
    }
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error('STORE_AUTH_FAILED'), { code: 'STORE_AUTH_FAILED' });
    if (r.status === 404) throw Object.assign(new Error('NOT_WOOCOMMERCE'), { code: 'NOT_WOOCOMMERCE' });
    if (r.status !== 200 || !Array.isArray(r.json)) throw Object.assign(new Error('STORE_ERROR'), { code: 'STORE_ERROR' });
    r.json.forEach((o) => out.push(normWoo(o)));
    if (r.json.length < 100) break;
  }
  return out.slice(0, MAX_ORDERS);
}

async function pullShopify({ url, token }, deps) {
  const base = parseStoreUrl(url, { allowHttpLocal: true });
  if (!/\.myshopify\.com$/.test(base.hostname) && process.env.RG_TEST_ALLOW_LOCAL !== '1') throw Object.assign(new Error('USE_MYSHOPIFY_DOMAIN'), { code: 'USE_MYSHOPIFY_DOMAIN' });
  // Admin REST orders: limit max 250, created_at_max, status=any (all documented). Without read_all_orders Shopify only returns the last 60 days.
  const ver = process.env.SHOPIFY_API_VERSION || '2026-10';
  const out = [], seen = new Set(); let maxCreated = null;
  for (let page = 0; page < 3 && out.length < MAX_ORDERS; page++) {
    const u = new URL(`/admin/api/${ver}/orders.json?status=any&limit=250` + (maxCreated ? `&created_at_max=${encodeURIComponent(maxCreated)}` : ''), base.origin);
    const r = await (deps.getJson || getJson)(u, { headers: { 'X-Shopify-Access-Token': token } });
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error('STORE_AUTH_FAILED'), { code: 'STORE_AUTH_FAILED' });
    if (r.status === 404) throw Object.assign(new Error('NOT_SHOPIFY'), { code: 'NOT_SHOPIFY' });
    if (r.status !== 200 || !r.json || !Array.isArray(r.json.orders)) throw Object.assign(new Error('STORE_ERROR'), { code: 'STORE_ERROR' });
    let added = 0, oldest = null;
    r.json.orders.forEach((o) => {
      const t = Date.parse(o.created_at); if (Number.isFinite(t) && (oldest == null || t < oldest.t)) oldest = { t, s: o.created_at };
      if (seen.has(o.id)) return; seen.add(o.id); out.push(normShopify(o)); added++;
    });
    if (r.json.orders.length < 250 || !added || !oldest) break;
    maxCreated = oldest.s; // next page: orders created at or before the oldest one seen (duplicates are skipped)
  }
  return out.slice(0, MAX_ORDERS);
}

module.exports = { pullWoo, pullShopify, normWoo, normShopify, MAX_ORDERS };
