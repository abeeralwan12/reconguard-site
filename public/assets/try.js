/* Free scan page. Upload path runs entirely in the browser; connect path posts keys to /api/try-connect (not stored). XSS-safe: textContent only. */
(function () {
  var EN = {
    lead_h: 'Send me what matters for my store', lead_p: 'Leave your email and we will follow up about your result and how to recover what leaked. Entirely optional.', lead_e: 'Your email', lead_c: 'I agree you may contact me by email or WhatsApp (if I enter my number) about this scan, the system and its offers, and I can ask for my data to be deleted at any time.', lead_ph: 'WhatsApp number (optional)', lead_phbad: 'Enter the WhatsApp number with country code, e.g. +9665XXXXXXXX.', lead_b: 'Send', lead_ok: 'Thank you. We will be in touch.', lead_bad: 'Enter a valid email and tick the consent box.', lead_fail: 'Could not send. Try again later.',
    try_other: 'There is no direct pull for this platform. Export your orders from the store dashboard as CSV and upload them from the “Upload your files” tab.',
    try_salla_help: 'Salla Partners → your app → Access token (scope: orders.read). The token belongs to the store that installed the app.', try_zid_help: 'Zid: create an app with orders.read, then paste the Authorization token and the X-Manager-Token of the store. Paste the token with or without the word Bearer.', try_mag_help: 'Magento: System → Integrations → add an integration with the Sales → Operations → Orders resource, then copy the Access Token. Use the store address.', try_bc_help: 'BigCommerce: Settings → API accounts → create with Orders read-only. The store hash is the code in https://api.bigcommerce.com/stores/HASH/. Scope: store_v2_orders_read_only.', try_wix_help: 'Wix: create an API key with Read Orders permission (Account settings → API keys) and paste your Site ID.', try_ps_help: 'PrestaShop: Advanced Parameters → Webservice → add a key with GET on orders and currencies, and enable the webservice. The key needs GET on orders and currencies, and optionally order_states (to tell cancelled orders from pending).',
    try_err_NOT_MAGENTO: 'No Magento REST API found at this address.', try_err_NOT_PRESTASHOP: 'No PrestaShop webservice found at this address.', try_err_PLATFORM_RATE_LIMITED: 'The platform is rate limiting requests. Try again in a minute.', try_err_PLATFORM_UNSUPPORTED: 'This platform has no direct pull. Use the CSV upload.',
    try_err_URL_INVALID: 'The store address is not valid.', try_err_HTTPS_REQUIRED: 'The address must start with https.', try_err_PORT_NOT_ALLOWED: 'That port is not allowed.', try_err_HOST_NOT_ALLOWED: 'That address is not allowed.', try_err_KEYS_INVALID: 'The key format is not valid.', try_err_STORE_AUTH_FAILED: 'The store rejected the key. Check it has read permission.', try_err_NOT_WOOCOMMERCE: 'No WooCommerce API found at this address.', try_err_NOT_SHOPIFY: 'No Shopify store found at this address.', try_err_USE_MYSHOPIFY_DOMAIN: 'Use the store address that ends with myshopify.com.', try_err_RATE_LIMITED: 'Too many attempts. Try again in an hour.', try_err_TIMEOUT: 'The store timed out.', try_err_REDIRECT_BLOCKED: 'The store redirected to another address. Use the final address.', try_err_RESPONSE_TOO_LARGE: 'The response was too large.', try_err_other: 'Could not pull the orders. Check the details and try again.',
    try_k: 'Free scan', try_h: 'See where your store is losing money', try_sub: 'Pick a method. Results in minutes, and nothing of your data or keys is stored.',
    try_t1: 'Upload your files', try_t2: 'Connect your store', try_u_h: 'The scan runs in your browser',
    try_u_p: 'Files never leave your device. Orders alone are enough for store checks; adding settlements and COD unlocks full matching.',
    try_f_o: 'Orders file (required)', try_f_s: 'Gateway settlements (optional)', try_f_c: 'Courier COD remittances (optional)',
    try_pct: 'Fee rate in your contract %', try_fix: 'Fixed fee per transaction', try_gw: 'Per-gateway contracts (optional)', try_gw_ph: 'tabby=6.5, tamara=6, mada=1.5', try_sla: 'COD remittance deadline (days)',
    try_samp: 'No files right now?', try_dl: 'Download sample files', try_tpl: 'Required columns', try_run: 'Start the scan',
    try_c_h: 'Connect the store and we pull the orders', try_c_p: 'We read the last 500 orders with a read-only key and scan them immediately. The key is used for this request only, never stored or logged. You can delete it from your store afterwards.',
    try_pf: 'Platform', try_url: 'Store address', try_woo_help: 'WooCommerce → Settings → Advanced → REST API → add a key with Read permission only. If your host rejects the key, we retry automatically with the key in the URL (HTTPS only).',
    try_shop_help: 'Shopify → Settings → Apps → Develop apps → an app with read_orders only. The address must end with myshopify.com. Orders older than 60 days need the read_all_orders scope.',
    try_c_opt: 'Optional: add gateway settlements and COD files for full matching (same fields as the upload tab).', try_run2: 'Connect and scan',
    try_r_h: 'Scan result', try_list: 'Details (first 200 items)', try_th1: 'Type', try_th2: 'Order', try_th3: 'Amount', try_th4: 'Reason', try_export: 'Download result CSV', try_buy: 'Get the full system',
    try_limits: 'This is an estimate on the data you provided only. It does not prove you are owed a refund; the final decision is with the gateway or courier. No findings does not mean no leakage if your files are incomplete.',
    try_err_files: 'Choose the orders file first.', try_err_csv: 'Could not read the file: ', try_err_fill: 'Fill in the store address and the key.',
    try_running: 'Scanning…', k_orders: 'Orders scanned', k_find: 'Findings', k_amt: 'Amount at issue', k_set: 'Settlements matched', k_cod: 'COD shipments',
    n_full: 'Full matching ran on orders, settlements and COD.', n_store: 'Store-side checks only. Add settlement and COD files for fee and payout matching.', n_none: 'No findings in the data provided.',
    ty_FEE_OVER: 'Fee above contract', ty_NET_MISMATCH: 'Net does not add up', ty_AMOUNT_MISMATCH: 'Amount differs from order', ty_MISSING_SETTLEMENT: 'No settlement received', ty_DUPLICATE_ORDER: 'Duplicate order id', ty_DUPLICATE_SETTLEMENT: 'Duplicate settlement', ty_ORPHAN_SETTLEMENT: 'Settlement with no order', ty_COD_UNREMITTED: 'COD not remitted', ty_COD_SHORTFALL: 'COD remitted short',
    ty_STUCK_PENDING: 'Stuck pending', ty_PAID_THEN_CANCELLED: 'Paid then cancelled', ty_NO_TRANSACTION_ID: 'Paid without transaction id', ty_DUPLICATE_ORDER_SUSPECT: 'Suspected duplicate order', ty_COD_FAILURE_RATE: 'High COD failure rate', ty_HIGH_REFUND_RATE: 'High refund rate'
  };
  var AR = {
    lead_phbad: 'أدخل رقم واتساب مع رمز الدولة، مثل +9665XXXXXXXX.',
    lead_ok: 'شكراً لك. سنتواصل معك.', lead_bad: 'أدخل بريداً صحيحاً وفعّل خانة الموافقة.', lead_fail: 'تعذّر الإرسال. حاول لاحقاً.',
    try_woo_help: 'WooCommerce ← الإعدادات ← متقدم ← REST API ← أضف مفتاحاً بصلاحية القراءة (Read) فقط. إذا رفضها الاستضافة نعيد المحاولة تلقائياً بإرسال المفتاح في الرابط (HTTPS فقط).', try_shop_help: 'Shopify ← الإعدادات ← التطبيقات ← تطوير تطبيقات ← تطبيق بصلاحية read_orders فقط. يجب أن ينتهي العنوان بـ myshopify.com. الطلبات الأقدم من 60 يوماً تتطلب صلاحية read_all_orders.',
    try_other: 'لا يوجد سحب مباشر لهذه المنصة. صدّر الطلبات من لوحة متجرك بصيغة CSV وارفعها من تبويب «ارفع ملفاتك».',
    try_salla_help: 'سلة (Salla Partners) ← تطبيقك ← Access token بصلاحية orders.read. الرمز يخص المتجر الذي ثبّت التطبيق.', try_zid_help: 'زد: أنشئ تطبيقاً بصلاحية orders.read ثم الصق رمز Authorization ورمز X-Manager-Token للمتجر. الصق الرمز مع كلمة Bearer أو بدونها.', try_mag_help: 'Magento: System ← Integrations ← أضف تكاملاً بصلاحية Sales ← Operations ← Orders ثم انسخ Access Token. استخدم عنوان المتجر.', try_bc_help: 'BigCommerce: Settings ← API accounts ← أنشئ حساباً بصلاحية Orders للقراءة فقط. الـstore hash هو الجزء الموجود في https://api.bigcommerce.com/stores/HASH/. الصلاحية: store_v2_orders_read_only.', try_wix_help: 'Wix: أنشئ API key بصلاحية Read Orders (إعدادات الحساب ← API keys) والصق Site ID.', try_ps_help: 'PrestaShop: Advanced Parameters ← Webservice ← أضف مفتاحاً بصلاحية GET على orders وcurrencies وفعّل الخدمة. يحتاج المفتاح صلاحية GET على orders وcurrencies، واختيارياً order_states (للتمييز بين الملغي والمعلّق).',
    try_err_NOT_MAGENTO: 'لم نجد Magento REST API على هذا العنوان.', try_err_NOT_PRESTASHOP: 'لم نجد webservice لـPrestaShop على هذا العنوان.', try_err_PLATFORM_RATE_LIMITED: 'المنصة تحدّ الطلبات. حاول بعد دقيقة.', try_err_PLATFORM_UNSUPPORTED: 'لا يوجد سحب مباشر لهذه المنصة. استخدم رفع CSV.',
    try_err_other: 'تعذّر سحب الطلبات. تحقق من البيانات وحاول مجدداً.',
    try_err_files: 'اختر ملف الطلبات أولاً.', try_err_csv: 'تعذّرت قراءة الملف: ', try_err_fill: 'أدخل عنوان المتجر والمفتاح.',
    try_running: 'جارٍ الفحص…', k_orders: 'طلبات مفحوصة', k_find: 'ملاحظات', k_amt: 'المبلغ المعنيّ', k_set: 'تسويات مطابَقة', k_cod: 'شحنات COD',
    n_full: 'تمت المطابقة الكاملة للطلبات والتسويات وCOD.', n_store: 'فحوص جهة المتجر فقط. أضف ملفات التسويات وCOD لمطابقة الرسوم والتحويلات.', n_none: 'لا ملاحظات في البيانات المقدّمة.',
    ty_FEE_OVER: 'رسم أعلى من العقد', ty_NET_MISMATCH: 'الصافي لا يطابق الحساب', ty_AMOUNT_MISMATCH: 'مبلغ يخالف الطلب', ty_MISSING_SETTLEMENT: 'تسوية لم تصل', ty_DUPLICATE_ORDER: 'رقم طلب مكرر', ty_DUPLICATE_SETTLEMENT: 'تسوية مكررة', ty_ORPHAN_SETTLEMENT: 'تسوية بلا طلب', ty_COD_UNREMITTED: 'COD لم يُحوَّل', ty_COD_SHORTFALL: 'COD حُوّل ناقصاً',
    ty_STUCK_PENDING: 'طلب معلّق طويلاً', ty_PAID_THEN_CANCELLED: 'مدفوع ثم ملغى', ty_NO_TRANSACTION_ID: 'مدفوع بلا رقم عملية', ty_DUPLICATE_ORDER_SUSPECT: 'طلب مكرر مشتبه', ty_COD_FAILURE_RATE: 'نسبة فشل COD مرتفعة', ty_HIGH_REFUND_RATE: 'نسبة استرداد مرتفعة'
  };
  Object.keys(EN).forEach(function (k) { window.RGI.EN[k] = EN[k]; });
  Object.keys(AR).forEach(function (k) { window.RGI.AR[k] = AR[k]; });
  var E = window.RGEngine, t = function (k, v) { return window.t(k, v); };
  var $ = function (id) { return document.getElementById(id); };
  var last = null;

  function show(which) {
    $('p-upload').hidden = which !== 'upload'; $('p-connect').hidden = which !== 'connect';
    $('tab-upload').setAttribute('aria-pressed', String(which === 'upload')); $('tab-connect').setAttribute('aria-pressed', String(which === 'connect'));
    $('try-err').textContent = '';
  }
  $('tab-upload').onclick = function () { show('upload'); history.replaceState(null, '', '#upload'); };
  $('tab-connect').onclick = function () { show('connect'); history.replaceState(null, '', '#connect'); };
  show(location.hash === '#connect' ? 'connect' : 'upload');

  function readFile(inp) {
    return new Promise(function (res, rej) {
      var f = inp.files && inp.files[0]; if (!f) return res(null);
      if (f.size > 25 * 1024 * 1024) return rej(new Error('> 25MB'));
      var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = function () { rej(new Error('read')); }; r.readAsText(f);
    });
  }
  function contracts() {
    var d = { pct: +$('c-pct').value || 0, fixed: +$('c-fix').value || 0 }, by = {};
    ($('c-gw').value || '').split(/[,;\n]/).forEach(function (p) { var m = p.split('='); if (m.length === 2 && m[0].trim()) { var n = parseFloat(m[1]); if (isFinite(n)) by[m[0].trim().toLowerCase()] = { pct: n, fixed: d.fixed }; } });
    return { default: d, byGateway: by };
  }
  function fmt(minor, cur) { var d = E.decimals(cur), v = minor / Math.pow(10, d); return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' ' + cur; }
  function err(m) { $('try-err').textContent = m; $('out').hidden = true; }

  function render(res, mode) {
    $('out').hidden = false; $('try-err').textContent = '';
    var tot = {}; res.findings.forEach(function (f) { if (f.amountMinor) tot[f.currency] = (tot[f.currency] || 0) + Math.abs(f.amountMinor); });
    var k = $('kpis'); k.textContent = '';
    function kpi(l, v) { var d = document.createElement('div'); var s = document.createElement('small'); s.textContent = l; var b = document.createElement('b'); b.className = 'num'; b.textContent = v; d.appendChild(s); d.appendChild(b); k.appendChild(d); }
    kpi(t('k_orders'), String(res.stats.orders)); kpi(t('k_find'), String(res.findings.length));
    var amt = Object.keys(tot).map(function (c) { return fmt(tot[c], c); }).join(' · ') || '—'; kpi(t('k_amt'), amt);
    if (mode === 'full') { kpi(t('k_set'), String(res.stats.settlements || 0)); kpi(t('k_cod'), String(res.stats.cod || 0)); }
    $('note').textContent = res.findings.length ? t(mode === 'full' ? 'n_full' : 'n_store') : t('n_none');
    var bt = $('byType'); bt.textContent = '';
    Object.keys(res.totals || {}).forEach(function (ty) {
      var o = res.totals[ty], p = document.createElement('span'); p.className = 'pill';
      p.textContent = t('ty_' + ty) + ' · ' + o.count; bt.appendChild(p); bt.appendChild(document.createTextNode(' '));
    });
    var tb = $('tbl').querySelector('tbody'); tb.textContent = '';
    res.findings.slice(0, 200).forEach(function (f) {
      var tr = document.createElement('tr');
      [t('ty_' + f.type), f.orderId == null ? '' : String(f.orderId), f.amountMinor ? fmt(f.amountMinor, f.currency) : '—', f.detail || ''].forEach(function (x, i) { var td = document.createElement('td'); td.textContent = x; if (i === 2) td.className = 'num'; tr.appendChild(td); });
      tb.appendChild(tr);
    });
    $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.addEventListener('rg:lang', function () { if (last) render(last.res, last.mode); });

  function run(orders, setText, codText) {
    var settlements = null, cod = null;
    if (setText) { var s = E.normSettlements(E.parseCsv(setText), orders); if (s.error) throw new Error(s.error); settlements = s.rows; }
    if (codText) { var c = E.normCod(E.parseCsv(codText), orders); if (c.error) throw new Error(c.error); cod = c.rows; }
    var store = E.analyzeStore(orders, {});
    if (!settlements && !cod) return { res: store, mode: 'store' };
    var full = E.analyze({ orders: orders, settlements: settlements || [], cod: cod || [], slaDays: +$('c-sla').value || 7, contracts: contracts() });
    var merged = { findings: full.findings.concat(store.findings), totals: {}, stats: full.stats };
    merged.findings.forEach(function (f) { var o = merged.totals[f.type] || (merged.totals[f.type] = { count: 0 }); o.count++; });
    return { res: merged, mode: 'full' };
  }
  function done(r) { last = r; render(r.res, r.mode); if (window.RG) RG.ev('try_done'); }
  function busy(b, on) { b.disabled = on; }

  $('run-up').onclick = function () {
    if (window.RG) RG.ev('try_start');
    var b = $('run-up'); busy(b, true);
    Promise.all([readFile($('f-orders')), readFile($('f-set')), readFile($('f-cod'))]).then(function (x) {
      if (!x[0]) return err(t('try_err_files'));
      var o = E.normOrders(E.parseCsv(x[0])); if (o.error) return err(t('try_err_csv') + o.error);
      try { done(run(o.rows, x[1], x[2])); } catch (e) { err(t('try_err_csv') + e.message); }
    }).catch(function (e) { err(t('try_err_csv') + e.message); }).then(function () { busy(b, false); });
  };

  var PLAT = {
    woocommerce: { url: 1, f: [['key', 'Consumer key', 'ck_...'], ['secret', 'Consumer secret', 'cs_...']], help: 'try_woo_help' },
    shopify: { url: 1, f: [['token', 'Admin API access token', 'shpat_...']], help: 'try_shop_help' },
    salla: { url: 0, f: [['token', 'Access token', '']], help: 'try_salla_help' },
    zid: { url: 0, f: [['token', 'Authorization token', ''], ['manager', 'X-Manager-Token', '']], help: 'try_zid_help' },
    magento: { url: 1, f: [['token', 'Integration access token', '']], help: 'try_mag_help' },
    bigcommerce: { url: 0, f: [['storeHash', 'Store hash', 'abc123'], ['token', 'API access token', '']], help: 'try_bc_help' },
    wix: { url: 0, f: [['siteId', 'Site ID', '00000000-0000-0000-0000-000000000000'], ['token', 'API key', '']], help: 'try_wix_help' },
    prestashop: { url: 1, f: [['key', 'Webservice key', '']], help: 'try_ps_help' },
    other: { url: 0, f: [], help: null }
  };
  function drawFields() {
    var p = PLAT[$('pf').value], d = $('dyn'); d.textContent = '';
    $("u-wrap").hidden = !p.url;
    p.f.forEach(function (f) {
      var w = document.createElement('div'), l = document.createElement('label'), i = document.createElement('input');
      l.textContent = f[1]; l.htmlFor = 'f_' + f[0]; i.id = 'f_' + f[0]; i.type = 'password'; i.dir = 'ltr'; i.placeholder = f[2]; i.autocomplete = 'off'; i.setAttribute('data-k', f[0]);
      w.appendChild(l); w.appendChild(i); d.appendChild(w);
    });
    $('help').textContent = p.help ? t(p.help) : '';
    $('other-note').hidden = $('pf').value !== 'other'; $('run-co').hidden = $('pf').value === 'other';
  }
  $('pf').onchange = drawFields; drawFields();
  document.addEventListener('rg:lang', function () { $('help').textContent = PLAT[$('pf').value].help ? t(PLAT[$('pf').value].help) : ''; });

  $('run-co').onclick = function () {
    if (window.RG) RG.ev('try_start');
    var b = $('run-co'), pf = $('pf').value, p = PLAT[pf], body = { platform: pf }, ok = true;
    if (p.url) { body.url = $('u').value.trim(); if (!body.url) ok = false; }
    document.querySelectorAll('#dyn input').forEach(function (i) { body[i.getAttribute('data-k')] = i.value.trim(); if (!i.value.trim()) ok = false; });
    if (!ok) return err(t('try_err_fill'));
    busy(b, true); var old = b.textContent; b.textContent = t('try_running'); $('try-err').textContent = '';
    Promise.all([fetch('/api/try-connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }), readFile($('f-set')), readFile($('f-cod'))])
      .then(function (x) {
        if (!x[0].ok) { var c = x[0].j && x[0].j.error; var m = window.RGI[window.RG_LANG === 'en' ? 'EN' : 'AR']['try_err_' + c]; return err(m || t('try_err_other')); }
        try { done(run(x[0].j.orders, x[1], x[2])); } catch (e) { err(t('try_err_csv') + e.message); }
      }).catch(function () { err(t('try_err_other')); })
      .then(function () { busy(b, false); b.textContent = old; document.querySelectorAll('#dyn input').forEach(function (i) { i.value = ''; }); });
  };

  $('lead-go').onclick = function () {
    var email = $('lead-email').value.trim(), phone = $('lead-phone').value.trim(), m = $('lead-msg');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !$('lead-ok').checked) { m.textContent = t('lead_bad'); return; }
    var dg = phone.replace(/\D/g, '');
    if (phone && (!/^\+?[0-9 ()\-]{8,25}$/.test(phone) || dg.length < 8 || dg.length > 15)) { m.textContent = t('lead_phbad'); return; }
    fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, phone: phone, consent: true, source: 'scan', lang: window.RG_LANG === 'en' ? 'en' : 'ar' }) })
      .then(function (r) { m.textContent = t(r.ok ? 'lead_ok' : 'lead_fail'); if (r.ok) { $('lead-email').value = ''; $('lead-phone').value = ''; } }).catch(function () { m.textContent = t('lead_fail'); });
  };

  function download(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function q(x) { x = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; }
  $('dl-res').onclick = function () { if (!last) return; download('reconguard-scan.csv', 'type,order,currency,amount_minor,detail\n' + last.res.findings.map(function (f) { return [f.type, f.orderId, f.currency, f.amountMinor, f.detail].map(q).join(','); }).join('\n')); };
  $('dl-tpl').onclick = function (e) { e.preventDefault(); download('columns.csv', 'orders: order_id,order_date,amount,currency,payment_method,gateway,status\nsettlements: order_id,gateway,gross,fee,net,settled_date\ncod: order_id,courier,cod_amount,remitted_amount,courier_fee,delivered_date,remitted_date\n'); };
  $('dl-sample').onclick = function (e) {
    e.preventDefault();
    download('orders.csv', 'order_id,order_date,amount,currency,payment_method,gateway,status\n1001,2026-10-01,500,SAR,card,stripe,completed\n1002,2026-10-02,240,SAR,card,tabby,completed\n1003,2026-10-03,300,SAR,cod,,completed\n1004,2026-10-03,965,SAR,card,stripe,completed\n');
    setTimeout(function () { download('settlements.csv', 'order_id,gateway,gross,fee,net,settled_date\n1001,stripe,500,14.50,485.50,2026-10-04\n1002,tabby,240,19.50,220.50,2026-10-05\n'); }, 300);
    setTimeout(function () { download('cod.csv', 'order_id,courier,cod_amount,remitted_amount,courier_fee,delivered_date,remitted_date\n1003,smsa,300,275,0,2026-10-05,2026-10-06\n'); }, 600);
  };
})();
