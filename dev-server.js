'use strict';
// Local preview: node dev-server.js  (http://localhost:3000). In-memory storage unless KV_* set. Not used on Vercel.
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/sitemap.xml') u.pathname = '/api/sitemap'; if (u.pathname === '/robots.txt') u.pathname = '/api/robots';
  if (u.pathname.startsWith('/api/')) {
    const name = path.basename(u.pathname).replace(/[^a-z-]/g, '');
    const f = path.join(__dirname, 'api', name + '.js');
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('{}'); }
    const h = require(f);
    if (!(h.config && h.config.api && h.config.api.bodyParser === false)) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const t = Buffer.concat(chunks).toString(); try { req.body = t ? JSON.parse(t) : {}; } catch { req.body = t; }
    }
    res.status = (c) => { res.statusCode = c; return res; };
    return h(req, res);
  }
  if (u.pathname === '/sitemap.xml') u.pathname = '/api/sitemap'; if (u.pathname === '/robots.txt') u.pathname = '/api/robots';
  let p = u.pathname === '/' ? '/index' : u.pathname;
  let file = path.join(__dirname, 'public', p);
  if (!path.extname(file)) file += '.html';
  if (!file.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('http://localhost:' + PORT));
