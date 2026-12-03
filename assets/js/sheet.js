/* ============================================================
   عميل جوجل شيت — بيتفعّل من config.js بس
   ------------------------------------------------------------
   مقفول دلوقتي. لما تنشر Apps Script (شوف apps-script/Code.gs)
   وتاخد اللينك، حطه في config.js وحوّل enabled لـ true.
   لحد ساعتها الموقع شغال على تخزين الموبايل نفسه.
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.KHORS_CONFIG || {};

  function cfg() { return CFG.sheet || {}; }
  function on() { return !!(cfg().enabled && cfg().url); }

  /* إرسال: تسجيل طالب / فتح لحن / درجة
     بنستخدم Content-Type: text/plain عشان Apps Script مايعملش
     preflight للـ CORS، وهو بيقرأ الجسم كـ JSON. */
  function send(type, payload) {
    if (!on()) return Promise.resolve(null);
    var body = JSON.stringify({ action: type, secret: cfg().secret, payload: payload });
    return fetch(cfg().url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }

  /* قراءة: كل الطلبة والدرجات (للوحة المعلم وصفحة الطالب) */
  function pull() {
    if (!on()) return Promise.resolve(null);
    var u = cfg().url + '?action=list&secret=' + encodeURIComponent(cfg().secret || '');
    return fetch(u).then(function (r) { return r.json(); }).catch(function () { return null; });
  }

  /* قراءة الألحان من تاب hymns في الشيت */
  function hymns() {
    if (!on()) return Promise.resolve(null);
    var u = cfg().url + '?action=hymns&secret=' + encodeURIComponent(cfg().secret || '');
    return fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      return (j && j.ok && j.hymns && j.hymns.length) ? j.hymns : null;
    }).catch(function () { return null; });
  }

  window.KHSheet = { on: on, send: send, pull: pull, hymns: hymns };
  if (window.KH) window.KH.sync = window.KHSheet;
})();
