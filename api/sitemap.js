'use strict';
const { config } = require('../lib/util');
module.exports = (req, res) => {
  const base = config().siteUrl || ('https://' + (req.headers.host || 'localhost'));
  const pages = ['/', '/try', '/affiliate', '/terms', '/privacy', '/refund'];
  res.statusCode = 200; res.setHeader('Content-Type', 'application/xml; charset=utf-8'); res.setHeader('Cache-Control', 'public, max-age=3600');
  res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + pages.map((p) => `<url><loc>${base}${p === '/' ? '' : p}</loc></url>`).join('') + '</urlset>');
};
