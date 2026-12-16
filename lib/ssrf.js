'use strict';
// SSRF guard for fetching a customer-supplied store URL. https only, public IPs only, re-checked at connect time (anti DNS-rebinding), no redirects.
const dns = require('dns');
const net = require('net');
const https = require('https');
const http = require('http');

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224 || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    if (x === '::' || x === '::1') return true;
    const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x); if (m) return isPrivateIp(m[1]);
    return /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || x.startsWith('ff');
  }
  return true;
}

function parseStoreUrl(input, { allowHttpLocal = false } = {}) {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(input) ? input : 'https://' + input); } catch { throw Object.assign(new Error('URL_INVALID'), { code: 'URL_INVALID' }); }
  const local = allowHttpLocal && process.env.RG_TEST_ALLOW_LOCAL === '1';
  if (!(u.protocol === 'https:' || (local && u.protocol === 'http:'))) throw Object.assign(new Error('HTTPS_REQUIRED'), { code: 'HTTPS_REQUIRED' });
  if (u.username || u.password) throw Object.assign(new Error('URL_INVALID'), { code: 'URL_INVALID' });
  if (!local && u.port && u.port !== '443') throw Object.assign(new Error('PORT_NOT_ALLOWED'), { code: 'PORT_NOT_ALLOWED' });
  const host = u.hostname.toLowerCase();
  if (!local && (net.isIP(host) || !host.includes('.') || /\.(local|internal|localhost|lan|home)$/.test(host))) throw Object.assign(new Error('HOST_NOT_ALLOWED'), { code: 'HOST_NOT_ALLOWED' });
  return u;
}

// dns lookup that refuses non-public addresses (used by https.request, so it also runs for the real connection)
function safeLookup(hostname, opts, cb) {
  dns.lookup(hostname, { all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (process.env.RG_TEST_ALLOW_LOCAL !== '1' && (!addrs.length || addrs.some((a) => isPrivateIp(a.address)))) return cb(Object.assign(new Error('HOST_NOT_ALLOWED'), { code: 'HOST_NOT_ALLOWED' }));
    const a = addrs[0];
    if (opts && opts.all) return cb(null, addrs);
    cb(null, a.address, a.family);
  });
}

function getJson(url, { headers = {}, timeoutMs = 10000, maxBytes = 4 * 1024 * 1024, method = 'GET', body = null } = {}) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'http:' ? http : https;
    const req = lib.request({ protocol: url.protocol, hostname: url.hostname, port: url.port || undefined, path: url.pathname + url.search, method, headers: { Accept: 'application/json', 'User-Agent': 'ReconGuard-Trial/1.0', ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {}), ...headers }, lookup: safeLookup, timeout: timeoutMs }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400) { res.resume(); return reject(Object.assign(new Error('REDIRECT_BLOCKED'), { code: 'REDIRECT_BLOCKED' })); }
      let size = 0; const chunks = [];
      res.on('data', (c) => { size += c.length; if (size > maxBytes) { req.destroy(Object.assign(new Error('RESPONSE_TOO_LARGE'), { code: 'RESPONSE_TOO_LARGE' })); } else chunks.push(c); });
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null; try { json = JSON.parse(text); } catch {}
        resolve({ status: res.statusCode, json, headers: res.headers });
      });
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' })));
    req.on('error', (e) => reject(e.code ? e : Object.assign(new Error('NETWORK_ERROR'), { code: 'NETWORK_ERROR' })));
    req.end(body || undefined);
  });
}

module.exports = { isPrivateIp, parseStoreUrl, getJson, safeLookup };
