/* Shared: affiliate ref capture (last click wins, 90 days), config, buy button. No dependencies. */
(function () {
  var REF_RE = /^[a-z0-9_-]{3,24}$/, DAYS = 90;
  function getCookie(n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  function setRef(ref) {
    document.cookie = 'rg_ref=' + encodeURIComponent(ref) + ';max-age=' + DAYS * 86400 + ';path=/;SameSite=Lax;Secure';
    try { localStorage.setItem('rg_ref', ref); } catch (e) {}
  }
  function currentRef() {
    var r = getCookie('rg_ref'); if (!r) { try { r = localStorage.getItem('rg_ref') || ''; } catch (e) {} }
    return REF_RE.test(r) ? r : '';
  }
  var q = new URLSearchParams(location.search).get('ref');
  if (q) {
    q = q.trim().toLowerCase();
    if (REF_RE.test(q)) {
      setRef(q);
      var seen = ''; try { seen = sessionStorage.getItem('rg_tracked') || ''; } catch (e) {}
      if (seen !== q) {
        try { sessionStorage.setItem('rg_tracked', q); } catch (e) {}
        fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: q }), keepalive: true }).catch(function () {});
      }
    }
  }
  function ev(e) { try { fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ e: e }), keepalive: true }).catch(function () {}); } catch (x) {} }
  window.RG = { ref: currentRef, ev: ev };
  (function () {
    var feed = document.getElementById('feed'); if (!feed) return;
    document.documentElement.classList.add('js');
    var on = function () { feed.classList.add('on'); };
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { on(); io.disconnect(); } }, { threshold: 0.25 }); io.observe(feed); setTimeout(on, 6000); } else on();
  })();
  if (location.pathname === '/' || location.pathname === '/index') ev('view');
  var D = { ar: { wa_l: 'تواصل عبر واتساب', wa_m: 'مرحباً، أريد الاستفسار عن ReconGuard', vid_h: 'شاهده يعمل في دقيقة', inst_h: 'تفضّل أن نثبّته لك؟', inst_p: 'نجهّز الخادم ونثبّت النظام ونربط متجرك بدلاً عنك. راسلنا لنتفق على التفاصيل والسعر.', inst_b: 'اطلب التثبيت', lead_offer: 'اترك بريدك (وواتساب إن شئت) واحصل على خصم {n}% على النظام الكامل.' },
    en: { wa_l: 'Chat on WhatsApp', wa_m: 'Hello, I have a question about ReconGuard', vid_h: 'See it work in a minute', inst_h: 'Prefer us to install it for you?', inst_p: 'We prepare the server, install the system and connect your store for you. Message us to agree the details and price.', inst_b: 'Request installation', lead_offer: 'Leave your email (and WhatsApp if you like) and get {n}% off the full system.' } };
  if (window.RGI) { Object.keys(D.ar).forEach(function (k) { window.RGI.AR[k] = D.ar[k]; window.RGI.EN[k] = D.en[k]; }); }
  function extras(c) {
    var T = function (k) { return window.t ? window.t(k) : k; };
    var lo = document.getElementById('lead-offer'); if (lo) { if (c.leadDiscount) { lo.textContent = T('lead_offer').replace('{n}', c.leadDiscount); lo.hidden = false; } else lo.hidden = true; }
    var wa = document.getElementById('wa');
    if (c.whatsapp) {
      if (!wa) { wa = document.createElement('a'); wa.id = 'wa'; wa.className = 'wa'; wa.target = '_blank'; wa.rel = 'noopener'; wa.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4V5a1 1 0 0 1 1-1z"/></svg>'; document.body.appendChild(wa); }
      wa.href = 'https://wa.me/' + c.whatsapp + '?text=' + encodeURIComponent(T('wa_m')); wa.setAttribute('aria-label', T('wa_l'));
    }
    var v = document.getElementById('video-sec');
    if (v && c.videoUrl) { v.hidden = false; var f = document.getElementById('video-frame'); if (f && !f.src) f.src = c.videoUrl; }
    var i = document.getElementById('install-sec');
    if (i && c.installOffer) { i.hidden = false; var b = document.getElementById('install-btn'); if (b) b.href = c.whatsapp ? 'https://wa.me/' + c.whatsapp + '?text=' + encodeURIComponent(T('inst_b')) : 'mailto:' + (c.supportEmail || ''); }
    var f2 = document.querySelector('footer .wrap > div'); if (f2 && c.legalEntity && !document.getElementById('ent')) { var s = document.createElement('div'); s.id = 'ent'; s.className = 'fine'; s.textContent = c.legalEntity; f2.appendChild(s); }
  }

  function fill(c) {
    document.querySelectorAll('[data-price]').forEach(function (el) { if (c.priceText) el.textContent = c.priceText; });
    document.querySelectorAll('[data-percent]').forEach(function (el) { el.textContent = c.commissionPercent; });
    document.querySelectorAll('[data-hold]').forEach(function (el) { el.textContent = c.holdDays; });
    document.querySelectorAll('[data-minpay]').forEach(function (el) { el.textContent = c.minPayoutUsd; });
    extras(c);
    document.querySelectorAll('[data-support]').forEach(function (el) { if (c.supportEmail) { el.textContent = c.supportEmail; el.href = 'mailto:' + c.supportEmail; } });
  }
  var CFG = null;
  fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) { CFG = c; fill(c); }).catch(function () {});
  document.addEventListener('rg:lang', function () { if (CFG) fill(CFG); });

  document.querySelectorAll('[data-buy]').forEach(function (btn) {
    var err = document.getElementById('buy-err');
    btn.addEventListener('click', function () {
      btn.disabled = true; if (err) err.textContent = ''; ev('buy_click');
      fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: currentRef() }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (x) {
          if (x.ok && x.j.url) { location.href = x.j.url; return; }
          throw new Error('x');
        })
        .catch(function () { btn.disabled = false; if (err) err.textContent = window.t ? window.t('b_err') : 'Error'; });
    });
  });

})();
