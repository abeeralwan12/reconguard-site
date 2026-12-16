'use strict';
// Tiny KV layer: Upstash Redis REST when KV_REST_API_URL/TOKEN exist, otherwise in-memory (dev/tests only).
const mem = { kv: new Map(), sets: new Map(), exp: new Map() };

function alive(k) {
  const e = mem.exp.get(k);
  if (e && e < Date.now()) { mem.kv.delete(k); mem.exp.delete(k); return false; }
  return true;
}

const memory = {
  async get(k) { return alive(k) && mem.kv.has(k) ? mem.kv.get(k) : null; },
  async set(k, v) { mem.kv.set(k, String(v)); mem.exp.delete(k); return 'OK'; },
  async setnx(k, v) { if (alive(k) && mem.kv.has(k)) return 0; mem.kv.set(k, String(v)); return 1; },
  async incr(k) { const n = (Number(await this.get(k)) || 0) + 1; mem.kv.set(k, String(n)); return n; },
  async expire(k, s) { mem.exp.set(k, Date.now() + s * 1000); return 1; },
  async sadd(k, m) { const s = mem.sets.get(k) || new Set(); const had = s.has(m); s.add(m); mem.sets.set(k, s); return had ? 0 : 1; },
  async smembers(k) { return [...(mem.sets.get(k) || [])]; },
  async del(k) { mem.kv.delete(k); return 1; },
  _reset() { mem.kv.clear(); mem.sets.clear(); mem.exp.clear(); },
};

function upstash(url, token) {
  const cmd = async (...args) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error('KV error: ' + (j.error || r.status));
    return j.result;
  };
  return {
    get: (k) => cmd('GET', k),
    set: (k, v) => cmd('SET', k, String(v)),
    setnx: (k, v) => cmd('SETNX', k, String(v)),
    incr: (k) => cmd('INCR', k),
    expire: (k, s) => cmd('EXPIRE', k, s),
    sadd: (k, m) => cmd('SADD', k, m),
    smembers: (k) => cmd('SMEMBERS', k),
    del: (k) => cmd('DEL', k),
  };
}

function kv() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? upstash(url, token) : memory;
}

const getJson = async (k) => { const v = await kv().get(k); if (!v) return null; try { return JSON.parse(v); } catch { return null; } };
const setJson = (k, o) => kv().set(k, JSON.stringify(o));

// fixed-window rate limit; returns true when allowed
async function rateLimit(key, max, windowSec) {
  const db = kv();
  const k = `rl:${key}`;
  const n = await db.incr(k);
  if (n === 1) await db.expire(k, windowSec);
  return n <= max;
}

module.exports = { kv, getJson, setJson, rateLimit, _mem: memory };
