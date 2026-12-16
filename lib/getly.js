'use strict';
const crypto = require('crypto');
const { safeEqual } = require('./util');

const API = 'https://www.getly.store/api/v1';
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

/**
 * Verify a Getly webhook. rawBody MUST be the exact bytes received.
 * V2:  X-Getly-Signature-V2: t=<unix>,v1=<hex hmac(secret, t + "." + rawBody)>  (300s tolerance)
 * Legacy: X-Getly-Signature: sha256=<hex hmac(secret, rawBody)>
 * Returns {ok, reason}
 */
function verifySignature({ rawBody, headers, secret, now = Date.now(), toleranceSec = 300 }) {
  if (!secret) return { ok: false, reason: 'NO_SECRET' };
  const h = (n) => headers[n] || headers[n.toLowerCase()];
  const v2 = h('x-getly-signature-v2');
  if (v2) {
    const parts = Object.fromEntries(String(v2).split(',').map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
    const t = Number(parts.t);
    if (!Number.isFinite(t) || !parts.v1) return { ok: false, reason: 'BAD_V2_FORMAT' };
    if (Math.abs(now / 1000 - t) > toleranceSec) return { ok: false, reason: 'STALE_TIMESTAMP' };
    return safeEqual(hmac(secret, `${parts.t}.${rawBody}`), parts.v1) ? { ok: true, via: 'v2' } : { ok: false, reason: 'BAD_SIGNATURE' };
  }
  const legacy = h('x-getly-signature');
  if (legacy) {
    const given = String(legacy).replace(/^sha256=/, '');
    return safeEqual(hmac(secret, rawBody), given) ? { ok: true, via: 'legacy' } : { ok: false, reason: 'BAD_SIGNATURE' };
  }
  return { ok: false, reason: 'NO_SIGNATURE' };
}

async function createCheckoutLink({ apiKey, productId, reference, metadata, expiresInHours = 24, idempotencyKey, fetchImpl = fetch }) {
  const r = await fetchImpl(`${API}/checkout-links`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ productId, reference: String(reference).slice(0, 200), metadata, expiresInHours }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw Object.assign(new Error('Getly checkout failed'), { status: r.status, detail: j });
  return j; // {id, url, ...}
}

module.exports = { verifySignature, createCheckoutLink, hmac };
