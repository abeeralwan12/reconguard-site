/* English for the app pages (affiliate, dashboard, thanks): static text via an innerHTML map, dynamic text via window.t keys. */
(function () {
  var P = '<span class="num"><span data-percent>15</span>%</span>';
  var H = {
    '<span class="num"><span data-percent>15</span>%</span> عمولة على كل بيع': P + ' commission on every sale',
    'سجّل، خذ رابطك، وشارك. كل مشتر يصل عبر رابطك خلال <span class="num">90</span> يوماً يُحتسب لك.': 'Sign up, get your link, share it. Every buyer who arrives through your link within <span class="num">90</span> days counts for you.',
    'العمولة <span class="num"><span data-percent>15</span>%</span> من المبلغ الذي نستلمه فعلاً بعد رسوم Getly. على سعر <span class="num">3,699</span> دولار تقارب <span class="num">$550</span> للبيعة قبل خصم رسوم Getly.': 'The commission is ' + P + ' of the amount we actually receive after Getly fees. At a price of <span class="num">$3,699</span> that is about <span class="num">$550</span> per sale before Getly fees.',
    'تصبح العمولة قابلة للدفع بعد <span class="num" data-hold>14</span> يوماً من الشراء (فترة الاسترداد).': 'A commission becomes payable <span class="num" data-hold>14</span> days after the purchase (the refund window).',
    'الدفع بعملة USDT على شبكة BNB Smart Chain، والحد الأدنى <span class="num">$<span data-minpay>10</span></span>.': 'Paid in USDT on BNB Smart Chain, minimum <span class="num">$<span data-minpay>10</span></span>.',
    'لا تُحتسب عمولة على الاسترداد، ولا على الشراء لنفسك.': 'No commission on refunds or on purchases you make for yourself.',
    'لوحتك تعرض الزيارات والمبيعات والمبلغ المعلّق والمستحق والمدفوع.': 'Your dashboard shows visits, sales, and the pending, payable and paid amounts.',
    '<b>طريقتان للتتبع:</b> رابطنا (يُحاسَب من هذا الموقع، وهو الأدق) أو رابط الإحالة الأصلي في Getly إن كنت مسجلاً هناك. اختر واحداً لكل حملة حتى لا يختلط التتبع.': '<b>Two ways to track:</b> our link (settled from this site, the most accurate) or the native Getly referral link if you are registered there. Pick one per campaign so tracking does not get mixed.',
    'سجّل الآن': 'Sign up now', 'الاسم': 'Name', 'البريد الإلكتروني': 'Email',
    'محفظة USDT على BNB Smart Chain <span class="fine">(اختياري الآن، مطلوبة قبل الدفع)</span>': 'USDT wallet on BNB Smart Chain <span class="fine">(optional now, required before payout)</span>',
    'أوافق على <a href="/terms#affiliate" target="_blank" rel="noopener">شروط برنامج المسوّقين</a>.': 'I agree to the <a href="/terms#affiliate" target="_blank" rel="noopener">affiliate program terms</a>.',
    'أنشئ رابطي': 'Create my link', 'تم إنشاء حسابك': 'Your account is ready',
    '<b>احفظ هذا الآن.</b> مفتاح لوحتك يظهر مرة واحدة ولا يمكن استرجاعه.': '<b>Save this now.</b> Your dashboard key is shown once and cannot be recovered.',
    'رابطك للمشاركة': 'Your share link', 'نسخ': 'Copy', 'رابط لوحتك السرّي': 'Your private dashboard link', 'افتح لوحتي': 'Open my dashboard',
    'دخول لوحة المسوّق': 'Affiliate dashboard sign-in', 'الكود': 'Code', 'المفتاح السرّي': 'Secret key', 'دخول': 'Sign in',
    'مرحباً <span id="nm"></span>': 'Welcome <span id="nm"></span>',
    'محفظة الدفع (USDT — BNB Smart Chain)': 'Payout wallet (USDT — BNB Smart Chain)', 'حفظ': 'Save',
    'تُدفع العمولات المستحقة (الحد الأدنى <span class="num">$<span id="minp"></span></span>) في الأول والخامس عشر من كل شهر تقريباً.': 'Payable commissions (minimum <span class="num">$<span id="minp"></span></span>) are paid around the 1st and 15th of each month.',
    'آخر المبيعات': 'Latest sales', 'التاريخ': 'Date', 'المشتري': 'Buyer', 'الحالة': 'Status', 'العمولة': 'Commission', 'تصبح مستحقة': 'Becomes payable',
    'لا توجد مبيعات بعد. شارك رابطك.': 'No sales yet. Share your link.',
    'تم الدفع. شكراً لك': 'Payment received. Thank you',
    'أرسلت Getly إلى بريدك رابط التنزيل ومفتاح الرخصة. تجدهما أيضاً في حسابك على Getly ضمن مشترياتك.': 'Getly emailed you the download link and your license key. You will also find them in your Getly account under purchases.',
    'نزّل الملف وافتح <b>README_START_HERE</b>.': 'Download the file and open <b>README_START_HERE</b>.',
    'على خادمك، شغّل المثبّت من مجلد <b>09_Server_Deploy</b>.': 'On your server, run the installer from the <b>09_Server_Deploy</b> folder.',
    'افتح اللوحة واتبع تبويب «ربط المتجر والبوابات».': 'Open the dashboard and follow the “Connect store and gateways” tab.',
    'لم يصلك شيء خلال ساعة؟ تفقّد البريد غير المرغوب ثم راسلنا: <a data-support href="#">الدعم</a>.': 'Nothing after an hour? Check your spam folder, then write to us: <a data-support href="#">Support</a>.'
  };
  var EN = {
    af_code: 'Code', af_key: 'Secret key (shown only now)', af_dl: 'Save my details to a file', af_mail_ok: 'We emailed a copy to {e}. Check spam if you do not see it.', af_mail_no: 'We could not email you a copy. Save the details below now, they will not be shown again.',
    copied: 'Copied', copy: 'Copy', d_bad: 'Wrong code or key.', d_saved: 'Saved.', d_wbad: 'The wallet address is not valid.',
    d_k1: 'Visits', d_k2: 'Checkouts started', d_k3: 'Sales', d_k4: 'Pending', d_k5: 'Payable', d_k6: 'Paid',
    st_pending: 'Pending', st_approved: 'Payable', st_paid: 'Paid', st_review: 'Under review', st_reversed: 'Reversed (refund)',
    af_e_NAME_REQUIRED: 'Enter your name.', af_e_EMAIL_INVALID: 'The email is not valid.', af_e_WALLET_INVALID: 'The wallet address is not valid. It starts with 0x and has 42 characters.', af_e_TERMS_REQUIRED: 'You must accept the terms.', af_e_EMAIL_ALREADY_REGISTERED: 'This email is already registered.', af_e_RATE_LIMITED: 'Too many attempts. Try again shortly.', af_e_fail: 'Could not create the account. Try again.', af_e_net: 'Connection failed. Try again.'
  };
  var AR = {
    af_code: 'الكود', af_key: 'المفتاح السري (لا يظهر إلا الآن)', af_dl: 'حفظ بياناتي في ملف', af_mail_ok: 'أرسلنا نسخة إلى {e}. تفقّد البريد غير المرغوب إن لم تجدها.', af_mail_no: 'تعذّر إرسال نسخة بالبريد. احفظ البيانات أدناه الآن فلن تظهر مرة أخرى.',
    copied: 'تم النسخ', copy: 'نسخ', d_bad: 'الكود أو المفتاح غير صحيح.', d_saved: 'تم الحفظ.', d_wbad: 'عنوان المحفظة غير صحيح.',
    d_k1: 'زيارات', d_k2: 'بدء الدفع', d_k3: 'مبيعات', d_k4: 'قيد الانتظار', d_k5: 'مستحقة الدفع', d_k6: 'مدفوعة',
    st_pending: 'قيد الانتظار', st_approved: 'مستحقة', st_paid: 'مدفوعة', st_review: 'قيد المراجعة', st_reversed: 'ملغاة (استرداد)',
    af_e_NAME_REQUIRED: 'اكتب اسمك.', af_e_EMAIL_INVALID: 'البريد الإلكتروني غير صحيح.', af_e_WALLET_INVALID: 'عنوان المحفظة غير صحيح. يبدأ بـ 0x ويتكون من 42 خانة.', af_e_TERMS_REQUIRED: 'يجب الموافقة على الشروط.', af_e_EMAIL_ALREADY_REGISTERED: 'هذا البريد مسجّل مسبقاً.', af_e_RATE_LIMITED: 'محاولات كثيرة. حاول بعد قليل.', af_e_fail: 'تعذّر إنشاء الحساب. حاول مجدداً.', af_e_net: 'تعذّر الاتصال. حاول مجدداً.'
  };
  Object.keys(EN).forEach(function (k) { window.RGI.EN[k] = EN[k]; });
  Object.keys(AR).forEach(function (k) { window.RGI.AR[k] = AR[k]; });
  var SEL = 'h1,h2,h3,p,li,label,button,a,small,th,span,div';
  function apply() {
    var en = (window.RG_LANG === 'en') || document.documentElement.lang === 'en';
    document.querySelectorAll(SEL).forEach(function (el) {
      var key = el.dataset.arh;
      if (key == null) { var cur = el.innerHTML.trim().replace(/=""/g, ''); if (!(cur in H)) return; key = el.dataset.arh = cur; }
      var keep = {}; el.querySelectorAll('[id]').forEach(function (c) { keep[c.id] = c.textContent; });
      el.innerHTML = en ? H[key] : key;
      Object.keys(keep).forEach(function (id) { var c = el.querySelector('#' + id); if (c && !c.children.length) c.textContent = keep[id]; });
    });
  }
  document.addEventListener('rg:lang', apply);
})();
