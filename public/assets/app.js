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
  window.RG = { ref: currentRef };

  function fill(c) {
    document.querySelectorAll('[data-price]').forEach(function (el) { if (c.priceText) el.textContent = c.priceText; });
    document.querySelectorAll('[data-percent]').forEach(function (el) { el.textContent = c.commissionPercent; });
    document.querySelectorAll('[data-hold]').forEach(function (el) { el.textContent = c.holdDays; });
    document.querySelectorAll('[data-minpay]').forEach(function (el) { el.textContent = c.minPayoutUsd; });
    document.querySelectorAll('[data-support]').forEach(function (el) { if (c.supportEmail) { el.textContent = c.supportEmail; el.href = 'mailto:' + c.supportEmail; } });
  }
  var CFG = null;
  fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) { CFG = c; fill(c); }).catch(function () {});
  document.addEventListener('rg:lang', function () { if (CFG) fill(CFG); });

  document.querySelectorAll('[data-buy]').forEach(function (btn) {
    var err = document.getElementById('buy-err');
    btn.addEventListener('click', function () {
      btn.disabled = true; if (err) err.textContent = '';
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
