(function () {
  var tabs = document.querySelectorAll('[data-shot]'), img = document.getElementById('shot'), cap = document.getElementById('shot-cap');
  if (!img) return;
  var key = 'cap1';
  function setCap() { cap.removeAttribute('data-i18n'); cap.textContent = window.t(key); img.alt = cap.textContent; }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tabs.forEach(function (x) { x.setAttribute('aria-selected', 'false'); }); t.setAttribute('aria-selected', 'true');
      img.src = '/assets/img/' + t.dataset.shot + '.webp'; key = t.dataset.cap; setCap();
    });
  });
  document.addEventListener('rg:lang', setCap);
})();
