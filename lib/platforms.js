'use strict';
// Extra read-only order pulls: Salla, Zid, BigCommerce, Wix (fixed API hosts) and Magento, PrestaShop (merchant's own host).
// Field names follow each platform's public API docs; response shapes marked "unverified" in README were not confirmable from the docs and are parsed defensively.
const { parseStoreUrl, getJson } = require('./ssrf');
const MAX = 500;
const num = (v) => { const n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : 0; };
const decOf = (c) => (['KWD', 'BHD', 'OMR', 'JOD', 'TND'].includes(c) ? 3 : ['JPY', 'KRW'].includes(c) ? 0 : 2);
const minor = (v, c) => Math.round(num(v) * Math.pow(10, decOf(c)));
const clean = (s, n = 80) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').slice(0, n);
const COD = /cod|cash|عند الاستلام|نقد/i;
const fail = (c) => Object.assign(new Error(c), { code: c });
const tm = (s, utc) => { if (!s) return null; const t = Date.parse(String(s).includes('T') || /GMT|[+-]\d{4}$/.test(s) ? s : String(s).replace(' ', 'T') + (utc ? 'Z' : '')); return Number.isFinite(t) ? t : null; };
// "2022-06-16 14:48:20.000000" in a named zone (Salla sends date.timezone, e.g. Asia/Riyadh) -> epoch ms
const inZone = (str, tz) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(str || ''));
  if (!m) return tm(str, true);
  const wall = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const q = {}; f.formatToParts(new Date(wall)).forEach((x) => { q[x.type] = x.value; });
    return wall - (Date.UTC(+q.year, q.month - 1, +q.day, +q.hour, +q.minute, +q.second) - wall);
  } catch (e) { return tm(str, true); }
};
const get = (deps) => deps.getJson || getJson;
function check(r, notFound) {
  if (r.status === 401 || r.status === 403) throw fail('STORE_AUTH_FAILED');
  if (r.status === 404) throw fail(notFound || 'STORE_ERROR');
  if (r.status === 429) throw fail('PLATFORM_RATE_LIMITED');
}
const mapStatus = (s) => { s = String(s || '').toLowerCase().replace(/[\s-]+/g, '_'); if (/cancel|declin|reject|fail|void/.test(s)) return /fail/.test(s) ? 'failed' : 'cancelled'; if (/refund/.test(s)) return 'refunded'; if (/pending|awaiting|incomplete|under_review|new_unpaid|payment_pending/.test(s)) return 'pending'; if (/complet|deliver|shipp|fulfil/.test(s)) return 'completed'; return s || 'pending'; };
const paidOf = (st) => !['pending', 'cancelled', 'failed'].includes(st);

// ---- Salla (docs.salla.dev List Orders: GET /admin/v2/orders, query `page`, response data[] + pagination.totalPages, order.date = {date, timezone}; scope orders.read)
function normSalla(o) {
  const cur = String(o.total && o.total.currency || 'SAR').toUpperCase(), st = mapStatus(o.status && (o.status.slug || o.status.name));
  const pm = clean(o.payment_method, 40).toLowerCase();
  return { id: clean(o.reference_id || o.id, 40), date: inZone(o.date && o.date.date, o.date && o.date.timezone), currency: cur, amount: minor(o.total && o.total.amount, cur), method: COD.test(pm) ? 'cod' : 'online', gateway: pm, status: st, refunded: 0, email: '', paid: paidOf(st), txn: '', platform: 'salla' };
}
async function pullSalla({ token }, deps) {
  const out = [];
  for (let page = 1; page <= 10 && out.length < MAX; page++) {
    const r = await get(deps)(new URL(`https://api.salla.dev/admin/v2/orders?page=${page}&sort_by=id-desc`), { headers: { Authorization: 'Bearer ' + token } });
    check(r, 'STORE_ERROR');
    if (r.status !== 200 || !r.json || !Array.isArray(r.json.data)) throw fail('STORE_ERROR');
    r.json.data.forEach((o) => out.push(normSalla(o)));
    const p = r.json.pagination; if (!p || page >= p.totalPages || !r.json.data.length) break;
  }
  return out.slice(0, MAX);
}

// ---- Zid (docs.zid.sa List of orders: GET /v1/managers/store/orders?payload_type=simple&page&per_page, headers Authorization + X-Manager-Token; response orders[] + total_order_count)
function normZid(o) {
  const cur = String(o.currency_code || 'SAR').toUpperCase(), code = o.order_status && (o.order_status.code || o.order_status.name);
  const st = mapStatus(code), pay = o.payment && o.payment.method || {}, pm = clean((pay.code || '') + ' ' + (pay.name || ''), 60).toLowerCase();
  const total = Number.isFinite(Number(o.order_total)) && o.order_total !== '' ? o.order_total : o.order_total_string;
  return { id: clean(o.code || o.id, 40), date: tm(o.created_at, false), currency: cur, amount: minor(total, cur), method: COD.test(pm) ? 'cod' : 'online', gateway: pm.trim(), status: st, refunded: 0, email: '', paid: paidOf(st), txn: '', platform: 'zid' };
}
const bearer = (t) => (/^bearer\s/i.test(t) ? t : 'Bearer ' + t);
async function pullZid({ token, manager }, deps) {
  const out = [], seen = new Set(); let total = null;
  // The docs show per_page but state no maximum, so never assume a full page: stop on an empty page, a page with nothing new, or when total_order_count is reached.
  for (let page = 1; page <= 20 && out.length < MAX; page++) {
    const r = await get(deps)(new URL(`https://api.zid.sa/v1/managers/store/orders?page=${page}&per_page=50&payload_type=simple`), { headers: { Authorization: bearer(token), 'X-Manager-Token': manager, 'Accept-Language': 'en' } });
    check(r);
    if (r.status !== 200 || !r.json || !Array.isArray(r.json.orders)) throw fail('STORE_ERROR');
    if (page === 1 && Number.isFinite(Number(r.json.total_order_count))) total = Number(r.json.total_order_count);
    let added = 0;
    r.json.orders.forEach((o) => { const k = o.id != null ? o.id : o.code; if (seen.has(k)) return; seen.add(k); out.push(normZid(o)); added++; });
    if (!r.json.orders.length || !added || (total != null && out.length >= Math.min(total, MAX))) break;
  }
  return out.slice(0, MAX);
}

// ---- BigCommerce (v2 orders, X-Auth-Token, limit<=250, page)
function normBc(o) {
  const cur = String(o.currency_code || 'USD').toUpperCase(), st = mapStatus(o.status), pm = clean((o.payment_method || '') + ' ' + (o.payment_provider_id || ''), 60).toLowerCase();
  return { id: clean(o.id, 40), date: tm(o.date_created, false), currency: cur, amount: minor(o.total_inc_tax, cur), method: COD.test(pm) ? 'cod' : 'online', gateway: pm.trim(), status: st, refunded: minor(o.refunded_amount, cur), email: clean(o.billing_address && o.billing_address.email, 120), paid: paidOf(st), txn: '', platform: 'bigcommerce' };
}
async function pullBigCommerce({ storeHash, token }, deps) {
  const out = [];
  for (let page = 1; page <= 5 && out.length < MAX; page++) {
    const r = await get(deps)(new URL(`https://api.bigcommerce.com/stores/${storeHash}/v2/orders?limit=250&page=${page}&sort=date_created:desc`), { headers: { 'X-Auth-Token': token } });
    check(r);
    if (r.status === 204) break;
    if (r.status !== 200 || !Array.isArray(r.json)) throw fail('STORE_ERROR');
    r.json.forEach((o) => out.push(normBc(o)));
    if (r.json.length < 250) break;
  }
  return out.slice(0, MAX);
}

// ---- Wix eCommerce (POST /ecom/v1/orders/search, permission Read Orders). Order.status = INITIALIZED|APPROVED|CANCELED|PENDING|REJECTED; paymentStatus = UNSPECIFIED|NOT_PAID|PAID|PARTIALLY_REFUNDED|FULLY_REFUNDED|PENDING|PARTIALLY_PAID|PENDING_MERCHANT|CANCELED|DECLINED (SDK typings). The response keys (orders[], metadata.cursors.next) follow the SDK/REST naming and are parsed defensively.
function wixStatus(o) {
  const os = String(o.status || '').toUpperCase(), ps = String(o.paymentStatus || '').toUpperCase();
  if (os === 'CANCELED' || os === 'REJECTED' || ps === 'CANCELED') return 'cancelled';
  if (ps === 'DECLINED') return 'failed';
  if (ps === 'FULLY_REFUNDED') return 'refunded';
  if (ps === 'PAID' || ps === 'PARTIALLY_REFUNDED') return 'paid';
  return 'pending';
}
function normWix(o) {
  const cur = String(o.currency || (o.priceSummary && o.priceSummary.total && o.priceSummary.total.currency) || 'USD').toUpperCase();
  const ps = String(o.paymentStatus || '').toUpperCase(), st = wixStatus(o);
  const amount = minor(o.priceSummary && o.priceSummary.total && o.priceSummary.total.amount, cur);
  return { id: clean(o.number || o.id, 40), date: tm(o.createdDate, true), currency: cur, amount, method: 'online', gateway: '', status: st, refunded: /FULLY_REFUNDED/.test(ps) ? amount : 0, email: clean(o.buyerInfo && o.buyerInfo.email, 120), paid: st === 'paid' || st === 'refunded', txn: '', platform: 'wix' };
}
async function pullWix({ token, siteId }, deps) {
  const out = []; let cursor;
  for (let i = 0; i < 5 && out.length < MAX; i++) {
    // With a cursor Wix ignores filter and sort, so only the first request carries the sort.
    const body = JSON.stringify({ search: cursor ? { cursorPaging: { limit: 100, cursor } } : { cursorPaging: { limit: 100 }, sort: [{ fieldName: 'createdDate', order: 'DESC' }] } });
    const r = await get(deps)(new URL('https://www.wixapis.com/ecom/v1/orders/search'), { method: 'POST', body, headers: { Authorization: token, 'wix-site-id': siteId } });
    check(r);
    if (r.status !== 200 || !r.json || !Array.isArray(r.json.orders)) throw fail('STORE_ERROR');
    r.json.orders.forEach((o) => out.push(normWix(o)));
    cursor = r.json.metadata && r.json.metadata.cursors && r.json.metadata.cursors.next || r.json.pagingMetadata && r.json.pagingMetadata.cursors && r.json.pagingMetadata.cursors.next;
    if (!cursor || !r.json.orders.length) break;
  }
  return out.slice(0, MAX);
}

// ---- Magento 2 (GET /rest/V1/orders with searchCriteria; integration access token as Bearer)
function normMagento(o) {
  const cur = String(o.order_currency_code || o.base_currency_code || 'USD').toUpperCase(), st = mapStatus(o.status || o.state);
  const p = o.payment || {}, pm = clean(p.method, 60).toLowerCase();
  return { id: clean(o.increment_id || o.entity_id, 40), date: tm(o.created_at, true), currency: cur, amount: minor(o.grand_total, cur), method: COD.test(pm) ? 'cod' : 'online', gateway: pm, status: st, refunded: minor(o.total_refunded, cur), email: clean(o.customer_email, 120), paid: num(o.total_paid) > 0 || paidOf(st) && st !== 'pending', txn: clean(p.last_trans_id, 80), platform: 'magento' };
}
async function pullMagento({ url, token }, deps) {
  const base = parseStoreUrl(url, { allowHttpLocal: true }), out = [];
  for (let page = 1; page <= 5 && out.length < MAX; page++) {
    const q = `searchCriteria[pageSize]=100&searchCriteria[currentPage]=${page}&searchCriteria[sortOrders][0][field]=created_at&searchCriteria[sortOrders][0][direction]=DESC`;
    const r = await get(deps)(new URL('/rest/V1/orders?' + q, base.origin), { headers: { Authorization: 'Bearer ' + token } });
    check(r, 'NOT_MAGENTO');
    if (r.status !== 200 || !r.json || !Array.isArray(r.json.items)) throw fail('STORE_ERROR');
    r.json.items.forEach((o) => out.push(normMagento(o)));
    if (r.json.items.length < 100) break;
  }
  return out.slice(0, MAX);
}

// ---- PrestaShop webservice (key as Basic username, output_format=JSON, display=full). Currency via /api/currencies.
const prestaStatus = (o, states) => {
  const valid = String(o.valid) === '1', s = states && states[o.current_state];
  if (s) { if (/cancel|ملغ|annul/.test(s.name)) return 'cancelled'; if (/refund|استرد|rembours/.test(s.name)) return 'refunded'; if (/error|fail|declin|خطأ|erreur/.test(s.name)) return 'failed'; return s.paid || valid ? 'paid' : 'pending'; }
  return valid ? 'paid' : 'pending';
};
function normPresta(o, cur, states) {
  const pm = clean((o.payment || '') + ' ' + (o.module || ''), 60).toLowerCase();
  const st = prestaStatus(o, states);
  return { id: clean(o.reference || o.id, 40), date: tm(o.date_add, false), currency: cur, amount: minor(o.total_paid_tax_incl != null ? o.total_paid_tax_incl : o.total_paid, cur), method: COD.test(pm) ? 'cod' : 'online', gateway: pm.trim(), status: st, refunded: 0, email: '', paid: st === 'paid', txn: '', platform: 'prestashop' };
}
async function pullPresta({ url, key }, deps) {
  const base = parseStoreUrl(url, { allowHttpLocal: true }), auth = 'Basic ' + Buffer.from(key + ':').toString('base64'), out = [];
  const cr = await get(deps)(new URL('/api/currencies?output_format=JSON&display=[id,iso_code]', base.origin), { headers: { Authorization: auth } });
  check(cr, 'NOT_PRESTASHOP');
  const cmap = {}; ((cr.json && cr.json.currencies) || []).forEach((c) => { cmap[c.id] = String(c.iso_code || 'XXX').toUpperCase(); });
  // Optional: order states let us tell cancelled / refunded / payment-error orders from genuinely pending ones. Needs GET on order_states; without it we fall back to the `valid` flag.
  const states = {};
  try {
    const sr = await get(deps)(new URL('/api/order_states?output_format=JSON&display=[id,paid,name]', base.origin), { headers: { Authorization: auth } });
    if (sr.status === 200 && sr.json && Array.isArray(sr.json.order_states)) sr.json.order_states.forEach((x) => { states[x.id] = { paid: String(x.paid) === '1', name: String(Array.isArray(x.name) ? x.name.map((n) => n && n.value).join(' ') : x.name || '').toLowerCase() }; });
  } catch (e) { /* optional */ }
  for (let page = 0; page < 5 && out.length < MAX; page++) {
    const r = await get(deps)(new URL(`/api/orders?output_format=JSON&display=full&sort=[id_DESC]&limit=${page * 100},100`, base.origin), { headers: { Authorization: auth } });
    check(r, 'NOT_PRESTASHOP');
    if (r.status !== 200 || !r.json) throw fail('STORE_ERROR');
    const list = Array.isArray(r.json.orders) ? r.json.orders : [];
    list.forEach((o) => out.push(normPresta(o, cmap[o.id_currency] || 'XXX', states)));
    if (list.length < 100) break;
  }
  return out.slice(0, MAX);
}

module.exports = { pullSalla, pullZid, pullBigCommerce, pullWix, pullMagento, pullPresta, normSalla, normZid, normBc, normWix, normMagento, normPresta };
