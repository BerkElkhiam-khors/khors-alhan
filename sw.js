/* قفل الموقع: نخزّن شاشة القفل عشان تظهر لو النت قطع.
   النسخة بتتغير مع كل نشر — عشان مفيش نسخة قديمة تفضل شغالة. */
var V = 'khors-lock-2026-12-27a';
var LOCK = ['lock.html', 'assets/img/logo-128.webp'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(LOCK); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.mode !== 'navigate') return;          /* الصفحات بس */
  e.respondWith(fetch(req).catch(function () { return caches.match('lock.html'); }));
});
