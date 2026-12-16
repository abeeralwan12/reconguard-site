/* ReconGuard trial engine. Runs in the browser (user data never leaves the page) and in Node for tests. All money in minor units. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.RGEngine = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  var DEC = { KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3, JPY: 0, KRW: 0 };
  var decimals = function (c) { c = String(c || '').toUpperCase(); return c in DEC ? DEC[c] : 2; };
  var ARDIG = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };

  function parseCsv(text) {
    text = String(text || '').replace(/^﻿/, '');
    var rows = [], row = [], cur = '', q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row); row = []; }
      else cur += ch;
    }
    row.push(cur); if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row);
    if (!rows.length) return { headers: [], rows: [] };
    var headers = rows[0].map(function (h) { return h.trim().toLowerCase().replace(/\s+/g, '_'); });
    return { headers: headers, rows: rows.slice(1).map(function (r) { var o = {}; headers.forEach(function (h, k) { o[h] = (r[k] == null ? '' : r[k]).trim(); }); return o; }) };
  }

  function num(v) {
    if (v == null || v === '') return null;
    var s = String(v).replace(/[٠-٩]/g, function (d) { return ARDIG[d]; }).replace(/[٬,\s]/g, '').replace(/٫/g, '.').replace(/[^\d.\-]/g, '');
    if (s === '' || s === '-' || s === '.') return null;
    var n = Number(s); return isFinite(n) ? n : null;
  }
  function toMinor(v, cur) { var n = num(v); return n == null ? null : Math.round(n * Math.pow(10, decimals(cur))); }
  function ts(v) { if (!v) return null; var t = Date.parse(v); if (!isNaN(t)) return t; var m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(v); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : null; }
  var PAID = /^(paid|completed|complete|delivered|processing|fulfilled|captured|success|succeeded)$/i;
  var isCod = function (m) { return /cod|cash/i.test(String(m || '')); };

  function required(rows, cols, name) {
    if (!rows.length) return name + ': empty file';
    var miss = cols.filter(function (c) { return !(c in rows[0]); });
    return miss.length ? name + ': missing columns ' + miss.join(', ') : null;
  }

  function normOrders(csv) {
    var err = required(csv.rows, ['order_id', 'amount'], 'orders'); if (err) return { error: err };
    return { rows: csv.rows.map(function (r) {
      var cur = (r.currency || 'SAR').toUpperCase();
      return { id: r.order_id, date: ts(r.order_date || r.date), currency: cur, amount: toMinor(r.amount, cur), method: (r.payment_method || r.method || '').toLowerCase(), gateway: (r.gateway || '').toLowerCase(), status: (r.status || 'paid').toLowerCase() };
    }) };
  }

  function addTotal(T, f) { var t = T[f.type] || (T[f.type] = { count: 0, byCurrency: {} }); t.count++; t.byCurrency[f.currency] = (t.byCurrency[f.currency] || 0) + f.amountMinor; }

  /** Full reconciliation: orders (+ settlements and/or COD remittances). */
  function analyze(inp) {
    var findings = [], seen = {}, i, o, s, c;
    var cfg = inp.contracts || { default: { pct: 0, fixed: 0 } }, sla = inp.slaDays == null ? 7 : inp.slaDays;
    var orders = inp.orders || [], byId = {};
    orders.forEach(function (x) { if (x.id in byId) findings.push({ type: 'DUPLICATE_ORDER', orderId: x.id, currency: x.currency, amountMinor: 0, detail: 'Order id appears more than once in orders file' }); else byId[x.id] = x; });
    var dates = [];
    orders.forEach(function (x) { if (x.date) dates.push(x.date); });
    (inp.settlements || []).forEach(function (x) { if (x.date) dates.push(x.date); });
    var asOf = inp.asOf || (dates.length ? Math.max.apply(null, dates) : Date.now());
    var settledIds = {}, setKeys = {};
    (inp.settlements || []).forEach(function (r) {
      var ord = byId[r.orderId]; var cur = r.currency || (ord && ord.currency) || 'SAR';
      if (!ord) { findings.push({ type: 'ORPHAN_SETTLEMENT', orderId: r.orderId, currency: cur, amountMinor: r.net || 0, detail: 'Settlement has no matching order' }); return; }
      var key = r.orderId + '|' + r.gateway;
      if (setKeys[key]) { findings.push({ type: 'DUPLICATE_SETTLEMENT', orderId: r.orderId, currency: cur, amountMinor: r.net || 0, detail: 'Second settlement row for the same order (possible double payout or double entry)' }); return; }
      setKeys[key] = 1; settledIds[r.orderId] = 1;
      var k = cfg.byGateway && cfg.byGateway[r.gateway]; k = k || cfg.default || { pct: 0, fixed: 0 };
      var dec = Math.pow(10, decimals(cur));
      if (r.gross != null && r.fee != null) {
        var exp = Math.round(r.gross * (k.pct / 100)) + Math.round((k.fixed || 0) * dec);
        var tol = Math.max(1, Math.round(exp * 0.01));
        if (cfg.checkFees !== false && (k.pct > 0 || k.fixed > 0) && r.fee - exp > tol) findings.push({ type: 'FEE_OVER', orderId: r.orderId, currency: cur, amountMinor: r.fee - exp, detail: 'Fee ' + r.fee + ' vs expected ' + exp + ' (minor units) for ' + (r.gateway || 'gateway') });
        if (r.net != null && Math.abs((r.gross - r.fee) - r.net) > 1) findings.push({ type: 'NET_MISMATCH', orderId: r.orderId, currency: cur, amountMinor: (r.gross - r.fee) - r.net, detail: 'Net received differs from gross minus fee' });
      }
      if (r.gross != null && ord.amount != null && Math.abs(ord.amount - r.gross) > 1) findings.push({ type: 'AMOUNT_MISMATCH', orderId: r.orderId, currency: cur, amountMinor: ord.amount - r.gross, detail: 'Settlement gross differs from order amount' });
    });
    if (inp.settlements && inp.settlements.length) orders.forEach(function (x) {
      if (isCod(x.method) || !PAID.test(x.status) || settledIds[x.id] || seen[x.id]) return; seen[x.id] = 1;
      var age = x.date ? (asOf - x.date) / 86400000 : 0;
      if (age > sla) findings.push({ type: 'MISSING_SETTLEMENT', orderId: x.id, currency: x.currency, amountMinor: x.amount || 0, detail: 'Paid order with no settlement after ' + Math.floor(age) + ' days (SLA ' + sla + ')' });
    });
    (inp.cod || []).forEach(function (r) {
      var ord = byId[r.orderId]; var cur = (ord && ord.currency) || r.currency || 'SAR';
      var exp = (r.codAmount || 0) - (r.courierFee || 0);
      var rem = r.remitted == null ? 0 : r.remitted;
      var age = r.delivered ? (asOf - r.delivered) / 86400000 : 0;
      if (rem <= 0) { if (age > sla) findings.push({ type: 'COD_UNREMITTED', orderId: r.orderId, currency: cur, amountMinor: exp, detail: (r.courier || 'courier') + ' delivered ' + Math.floor(age) + ' days ago, nothing remitted' }); }
      else if (exp - rem > Math.max(1, Math.round(exp * 0.005))) findings.push({ type: 'COD_SHORTFALL', orderId: r.orderId, currency: cur, amountMinor: exp - rem, detail: (r.courier || 'courier') + ' remitted less than collected minus agreed fee' });
    });
    var totals = {}; findings.forEach(function (f) { addTotal(totals, f); });
    return { findings: findings, totals: totals, stats: { orders: orders.length, settlements: (inp.settlements || []).length, cod: (inp.cod || []).length } };
  }

  function normSettlements(csv, orders) {
    var err = required(csv.rows, ['order_id'], 'settlements'); if (err) return { error: err };
    var cur = {}; (orders || []).forEach(function (o) { cur[o.id] = o.currency; });
    return { rows: csv.rows.map(function (r) {
      var c = (r.currency || cur[r.order_id] || 'SAR').toUpperCase();
      return { orderId: r.order_id, gateway: (r.gateway || '').toLowerCase(), currency: c, gross: toMinor(r.gross, c), fee: toMinor(r.fee, c), net: toMinor(r.net, c), date: ts(r.settled_date || r.date) };
    }) };
  }
  function normCod(csv, orders) {
    var err = required(csv.rows, ['order_id', 'cod_amount'], 'cod'); if (err) return { error: err };
    var cur = {}; (orders || []).forEach(function (o) { cur[o.id] = o.currency; });
    return { rows: csv.rows.map(function (r) {
      var c = (r.currency || cur[r.order_id] || 'SAR').toUpperCase();
      return { orderId: r.order_id, courier: r.courier || '', currency: c, codAmount: toMinor(r.cod_amount, c), remitted: toMinor(r.remitted_amount, c), courierFee: toMinor(r.courier_fee, c) || 0, delivered: ts(r.delivered_date), remittedDate: ts(r.remitted_date) };
    }) };
  }

  /** Store-side scan of orders pulled from a platform (no settlement data yet). */
  function analyzeStore(orders, opt) {
    opt = opt || {}; var out = [], stats = { orders: orders.length, cod: 0, codFailed: 0, refundedMinor: 0, salesMinor: 0 };
    var asOf = opt.asOf || Date.now(), recent = {}, cur = (orders[0] && orders[0].currency) || 'SAR';
    orders.slice().sort(function (a, b) { return (a.date || 0) - (b.date || 0); }).forEach(function (o) {
      var cod = isCod(o.method); if (cod) stats.cod++;
      var st = o.status;
      if (/cancel|fail|return|rto|void/.test(st)) { if (cod) { stats.codFailed++; } }
      else stats.salesMinor += o.amount || 0;
      if (o.refunded) stats.refundedMinor += o.refunded;
      var age = o.date ? (asOf - o.date) / 86400000 : 0;
      if (/pending|on-hold|hold|authorized/.test(st) && age > 7) out.push({ type: 'STUCK_PENDING', orderId: o.id, currency: o.currency, amountMinor: o.amount || 0, detail: 'Pending for ' + Math.floor(age) + ' days' });
      if (/cancel/.test(st) && o.paid) out.push({ type: 'PAID_THEN_CANCELLED', orderId: o.id, currency: o.currency, amountMinor: o.amount || 0, detail: 'Cancelled after payment: confirm a refund was issued and the gateway fee handled' });
      if (!cod && PAID.test(st) && o.paid && !o.txn && o.platform === 'woocommerce') out.push({ type: 'NO_TRANSACTION_ID', orderId: o.id, currency: o.currency, amountMinor: o.amount || 0, detail: 'Paid online order without a gateway transaction id: cannot be matched to a settlement' });
      if (o.email && o.date) { var k = o.email.toLowerCase() + '|' + o.amount; var p = recent[k]; if (p && o.date - p.date < 15 * 60000) out.push({ type: 'DUPLICATE_ORDER_SUSPECT', orderId: o.id, currency: o.currency, amountMinor: o.amount || 0, detail: 'Same customer and amount as order ' + p.id + ' within 15 minutes' }); recent[k] = o; }
    });
    if (orders.length >= 20 && stats.cod / orders.length > 0.2 && stats.codFailed / Math.max(1, stats.cod) > 0.15) out.push({ type: 'COD_FAILURE_RATE', orderId: '-', currency: cur, amountMinor: 0, detail: Math.round(stats.codFailed / stats.cod * 100) + '% of COD orders were cancelled, failed or returned (' + stats.codFailed + ' of ' + stats.cod + ')' });
    if (stats.salesMinor > 0 && stats.refundedMinor / stats.salesMinor > 0.05) out.push({ type: 'HIGH_REFUND_RATE', orderId: '-', currency: cur, amountMinor: stats.refundedMinor, detail: 'Refunds are ' + (stats.refundedMinor / stats.salesMinor * 100).toFixed(1) + '% of sales' });
    var totals = {}; out.forEach(function (f) { addTotal(totals, f); });
    return { findings: out, totals: totals, stats: stats };
  }

  return { parseCsv: parseCsv, num: num, toMinor: toMinor, decimals: decimals, normOrders: normOrders, normSettlements: normSettlements, normCod: normCod, analyze: analyze, analyzeStore: analyzeStore };
});
