'use strict';
const { getJson, setJson, kv, rateLimit } = require('../lib/store');
const { send, readJson, cleanRef, sha256, safeEqual, isBscWallet, clientIp, config } = require('../lib/util');
const { allSales, effectiveStatus, summarize } = require('../lib/commission');

const maskEmail = (e) => (e ? e.replace(/^(.).*(@.*)$/, '$1***$2') : '');

// GET  -> marketer stats (headers X-Aff-Code, X-Aff-Key)     POST {wallet} -> update payout wallet
module.exports = async (req, res) => {
  try {
    const code = cleanRef(req.headers['x-aff-code']), key = String(req.headers['x-aff-key'] || '');
    if (!(await rateLimit(`as:${clientIp(req)}`, 60, 600))) return send(res, 429, { error: 'RATE_LIMITED' });
    const aff = code && key ? await getJson(`aff:${code}`) : null;
    if (!aff || !safeEqual(sha256(key), aff.keyHash)) return send(res, 401, { error: 'UNAUTHORIZED' });

    if (req.method === 'POST') {
      const b = await readJson(req);
      const wallet = String(b.wallet || '').trim();
      if (!isBscWallet(wallet)) return send(res, 400, { error: 'WALLET_INVALID' });
      aff.wallet = wallet; await setJson(`aff:${code}`, aff);
      return send(res, 200, { ok: true });
    }
    if (req.method !== 'GET') return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });

    const cfg = config();
    const mine = (await allSales()).filter((s) => s.code === code);
    const totals = summarize(mine);
    const clicks = Number(await kv().get(`clicks:${code}`)) || 0;
    const checkouts = Number(await kv().get(`checkouts:${code}`)) || 0;
    send(res, 200, {
      code, name: aff.name, wallet: aff.wallet, status: aff.status,
      percent: cfg.commissionPercent, holdDays: cfg.holdDays, minPayoutUsd: cfg.minPayoutCents / 100,
      clicks, checkouts, sales: totals.count, totals,
      recent: mine.slice(0, 50).map((s) => ({ date: s.createdAt, status: effectiveStatus(s), commissionCents: s.commissionCents, buyer: maskEmail(s.buyerEmail), payableAt: s.payableAt, txHash: s.txHash || null })),
    });
  } catch (e) { send(res, e.status || 500, { error: e.status ? e.message : 'SERVER_ERROR' }); }
};
