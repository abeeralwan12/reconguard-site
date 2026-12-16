'use strict';
const { kv } = require('../lib/store');
const { send, readRaw } = require('../lib/util');
const { verifySignature } = require('../lib/getly');
const C = require('../lib/commission');

const sum = (items, k) => (Array.isArray(items) ? items.reduce((a, i) => a + (Number(i[k]) || 0), 0) : null);

async function handle(evt) {
  const d = evt.data || {};
  const flags = C.looksLikeGetlyAffiliate(d) ? ['GETLY_AFFILIATE_SUSPECTED'] : [];
  switch (evt.event) {
    case 'sale.completed':
      return C.recordSale({
        orderId: d.orderId, code: C.extractRef(d), buyerEmail: d.buyerEmail,
        totalCents: Number.isFinite(Number(d.total)) ? Number(d.total) : sum(d.items, 'price'),
        sellerCents: sum(d.items, 'sellerAmount'), source: 'sale.completed', flags,
      });
    case 'checkout_link.completed':
      return C.recordSale({ orderId: d.orderId, code: C.extractRef(d), totalCents: Number(d.amountCents) || null, sellerCents: null, source: 'checkout_link.completed', flags });
    case 'refund.created': return C.markRefundRequested(d.orderId);
    case 'order.refunded': return C.applyRefund(d.orderId, d.amountCents);
    default: return null; // unknown events are acknowledged and ignored
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  let raw;
  try { raw = await readRaw(req); } catch (e) { return send(res, e.status || 400, { error: 'BAD_BODY' }); }
  const v = verifySignature({ rawBody: raw, headers: req.headers, secret: process.env.GETLY_WEBHOOK_SECRET });
  if (!v.ok) return send(res, 401, { error: 'INVALID_SIGNATURE', reason: v.reason });
  let evt;
  try { evt = JSON.parse(raw); } catch { return send(res, 400, { error: 'INVALID_JSON' }); }
  if (!evt || typeof evt.event !== 'string' || !evt.data || (evt.data.orderId == null && evt.event !== 'ping')) return send(res, 200, { ok: true, ignored: true });
  try {
    // handlers are idempotent per orderId; deliveryId dedupe only avoids needless work
    if (evt.deliveryId && !(await kv().setnx(`dlv:${evt.deliveryId}`, '1'))) return send(res, 200, { ok: true, duplicate: true });
    await handle(evt);
    send(res, 200, { ok: true });
  } catch (e) {
    if (evt.deliveryId) await kv().del(`dlv:${evt.deliveryId}`).catch(() => {});
    send(res, 500, { error: 'PROCESSING_FAILED' }); // non-2xx -> Getly retries
  }
};
module.exports.config = { api: { bodyParser: false } };
