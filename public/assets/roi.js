/* ROI analysis: every input is the visitor's own assumption. Pure arithmetic, no external data. */
(function () {
  var PRICE = 3699, t = function (k, v) { return window.t(k, v); };
  var $ = function (id) { return document.getElementById(id); };
  if (!$('roi')) return;
  var fmt = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  function read() { return { orders: +$('i-orders').value, aov: +$('i-aov').value, leak: +$('i-leak').value / 100, rec: +$('i-rec').value / 100 }; }
  function draw(m, cum) {
    var W = 640, H = 260, L = 62, R = 24, T = 14, B = 30, max = Math.max(PRICE * 1.25, cum[36]) || PRICE;
    var x = function (i) { return L + (W - L - R) * i / 36; }, y = function (v) { return T + (H - T - B) * (1 - v / max); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + t('r_h') + '">';
    for (var g = 0; g <= 4; g++) { var v = max * g / 4; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="gl"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="ax">' + fmt(v) + '</text>'; }
    [0, 12, 24, 36].forEach(function (i) { s += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" class="ax">' + (i ? i + ' ' + t('r_m') : t('r_today')) + '</text>'; });
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(PRICE) + '" y2="' + y(PRICE) + '" class="price"/><text x="' + (W - R) + '" y="' + (y(PRICE) - 6) + '" text-anchor="end" class="lbl">سعر النظام ' + fmt(PRICE) + '</text>';
    var d = ''; for (var i = 0; i <= 36; i++) d += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(cum[i]).toFixed(1);
    s += '<path d="' + d + '" class="line"/>';
    if (m.payback && m.payback <= 36) { var px = x(m.payback); s += '<circle cx="' + px + '" cy="' + y(PRICE) + '" r="6" class="dot"/><text x="' + px + '" y="' + (y(PRICE) + 22) + '" text-anchor="middle" class="lbl">تعادل بعد ' + m.payback.toFixed(1) + ' ' + t('r_m') + '</text>'; }
    $('chart').innerHTML = s + '</svg>';
  }
  function calc() {
    var a = read(), month = a.orders * a.aov * a.leak * a.rec, cum = [];
    for (var i = 0; i <= 36; i++) cum.push(month * i);
    var m = { month: month, year: month * 12, payback: month > 0 ? PRICE / month : null, net3: month * 36 - PRICE, gross: a.orders * a.aov * 12 };
    $('o-orders').textContent = a.orders.toLocaleString('en-US'); $('o-aov').textContent = '$' + a.aov; $('o-leak').textContent = (a.leak * 100).toFixed(1) + '%'; $('o-rec').textContent = Math.round(a.rec * 100) + '%';
    $('r-rev').textContent = fmt(m.gross); $('r-lost').textContent = fmt(m.gross * a.leak); $('r-year').textContent = fmt(m.year);
    $('r-pay').textContent = m.payback ? (m.payback > 60 ? t('r_over5') : m.payback.toFixed(1) + ' ' + t('r_m')) : '—';
    $('r-net').textContent = (m.net3 < 0 ? '−' : '') + fmt(Math.abs(m.net3));
    $('r-net').className = 'num ' + (m.net3 < 0 ? 'neg' : 'pos');
    draw(m, cum);
    var v = $('verdict');
    v.textContent = m.net3 < 0 ? t('r_bad') : t('r_good', { m: m.payback ? m.payback.toFixed(1) : '—' });
    v.className = 'verdict ' + (m.net3 < 0 ? 'bad' : 'good');
  }
  ['i-orders', 'i-aov', 'i-leak', 'i-rec'].forEach(function (id) { $(id).addEventListener('input', calc); });
  document.addEventListener('rg:lang', calc);
  calc();
})();
