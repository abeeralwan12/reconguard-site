'use strict';
const { getJson, setJson, kv, rateLimit } = require('../lib/store');
const { send, readJson, safeEqual, clientIp, config, cleanRef, cleanText } = require('../lib/util');
const { allSales, effectiveStatus, summarize } = require('../lib/commission');

module.exports = async (req, res) => {
  try {
    const adminKey = process.env.ADMIN_KEY || '';
    if (adminKey.length < 24) return send(res, 503, { error: 'ADMIN_NOT_CONFIGURED' });
    if (!(await rateLimit(`adm:${clientIp(req)}`, 30, 600))) return send(res, 429, { error: 'RATE_LIMITED' });
    if (!safeEqual(String(req.headers['x-admin-key'] || ''), adminKey)) return send(res, 401, { error: 'UNAUTHORIZED' });
    const cfg = config(), now = Date.now();

    if (req.method === 'GET') {
      const sales = await allSales();
      const codes = await kv().smembers('affs');
      const affs = [];
      for (const c of codes) {
        const a = await getJson(`aff:${c}`); if (!a) continue;
        const mine = sales.filter((s) => s.code === c);
        affs.push({ code: c, name: a.name, email: a.email, wallet: a.wallet, status: a.status, clicks: Number(await kv().get(`clicks:${c}`)) || 0, totals: summarize(mine, now) });
      }
      const days = []; for (let i = 0; i < 30; i++) days.push(new Date(now - i * 864e5).toISOString().slice(0, 10));
      const EV = ['view', 'try_start', 'try_done', 'lead', 'buy_click', 'aff_signup'], funnel = {};
      for (const e of EV) { funnel[e] = 0; for (const d of days) funnel[e] += Number(await kv().get(`ev:${e}:${d}`)) || 0; }
      const leads = [];
      for (const h of (await kv().smembers('leads')).slice(0, 500)) { const l = await getJson(`lead:${h}`); if (l) leads.push(l); }
      leads.sort((x, y) => y.ts - x.ts);
      return send(res, 200, {
        funnel, leads,
        percent: cfg.commissionPercent, minPayoutUsd: cfg.minPayoutCents / 100, affiliates: affs,
        sales: sales.slice(0, 300).map((s) => ({ ...s, effective: effectiveStatus(s, now) })),
      });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
    const b = await readJson(req);

    if (b.action === 'mark_paid') {
      const code = cleanRef(b.code), tx = cleanText(b.txHash, 100);
      if (!code || !tx) return send(res, 400, { error: 'CODE_AND_TX_REQUIRED' });
      const mine = (await allSales()).filter((s) => s.code === code && effectiveStatus(s, now) === 'approved');
      const total = mine.reduce((a, s) => a + s.commissionCents, 0);
      if (!mine.length) return send(res, 400, { error: 'NOTHING_TO_PAY' });
      if (total < cfg.minPayoutCents && b.force !== true) return send(res, 400, { error: 'BELOW_MINIMUM', totalCents: total });
      for (const s of mine) { s.status = 'paid'; s.paidAt = now; s.txHash = tx; await setJson(`sale:${s.orderId}`, s); }
      return send(res, 200, { ok: true, paidCents: total, orders: mine.length });
    }
    if (b.action === 'set_affiliate_status') {
      const code = cleanRef(b.code); const a = code && await getJson(`aff:${code}`);
      if (!a || !['active', 'suspended'].includes(b.status)) return send(res, 400, { error: 'BAD_REQUEST' });
      a.status = b.status; await setJson(`aff:${code}`, a); return send(res, 200, { ok: true });
    }
    if (b.action === 'resolve_review') { // approve or reject a sale flagged for manual review
      const s = await getJson(`sale:${String(b.orderId || '')}`);
      if (!s || s.status !== 'review' || !['approve', 'reject'].includes(b.decision)) return send(res, 400, { error: 'BAD_REQUEST' });
      if (b.decision === 'approve') s.status = 'pending'; else { s.status = 'reversed'; s.commissionCents = 0; }
      s.flags = [...(s.flags || []), 'REVIEWED_' + b.decision.toUpperCase()];
      await setJson(`sale:${s.orderId}`, s); return send(res, 200, { ok: true });
    }
    send(res, 400, { error: 'UNKNOWN_ACTION' });
  } catch (e) { send(res, e.status || 500, { error: e.status ? e.message : 'SERVER_ERROR' }); }
};
