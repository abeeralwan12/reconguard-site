'use strict';
const { getJson, setJson, kv } = require('./store');
const { config } = require('./util');

const DAY = 86400000;

// integer cents, rounded DOWN (never overpay)
function commissionCents(basisCents, percent) {
  const bps = Math.round(Number(percent) * 100);
  const b = Math.max(0, Math.floor(Number(basisCents) || 0));
  return Math.floor((b * bps) / 10000);
}

// Pull a ref code out of a Getly payload (reference "rg:<code>:<nonce>" or metadata.ref)
function extractRef(data) {
  const meta = data && data.metadata;
  if (meta && typeof meta.ref === 'string') return meta.ref;
  const ref = data && data.reference;
  if (typeof ref === 'string') { const m = /^rg:([a-z0-9_-]{3,24}):/.exec(ref); if (m) return m[1]; }
  return null;
}

// Does the payload hint at Getly's own affiliate attribution? (undocumented -> flag for manual review)
function looksLikeGetlyAffiliate(data) {
  const walk = (o, d = 0) => {
    if (!o || typeof o !== 'object' || d > 4) return false;
    return Object.entries(o).some(([k, v]) => (/affiliate|referr(er|al)/i.test(k) && v) || walk(v, d + 1));
  };
  return walk(data);
}

function effectiveStatus(sale, now = Date.now()) {
  if (sale.status === 'pending' && !sale.refundRequested && now >= sale.payableAt) return 'approved';
  return sale.status;
}

async function recordSale({ orderId, code, buyerEmail, totalCents, sellerCents, source, flags = [], now = Date.now() }) {
  const cfg = config();
  const key = `sale:${orderId}`;
  const existing = await getJson(key);
  const aff = code ? await getJson(`aff:${code}`) : null;
  const validCode = aff && aff.status === 'active' ? code : null;

  const f = new Set([...(existing?.flags || []), ...flags]);
  if (code && !validCode) f.add('UNKNOWN_OR_SUSPENDED_REF');
  if (validCode && buyerEmail && aff.email && aff.email.toLowerCase() === String(buyerEmail).toLowerCase()) f.add('SELF_REFERRAL');

  if (existing) {
    // sale.completed is authoritative on amounts; a later event may also fill a missing code
    const upd = { ...existing, flags: [...f] };
    if (source === 'sale.completed' || existing.sellerCents == null) {
      if (totalCents != null) upd.totalCents = totalCents;
      if (sellerCents != null) upd.sellerCents = sellerCents;
    }
    if (!existing.code && validCode) { upd.code = validCode; if (existing.status === 'no_affiliate') upd.status = 'pending'; }
    if (buyerEmail && !existing.buyerEmail) upd.buyerEmail = buyerEmail;
    if (existing.status === 'pending' || existing.status === 'review') upd.baseCommission = recompute(upd, cfg);
    upd.commissionCents = upd.refundedCents ? scaleForRefund(upd) : upd.baseCommission;
    if (upd.status === 'pending' && upd.code && (f.has('SELF_REFERRAL') || f.has('GETLY_AFFILIATE_SUSPECTED'))) upd.status = 'review';
    await setJson(key, upd);
    return { created: false, sale: upd };
  }

  const sale = {
    orderId, code: validCode, buyerEmail: buyerEmail || null,
    totalCents: totalCents ?? null, sellerCents: sellerCents ?? null,
    flags: [...f], source, createdAt: now, payableAt: now + cfg.holdDays * DAY,
    refundRequested: false, refundedCents: 0, status: 'pending', commissionCents: 0, baseCommission: 0,
  };
  sale.baseCommission = validCode ? recompute(sale, cfg) : 0;
  sale.commissionCents = sale.baseCommission;
  if (!validCode) sale.status = 'no_affiliate';
  else if (f.has('SELF_REFERRAL') || f.has('GETLY_AFFILIATE_SUSPECTED')) sale.status = 'review';
  await setJson(key, sale);
  await kv().sadd('sales', orderId);
  return { created: true, sale };
}

function recompute(sale, cfg) {
  const basis = cfg.basis === 'gross' ? sale.totalCents : (sale.sellerCents ?? sale.totalCents);
  return commissionCents(basis, cfg.commissionPercent);
}

function scaleForRefund(sale) {
  if (!sale.totalCents) return 0;
  const left = Math.max(0, 1 - sale.refundedCents / sale.totalCents);
  return Math.floor(sale.baseCommission * left);
}

async function markRefundRequested(orderId) {
  const sale = await getJson(`sale:${orderId}`);
  if (!sale) return null;
  sale.refundRequested = true;
  await setJson(`sale:${orderId}`, sale);
  return sale;
}

async function applyRefund(orderId, amountCents) {
  const sale = await getJson(`sale:${orderId}`);
  if (!sale) return null;
  sale.refundRequested = false;
  sale.refundedCents = Math.min(sale.totalCents ?? Infinity, (sale.refundedCents || 0) + (Number(amountCents) || 0));
  const full = sale.totalCents ? sale.refundedCents >= sale.totalCents : true;
  const prev = sale.commissionCents;
  sale.commissionCents = full ? 0 : scaleForRefund(sale);
  if (sale.status === 'paid') {
    sale.clawbackCents = (sale.clawbackCents || 0) + Math.max(0, prev - sale.commissionCents);
    sale.flags = [...new Set([...(sale.flags || []), 'CLAWBACK_DUE'])];
  } else if (full && sale.status !== 'no_affiliate') sale.status = 'reversed';
  await setJson(`sale:${orderId}`, sale);
  return sale;
}

async function allSales() {
  const ids = await kv().smembers('sales');
  const out = [];
  for (const id of ids) { const s = await getJson(`sale:${id}`); if (s) out.push(s); }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

function summarize(sales, now = Date.now()) {
  const t = { pendingCents: 0, approvedCents: 0, paidCents: 0, reviewCents: 0, reversedCount: 0, count: 0 };
  for (const s of sales) {
    if (!s.code) continue;
    t.count++;
    const st = effectiveStatus(s, now);
    if (st === 'pending') t.pendingCents += s.commissionCents;
    else if (st === 'approved') t.approvedCents += s.commissionCents;
    else if (st === 'paid') t.paidCents += s.commissionCents;
    else if (st === 'review') t.reviewCents += s.commissionCents;
    else if (st === 'reversed') t.reversedCount++;
  }
  return t;
}

module.exports = { commissionCents, extractRef, looksLikeGetlyAffiliate, effectiveStatus, recordSale, markRefundRequested, applyRefund, allSales, summarize };
