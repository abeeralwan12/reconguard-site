/* AR/EN switch. Arabic is the HTML source; English lives here. data-i18n = text, data-i18n-html = markup, data-i18n-ph = placeholder. */
(function () {
  var EN = {
    // nav / footer
    n_pain: 'The problem', n_how: 'How it works', n_try: 'Try it free', n_gw: 'Gateways', n_cmp: 'Compare', n_faq: 'FAQ', n_aff: 'Affiliates', n_buy: 'Buy now', lang_btn: 'عربي',
    f_copy: '© ReconGuard. All rights reserved.', f_terms: 'Terms', f_priv: 'Privacy', f_refund: 'Refunds', f_support: 'Support',
    // hero
    h_title: 'Your store leaks money every month, and you can\'t see where',
    h_lead: 'Gateway fees above your contract, payouts that never arrived, COD shipments that came back short. ReconGuard matches every order against the bank, the gateway and the courier, and shows the gap in money, with the reason.',
    h_cta1: 'Scan my store free', h_cta2: 'Buy for $3,699',
    t1: 'Your data stays on your server', t2: 'One payment, no subscription', t3: 'One step to connect',
    lg_ok: 'Reached your account', lg_leak: 'Leaked',
    // pain
    p_h: 'Sound familiar?', p_sub: 'Four ways money disappears between "paid" and "in your bank".',
    p1h: 'The orders say one thing, the bank says another', p1p: 'You add up the month\'s sales, compare with what landed in the account, and find a gap you can\'t explain.',
    p2h: 'Fees that don\'t match the contract', p2p: 'The gateway takes 3.4% instead of 2.9%. The difference is tiny per order and adds up silently.',
    p3h: 'The courier remitted less', p3p: 'A 240 COD shipment arrives as 215. Nobody chases the shortfall because manual review is too expensive.',
    p4h: 'A payout was late and nobody asked', p4p: 'Fourteen days pass on a paid order with no money. You notice months later, or never.',
    cost_t: 'Worked example', cost_b: '1% leakage on $180,000 monthly sales = $21,600 a year.', cost_s: 'Try your own numbers in the calculator below.',
    // feed
    fd_h: 'ReconGuard sees what the eye can\'t', fd_sub: 'Every order checked against your contract, the settlement and the courier. This is what the list looks like.',
    fd_title: 'Weekly reconciliation (illustrative example)', fd_note: 'Illustrative numbers, not a real customer.',
    ev1: 'Fee above contract', ev3: 'Settlement never arrived', ev4: 'COD: courier remitted less', ev6: 'Refund not recorded', fd_sum: 'Unexplained gap',
    // one step
    k_one: 'One step from you', s_h: 'Connect your store. We handle the rest.',
    st1h: 'Install once', st1p: 'One command on a small server, once. A step-by-step guide is included.',
    st2h: 'Connect the store', st2p: 'Paste your store address and a read-only key, or upload your files. This is the only task left to you.', st2tag: 'Your step',
    st3h: 'It works', st3p: 'It pulls the orders, reconciles daily against gateway, courier and bank, and puts the gaps in a list sorted by amount.',
    // try teaser
    tr_h: 'See it on your own data before you buy', tr_sub: 'Two ways to run the free scan. Nothing is stored.',
    tr1h: 'Upload your files', tr1p: 'Orders, gateway settlements and COD remittances as CSV. The scan runs in your browser; the files never leave your computer.', tr1b: 'Upload files',
    tr2h: 'Connect your store', tr2p: 'Paste your WooCommerce or Shopify address and a read-only key. We pull recent orders and scan them. Keys are not stored.', tr2b: 'Connect store',
    // screens
    sc_h: 'This is the actual dashboard', sc_sub: 'Screenshots from the trial version with sample data. Everything works the same on your data.',
    tab1: 'Summary', tab2: 'Gateway fees', tab3: 'Cash on delivery', tab4: 'Disputes',
    cap1: 'Summary: how much leaked, of what kind, and the gap between your sales and what reached the bank.', cap2: 'Gateway fees: every transaction charged above your contract.', cap3: 'Cash on delivery: shipments delivered whose money never arrived or arrived short.', cap4: 'Disputes: what was recovered and what needs a claim.',
    // roi
    r_h: 'Analyse: does it pay for itself in your store?', r_sub: 'The four numbers are your assumptions. We promise no result. Move them and watch when the price breaks even.',
    r_orders: 'Orders per month', r_aov: 'Average order value', r_leak: 'Leakage as % of sales (estimate)', r_rec: 'Share of leakage you recover',
    r_note: 'There is no "normal" leakage rate we rely on. Measure your own: run the scan on your data or on a sample.',
    r_rev: 'Annual sales', r_lost: 'Annual leakage (your estimate)', r_year: 'You recover per year', r_pay: 'Price breaks even in', r_net: 'Net after 3 years',
    r_months: 'months', r_over5: 'more than 5 years', r_today: 'Today', r_m: 'mo', r_priceLbl: 'System price', r_beLbl: 'Break-even at',
    r_good: 'With these assumptions the system recovers its price in {m} months. Check your real numbers before buying.',
    r_bad: 'With these assumptions the system does not recover its price within 3 years. If that is your reality, it is not for you right now.',
    // gateways
    g_h: 'Works with the gateways and couriers you already use', g_sub: 'Built for MENA and global payment flows.',
    g1: 'Recognised by name', g1s: 'Built into the unified schema', g2: 'Settlements via CSV or generic webhook', g2s: 'Add their fee contract once', g3: 'Couriers (COD remittances)', g3s: 'Via CSV', g4: 'Stores', g4s: 'Trial pulls WooCommerce and Shopify directly; others by CSV',
    g_note: 'A name in the first group means the system recognises that provider natively. The rest are imported by CSV or a generic signed webhook. We claim no official partnership with any provider.',
    // compare
    c_h: 'An honest comparison with subscription services', c_sub: 'Starting prices come from a 2026 comparison published by Webgility and change often. Check each vendor\'s pricing page.',
    c_pick: 'What matters most to you?',
    cr_price: 'Pricing', cr_cod: 'Cash on delivery (COD)', cr_mena: 'Tabby / Tamara / mada', cr_fee: 'Fees checked against your contract', cr_data: 'Where your data lives', cr_acc: 'QuickBooks / Xero sync', cr_mkt: 'Amazon / eBay / Etsy', cr_srv: 'Needs your own server',
    cv_once: '$3,699 once', cv_mo: 'from {p}/mo', cv_ns: 'not mentioned in their public pages', cv_yes: 'Yes', cv_no: 'No', cv_yours: 'Your server', cv_theirs: 'Their cloud', cv_csv: 'CSV / Excel export only', cv_native: 'Yes, recognised', cv_cod: 'Yes, with agreed courier fee', cv_fee: 'Yes, per gateway contract', cv_acc: 'Yes', cv_mkt: 'Yes', cv_nomkt: 'Not direct', cv_need: 'Yes (VPS + domain)', cv_none: 'No',
    x_h: 'When does paying once become cheaper?', x_pick: 'Your monthly subscription', x_sub: 'Cumulative cost over 5 years.', x_be: 'Cheaper after {m} months', x_never: 'Cheaper only after more than 5 years',
    x_note: 'This is a cost comparison only. Those services focus on accounting sync and are not a direct substitute for COD and regional gateway reconciliation. Where they win, we say so above.',
    // pricing
    b_h: 'One package, everything included', b_li1: 'One payment, no subscription.', b_li2: 'Payment and delivery through Getly: download link and licence key after checkout.', b_li3: 'Licence covers running it on your own servers. Details in the <a href="/terms">terms</a>.', b_buy: 'Buy ReconGuard', b_try: 'Scan my store first', b_ref: 'Refund policy: <a href="/refund">read it here</a>.',
    b_err: 'Could not open checkout. Try again in a moment, and contact us if it repeats.',
    // proof / inside
    pr_h: 'Tested before it was sold', pr1: 'hard tests passed on the database and workflows', pr2: 'checks in a large-store scenario: sales, instalments, COD, fake orders and attack attempts', pr3: 'n8n version it was tested on', pr_note: 'These are our own test results. Your results depend on your data quality.',
    in_h: 'What you receive', in1: '6 ready-to-import n8n workflows', in2: 'PostgreSQL database with four migrations and full tenant isolation', in3: 'Arabic dashboard with four roles: CFO, senior auditor, accountant, viewer', in4: 'One-command server installer with automatic HTTPS', in5: 'Test suites you run yourself, with Telegram notifications', in6: 'Arabic guides for installation and daily use',
    nd_h: 'What you need before buying', nd1: 'A small Linux server (VPS) and a domain you own.', nd2: 'Comfort running one command in a terminal. The guide explains each step.', nd3: 'Order and settlement data as CSV or via the API.', nd_c: 'The system finds the gaps and prepares the evidence. Recovering the money happens between you and the gateway or courier.',
    // faq
    q_h: 'Frequently asked questions',
    q1: 'What if it finds nothing?', a1: 'That is what the free scan is for. Run it on your data before you buy. If there is no leakage, you will know in minutes and save the price.',
    q2: 'Is my data safe?', a2: 'It stays on your server. The free scan runs in your browser (files) or reads orders through your read-only key without storing them.',
    q3: 'I am not technical.', a3: 'Installation is one command and connection is a form. The guide explains every step. If you get stuck, support is by email.',
    q4: 'Does it work with Salla, Zid or Magento?', a4: 'Through CSV export or a signed webhook, yes. Direct order pulling in the free scan is available for WooCommerce and Shopify today.',
    q5: 'How many stores can I connect?', a5: 'Each store is an isolated tenant in the same installation, so you can serve several.',
    q6: 'Updates and support?', a6: 'Email support (<a data-support href="#">Support</a>). Update period is in the <a href="/terms">terms</a>.',
    q7: 'I want to earn by promoting it', a7: 'You get <b class="num">{p}%</b> of every sale through your link. See the <a href="/affiliate">affiliate programme</a>.',
    fin_h: 'Stop guessing. Scan your store.', fin_b: 'The free scan takes a few minutes and costs nothing.',
    sticky_t: '$3,699 — one payment'
  };
  window.RGI = { EN: EN };
  function cur() { try { return localStorage.getItem('rg_lang') || ''; } catch (e) { return ''; } }
  var lang = cur() || 'ar';
  window.RG_LANG = lang;
  var AR = {
    cap1: 'الملخص: كم تسرّب، من أي نوع، وأين الفجوة بين مبيعاتك وما دخل البنك.', cap2: 'رسوم البوابات: كل عملية خُصمت بأعلى من عقدك.', cap3: 'الدفع عند الاستلام: ما حوّلته شركة الشحن مقابل ما كان مستحقاً.', cap4: 'النزاعات والاستردادات: ما يحتاج متابعة ولم يُسجَّل.',
    b_err: 'تعذّر فتح صفحة الدفع. أعد المحاولة بعد لحظات، وإن تكرر الأمر راسلنا.',
    r_months: 'شهراً', r_over5: 'أكثر من 5 سنوات', r_today: 'اليوم', r_m: 'شهراً', r_priceLbl: 'سعر النظام', r_beLbl: 'تعادل بعد',
    r_good: 'بهذه الافتراضات يسترد النظام سعره خلال {m} شهراً. تأكد من أرقامك الحقيقية قبل الشراء.',
    r_bad: 'بهذه الافتراضات لا يسترد النظام سعره خلال 3 سنوات. إن كان هذا واقعك فهو غير مناسب لك الآن.',
    cr_price: 'التسعير', cr_cod: 'الدفع عند الاستلام (COD)', cr_mena: 'تابي / تمارا / مدى', cr_fee: 'فحص الرسوم حسب عقدك', cr_data: 'مكان بياناتك', cr_acc: 'ربط QuickBooks / Xero', cr_mkt: 'Amazon / eBay / Etsy', cr_srv: 'يحتاج خادماً خاصاً بك',
    cv_once: '3,699$ مرة واحدة', cv_mo: 'من {p}$ شهرياً', cv_ns: 'غير مذكور في صفحاتها المعلنة', cv_yes: 'نعم', cv_no: 'لا', cv_yours: 'خادمك', cv_theirs: 'سحابتهم', cv_csv: 'تصدير CSV / Excel فقط', cv_native: 'نعم، معروفة بالاسم', cv_cod: 'نعم، مع أجرة الشحن المتفق عليها', cv_fee: 'نعم، حسب عقد كل بوابة', cv_acc: 'نعم', cv_mkt: 'نعم', cv_nomkt: 'ليس مباشراً', cv_need: 'نعم (VPS ونطاق)', cv_none: 'لا',
    x_be: 'يصبح أرخص بعد {m} شهراً', x_never: 'يصبح أرخص بعد أكثر من 5 سنوات', mo: 'شهراً',
    try_err_URL_INVALID: 'عنوان المتجر غير صحيح.', try_err_HTTPS_REQUIRED: 'العنوان يجب أن يبدأ بـ https.', try_err_PORT_NOT_ALLOWED: 'المنفذ غير مسموح.', try_err_HOST_NOT_ALLOWED: 'هذا العنوان غير مسموح به.', try_err_KEYS_INVALID: 'صيغة المفتاح غير صحيحة.', try_err_STORE_AUTH_FAILED: 'رفض المتجر المفتاح. تأكد من صلاحية القراءة.', try_err_NOT_WOOCOMMERCE: 'لم نجد واجهة WooCommerce على هذا العنوان.', try_err_NOT_SHOPIFY: 'لم نجد متجر Shopify على هذا العنوان.', try_err_USE_MYSHOPIFY_DOMAIN: 'استخدم عنوان المتجر الذي ينتهي بـ myshopify.com.', try_err_RATE_LIMITED: 'محاولات كثيرة. حاول بعد ساعة.', try_err_TIMEOUT: 'انتهت مهلة المتجر.', try_err_REDIRECT_BLOCKED: 'المتجر حوّل الطلب إلى عنوان آخر. استخدم العنوان النهائي.', try_err_RESPONSE_TOO_LARGE: 'الرد كبير جداً.', try_err_other: 'تعذّر سحب الطلبات. تحقق من البيانات وحاول مجدداً.'
  };
  var TEN = {};
  window.RGI.AR = AR;
  window.t = function (k, v) {
    var s = lang === 'en' ? EN[k] : AR[k];
    if (s == null) s = k;
    if (v) Object.keys(v).forEach(function (x) { s = s.replace('{' + x + '}', v[x]); });
    return s;
  };
  function apply() {
    var en = lang === 'en';
    document.documentElement.lang = lang; document.documentElement.dir = en ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-ph]').forEach(function (el) {
      var k = el.dataset.i18n || el.dataset.i18nHtml || el.dataset.i18nPh;
      var isHtml = el.dataset.i18nHtml != null, isPh = el.dataset.i18nPh != null;
      if (el.dataset.ar === undefined) el.dataset.ar = isPh ? (el.getAttribute('placeholder') || '') : (isHtml ? el.innerHTML : el.textContent);
      var val = en ? EN[k] : el.dataset.ar; if (val == null) val = el.dataset.ar;
      if (isPh) el.setAttribute('placeholder', val); else if (isHtml) el.innerHTML = val; else el.textContent = val;
    });
    document.querySelectorAll('[data-title-en]').forEach(function (el) { if (el.dataset.titleAr === undefined) el.dataset.titleAr = document.title; document.title = en ? el.dataset.titleEn : el.dataset.titleAr; });
    var b = document.getElementById('lang'); if (b) b.textContent = en ? 'عربي' : 'EN';
    document.dispatchEvent(new CustomEvent('rg:lang', { detail: lang }));
  }
  window.RGI.apply = apply;
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('lang');
    if (b) b.addEventListener('click', function () { lang = lang === 'en' ? 'ar' : 'en'; window.RG_LANG = lang; try { localStorage.setItem('rg_lang', lang); } catch (e) {} apply(); });
    var q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ar') { lang = q; window.RG_LANG = q; }
    if (lang === 'en') apply(); else { document.documentElement.lang = 'ar'; document.dispatchEvent(new CustomEvent('rg:lang', { detail: 'ar' })); }
  });
})();
