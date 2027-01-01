/* ============================================================
   العدّاد التنازلي في كارت القفل اللي جوه الصفحات
   (نفس عدّاد lock.html — نفس الشكل ونفس الإخفاء عن قارئ الشاشة)
   بيقرا الميعاد من آخر إعداد محفوظ على الجهاز، ولو مفيش يستخدم الافتراضي.
   ============================================================ */
(function () {
  'use strict';
  var DEFAULT_UNTIL = '2027-01-09T00:00:00+02:00';
  var el = document.getElementById('khl-left');
  if (!el) return;

  var until = DEFAULT_UNTIL;
  try {
    var c = JSON.parse(localStorage.getItem('khors.lockcfg.v1') || 'null');
    if (c && c.until && Date.parse(c.until)) until = c.until;
  } catch (e) {}

  var t = Date.parse(until);
  if (!t) return;

  function arNum(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function arUnit(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return arNum(String(n)) + ' ' + few;
    return arNum(String(n)) + ' ' + many;
  }
  function arDur(ms) {
    var m = Math.floor(ms / 60000);
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    var parts = [];
    if (d > 0) parts.push(arUnit(d, 'يوم', 'يومين', 'أيام', 'يوم'));
    if (h > 0) parts.push(arUnit(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'));
    if (mi > 0) parts.push(arUnit(mi, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'));
    return parts.length ? parts.join(' و') : 'أقل من دقيقة';
  }
  function paint() {
    var ms = t - Date.now();
    el.textContent = ms > 0 ? 'فاضل ' + arDur(ms) : '';
  }
  paint();
  setInterval(paint, 20000);

  /* سطر نسخة البناء تحت سطر الكنيسة — نفس اللي في lock.html */
  try {
    var b = (window.KHORS_CONFIG && window.KHORS_CONFIG.build) || '';
    var who = document.querySelector('#khlk .who');
    if (b && who && !document.querySelector('#khlk .ver')) {
      var ver = document.createElement('p');
      ver.className = 'ver';
      ver.innerHTML = 'نسخة الموقع <bdi dir="ltr">' + b.replace(/[<>&]/g, '') + '</bdi>';
      who.parentNode.insertBefore(ver, who.nextSibling);
    }
  } catch (e) {}
})();
