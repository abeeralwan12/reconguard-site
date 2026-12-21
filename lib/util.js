'use strict';
const crypto = require('crypto');

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const randHex = (n = 16) => crypto.randomBytes(n).toString('hex');

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  if (x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

// affiliate code: 3-24 chars, lowercase letters/digits/dash/underscore
function cleanRef(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  return /^[a-z0-9_-]{3,24}$/.test(s) ? s : null;
}

function cleanText(v, max = 120) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim().slice(0, max);
}

const isEmail = (v) => typeof v === 'string' && v.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

// BNB Smart Chain (EVM) address
const isBscWallet = (v) => typeof v === 'string' && /^0x[a-fA-F0-9]{40}$/.test(v.trim());

function envNum(name, def) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && process.env[name] !== '' && process.env[name] != null ? n : def;
}

function config() {
  return {
    commissionPercent: envNum('COMMISSION_PERCENT', 15),
    basis: process.env.COMMISSION_BASIS === 'gross' ? 'gross' : 'seller',
    holdDays: envNum('HOLD_DAYS', 14),
    minPayoutCents: Math.round(envNum('MIN_PAYOUT_USD', 10) * 100),
    priceText: process.env.PRICE_TEXT || '',
    productName: process.env.PRODUCT_NAME || 'ReconGuard Enterprise',
    supportEmail: process.env.SUPPORT_EMAIL || '',
    siteUrl: (process.env.SITE_URL || '').replace(/\/$/, ''),
    whatsapp: String(process.env.WHATSAPP_NUMBER || '').replace(/\D/g, '').slice(0, 15),
    videoUrl: /^https:\/\/[^\s"'<>]+$/.test(process.env.VIDEO_URL || '') ? process.env.VIDEO_URL : '',
    legalEntity: String(process.env.LEGAL_ENTITY || '').replace(/[<>]/g, '').slice(0, 160),
    installOffer: process.env.INSTALL_OFFER === '1',
    leadDiscount: (() => { const n = parseInt(process.env.LEAD_DISCOUNT || '0', 10); return n >= 1 && n <= 90 ? n : 0; })(),
  };
}

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

async function readRaw(req, limit = 256 * 1024) {
  if (typeof req.rawBody === 'string' || Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error('Payload too large'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const raw = typeof req.body === 'string' ? req.body : await readRaw(req, 32 * 1024);
  if (!raw) return {};
  try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : {}; }
  catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}

const clientIp = (req) => String((req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'ip')).split(',')[0].trim();

module.exports = { sha256, randHex, safeEqual, cleanRef, cleanText, isEmail, isBscWallet, config, send, readRaw, readJson, clientIp, envNum };
