'use strict';
const { config } = require('../lib/util');
module.exports = (req, res) => {
  const base = config().siteUrl || ('https://' + (req.headers.host || 'localhost'));
  res.statusCode = 200; res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /dashboard\nDisallow: /thanks\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`);
};
