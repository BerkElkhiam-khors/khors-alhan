/* ============================================================
   عامل الخدمة (Service Worker) — الموقع يفتح من غير نت
   - الصفحات: شبكة الأول، ولو مفيش نت بنخدم آخر نسخة متخزنة.
   - الملفات الثابتة (CSS/JS/الصور): من الكاش الأول وبنجددها في الخلفية.
   - سيرفر البيانات (Supabase): عمره ما بيتخزن — البيانات لازم تيجي حية،
     والكتابات وقتها بتروح لطابور الحفظ اللي في الصفحة.
   ============================================================ */
'use strict';

var V = 'khors-v1-2027-01-02T01-10';
var CORE = [
  './',
  'index.html',
  'lock.html',
  /* الصفحات العامة اللي الطالب بيفتحها على نت ضعيف — كانت بتتخزن بس بعد أول زيارة،
     فأول فتح أوفلاين كان بيرجّع index بدل الصفحة المطلوبة. */
  'guide.html',
  'course.html',
  'hymn.html',
  'honor.html',
  'assets/css/site.css',
  'assets/js/config.js',
  'assets/js/app.js',
  'assets/js/cloud.js',
  'assets/js/data.js',
  'assets/js/lockcount.js',
  'assets/img/logo-96.webp'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      /* كل ملف لوحده: لو واحد فشل ما نكسرش التثبيت كله */
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      /* كاشات الخورس بس — قبل كده كان بيمسح كاشات أي مشروع تاني على نفس الدومين */
      return Promise.all(keys.map(function (k) {
        return (k !== V && k.indexOf('khors-') === 0) ? caches.delete(k) : null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isApi(url) {
  return /supabase\.co|googleapis|youtube|ytimg|gstatic|google-analytics/i.test(url);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = req.url;
  if (isApi(url)) return;                       /* بيانات: شبكة بس */
  if (url.indexOf(self.location.origin) !== 0) return;

  /* صفحات: شبكة الأول، وبعدين الكاش */
  if (req.mode === 'navigate' || /\.html?(\?|$)/.test(url)) {
    e.respondWith(
      fetch(req).then(function (r) {
        /* بنخزّن الردود الناجحة بس — قبل كده أي رد (حتى ٤٠٤) كان بيتخزن
           ويفضل يظهر للزائر أوفلاين مكان الصفحة الصح. */
        if (r && r.ok) {
          var copy = r.clone();
          caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return r;
      }).catch(function () {
        /* الروابط فيها باراميتر (hymn.html?h=…) — المطابقة من غير الباراميتر،
           وإلا الصفحة اللي اتخزنت كـ hymn.html ما تتلاقاش والطالب يشوف index. */
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('index.html').then(function (ix) {
            return ix || new Response('مفيش نت دلوقتي — افتح الصفحة تاني لما النت يرجع.',
              { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          });
        });
      })
    );
    return;
  }

  /* ملفات ثابتة: الكاش الأول + تحديث في الخلفية */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && r.ok) {
          var copy = r.clone();
          caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
