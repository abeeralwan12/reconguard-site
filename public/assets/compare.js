/* Comparison scorecards + cost crossover. Competitor facts: only what their public comparison pages state; otherwise "not mentioned". */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('cmp')) return;
  var PRICE = 3699;
  var T = function (k, v) { return window.t ? window.t(k, v) : k; };
  var isEn = function () { return window.RG_LANG === 'en' || document.documentElement.lang === 'en'; };
  // level: 3 good for the buyer, 2 partial, 1 weak / not mentioned. val = i18n key of the cell text.
  var TOOLS = [
    { id: 'rg', name: 'ReconGuard', us: true, price: 0 },
    { id: 'a2x', name: 'A2X', price: 29 },
    { id: 'lmb', name: 'Link My Books', price: 17 },
    { id: 'syn', name: 'Synder', price: 19 },
    { id: 'fin', name: 'Finaloop', price: 155 }
  ];
  var N = ['cv_ns', 1];
  var ROWS = [
    { k: 'cr_price', tag: 'price', cells: { rg: ['cv_once', 2], a2x: ['p', 3], lmb: ['p', 3], syn: ['p', 3], fin: ['p', 2] } },
    { k: 'cr_cod', tag: 'cod', cells: { rg: ['cv_cod', 3], a2x: N, lmb: N, syn: N, fin: N } },
    { k: 'cr_mena', tag: 'cod', cells: { rg: ['cv_native', 3], a2x: N, lmb: N, syn: N, fin: N } },
    { k: 'cr_fee', tag: 'fees', cells: { rg: ['cv_fee', 3], a2x: N, lmb: N, syn: N, fin: N } },
    { k: 'cr_data', tag: 'data', cells: { rg: ['cv_yours', 3], a2x: ['cv_theirs', 1], lmb: ['cv_theirs', 1], syn: ['cv_theirs', 1], fin: ['cv_theirs', 1] } },
    { k: 'cr_acc', tag: 'acc', cells: { rg: ['cv_csv', 1], a2x: ['cv_acc', 3], lmb: ['cv_acc', 3], syn: ['cv_acc', 3], fin: ['cv_acc', 3] } },
    { k: 'cr_mkt', tag: 'acc', cells: { rg: ['cv_nomkt', 1], a2x: ['cv_mkt', 3], lmb: ['cv_mkt', 3], syn: ['cv_mkt', 3], fin: N } },
    { k: 'cr_srv', tag: 'data', cells: { rg: ['cv_need', 1], a2x: ['cv_none', 3], lmb: ['cv_none', 3], syn: ['cv_none', 3], fin: ['cv_none', 3] } }
  ];
  var CHIPS = [
    { id: 'all', ar: 'الكل', en: 'All' },
    { id: 'cod', ar: 'الدفع عند الاستلام والبوابات العربية', en: 'COD & regional gateways' },
    { id: 'fees', ar: 'التحقق من الرسوم', en: 'Fee checking' },
    { id: 'price', ar: 'التكلفة', en: 'Cost' },
    { id: 'data', ar: 'مكان البيانات', en: 'Data location' },
    { id: 'acc', ar: 'المحاسبة والأسواق', en: 'Accounting & marketplaces' }
  ];
  var cur = 'all';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function render() {
    var g = $('cmp'); g.textContent = '';
    var h = el('div', 'crow head'); h.appendChild(el('div'));
    TOOLS.forEach(function (t) { h.appendChild(el('div', t.us ? 'us' : '', t.name)); });
    g.appendChild(h);
    ROWS.forEach(function (r) {
      var row = el('div', 'crow' + (cur !== 'all' && r.tag !== cur ? ' hide' : ''));
      row.appendChild(el('div', 'lab', T(r.k)));
      TOOLS.forEach(function (t) {
        var c = r.cells[t.id], cell = el('div', 'cell' + (t.us ? ' us' : ''));
        cell.appendChild(el('span', '', c[0] === 'p' ? T('cv_mo', { p: t.price }) : T(c[0])));
        var lv = el('div', 'lv l' + c[1]); lv.setAttribute('aria-hidden', 'true'); lv.appendChild(el('i')); lv.appendChild(el('i')); lv.appendChild(el('i'));
        cell.appendChild(lv); row.appendChild(cell);
      });
      g.appendChild(row);
    });
    var c = $('chips'); c.textContent = '';
    CHIPS.forEach(function (ch) {
      var b = el('button', '', isEn() ? ch.en : ch.ar); b.type = 'button'; b.setAttribute('aria-pressed', String(cur === ch.id));
      b.addEventListener('click', function () { cur = ch.id; render(); }); c.appendChild(b);
    });
  }
  // crossover: cumulative cost over 60 months
  function cross() {
    var mo = +$('x-mo').value, W = 640, H = 260, L = 62, R = 24, T0 = 14, B = 30, M = 60, max = Math.max(PRICE * 1.15, mo * M);
    $('x-v').textContent = '$' + mo;
    var x = function (i) { return L + (W - L - R) * i / M; }, y = function (v) { return T0 + (H - T0 - B) * (1 - v / max); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (isEn() ? 'Cumulative cost over 5 years' : 'التكلفة التراكمية خلال 5 سنوات') + '">';
    for (var g = 0; g <= 4; g++) { var v = max * g / 4; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="gl"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="ax">$' + Math.round(v).toLocaleString('en-US') + '</text>'; }
    [0, 12, 24, 36, 48, 60].forEach(function (i) { s += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" class="ax">' + (i ? i + (isEn() ? ' mo' : ' ش') : '0') + '</text>'; });
    s += '<path d="M' + x(0) + ' ' + y(PRICE) + 'L' + x(M) + ' ' + y(PRICE) + '" style="fill:none;stroke:var(--gold);stroke-width:3"/>';
    s += '<path d="M' + x(0) + ' ' + y(0) + 'L' + x(M) + ' ' + y(mo * M) + '" class="line2"/>';
    var be = PRICE / mo, vd = $('xverdict');
    if (be <= M) { s += '<circle cx="' + x(be) + '" cy="' + y(PRICE) + '" r="6" class="dot"/>'; vd.textContent = T('x_be', { m: Math.ceil(be) }); vd.className = 'verdict good'; }
    else { vd.textContent = T('x_never'); vd.className = 'verdict bad'; }
    $('xchart').innerHTML = s + '</svg>';
  }
  $('x-mo').addEventListener('input', cross);
  function all() { render(); cross(); }
  document.addEventListener('rg:lang', all);
  all();
})();
