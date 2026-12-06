/* ============================================================
   المخزن المشترك للألحان (Supabase، مجاني)
   - القراءة مفتوحة لأي زائر: الألحان بتظهر على كل الأجهزة.
   - الكتابة (إضافة / تعديل / حذف) بتعدّي بس بكود المعلم، والسيرفر
     هو اللي بيتأكد من الكود. الكود نفسه مش مكتوب في أي ملف هنا.
   ============================================================ */
(function () {
  'use strict';
  var C = (window.KHORS_CONFIG || {}).cloud || {};
  var CODE_KEY = 'khors.admincode.v1';
  /* جلسة المعلم: ساعتين من وقت كتابة الكود، وبعدين لازم يكتبه تاني.
     القفل ده على الجهاز نفسه، والسيرفر كمان بيرفض أي طلب من غير الكود الصح. */
  var CODE_TTL = 2 * 60 * 60 * 1000;

  function on() { return !!(C.url && C.key); }
  function hdr() {
    return { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json' };
  }
  function getCode() {
    try {
      var raw = sessionStorage.getItem(CODE_KEY);
      if (!raw) return '';
      var o = JSON.parse(raw);
      if (!o || !o.v || !o.exp || Date.now() > o.exp) {
        sessionStorage.removeItem(CODE_KEY);
        return '';
      }
      return String(o.v);
    } catch (e) {
      /* أي قيمة قديمة (من غير ميعاد) بتتشال ويطلب الكود من الأول */
      try { sessionStorage.removeItem(CODE_KEY); } catch (e2) {}
      return '';
    }
  }
  function setCode(c) {
    try {
      if (c) sessionStorage.setItem(CODE_KEY, JSON.stringify({ v: String(c), exp: Date.now() + CODE_TTL }));
      else sessionStorage.removeItem(CODE_KEY);
    } catch (e) {}
  }

  function rpc(name, body) {
    if (!on()) return Promise.resolve(null);
    return fetch(C.url + '/rest/v1/rpc/' + name, { method: 'POST', headers: hdr(), body: JSON.stringify(body) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* كل الألحان من السيرفر. null = السيرفر مش متاح (نسيب اللي على الجهاز). */
  function list() {
    if (!on()) return Promise.resolve(null);
    return fetch(C.url + '/rest/v1/hymns?select=data&order=updated_at.asc', { headers: hdr(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) { return Array.isArray(rows) ? rows.map(function (x) { return x.data; }) : null; })
      .catch(function () { return null; });
  }
  /* true / false / null(مفيش اتصال) */
  function check(code) { return rpc('check_teacher', { p_code: String(code || '') }); }

  /* ---------------- فيديو مرفوع على Storage ----------------
   الرفع والمسح بيعدّوا بتذكرة (ticket) السيرفر هو اللي بيدّيها بعد ما يتأكد
   من كود المعلم، وسياسة الـ Storage بترفض أي رفع أو مسح من غير تذكرة. */
  var BUCKET = 'hymn-videos';
  var MAX_MB = 20;

  function videoUrl(path) {
    if (!path) return '';
    return C.url + '/storage/v1/object/public/' + BUCKET + '/' + String(path).replace(/^\/+/, '');
  }
  function ticket(kind, ext, path) {
    return rpc('issue_ticket', {
      p_code: getCode(), p_kind: kind,
      p_ext: ext || 'mp4', p_path: path || null
    });
  }
  function usage() { return rpc('storage_usage', {}); }

  /* الرفع بـ XHR عشان نعرف نسبة التقدم */
  function upload(path, file, onProgress) {
    return new Promise(function (resolve) {
      if (!on()) { resolve(false); return; }
      var xhr = new XMLHttpRequest();
      xhr.open('POST', C.url + '/storage/v1/object/' + BUCKET + '/' + path, true);
      xhr.setRequestHeader('apikey', C.key);
      xhr.setRequestHeader('Authorization', 'Bearer ' + C.key);
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.setRequestHeader('cache-control', 'max-age=3600');
      xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = function (e) {
          if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100));
        };
      }
      xhr.onload = function () { resolve(xhr.status >= 200 && xhr.status < 300); };
      xhr.onerror = function () { resolve(false); };
      xhr.ontimeout = function () { resolve(false); };
      xhr.timeout = 180000;
      xhr.send(file);
    });
  }

  /* مسح ملف: بناخد تذكرة مسح الأول، وبعدين بنمسح من الـ Storage */
  function removeObject(path) {
    if (!path || !on()) return Promise.resolve(false);
    return ticket('del', null, path).then(function (t) {
      if (!t || !t.path) return false;
      return fetch(C.url + '/storage/v1/object/' + BUCKET + '/' + t.path, {
        method: 'DELETE',
        headers: { apikey: C.key, Authorization: 'Bearer ' + C.key }
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    });
  }
  /* ---------------- الطلبة والدرجات ----------------
     الجداول نفسها مقفولة (RLS + revoke)، فمفيش حد يقدر يقراها مباشرة.
     كل حاجة بتعدّي من الدوال دي، والسيرفر هو اللي بيتأكد مين بيطلب. */
  function reg(p) {
    return rpc('register_student', {
      p_name: p.name, p_stage: p.stage, p_age: p.age, p_phone: p.phone, p_photo: p.photo, p_force: !!p.force
    });
  }
  function me(code) { return rpc('student_me', { p_code: String(code || '') }); }
  function markOpen(code, hymn) { return rpc('mark_open', { p_code: code, p_hymn: hymn }); }
  function students() { return rpc('admin_students', { p_tcode: getCode() }); }
  function grade(code, hymn, g, cm) {
    return rpc('save_grade', { p_tcode: getCode(), p_code: code, p_hymn: hymn, p_grade: g, p_comment: cm });
  }
  function block(code, b) {
    return rpc('admin_block', { p_tcode: getCode(), p_code: code, p_blocked: !!b });
  }
  function deleteStudent(code) {
    return rpc('delete_student', { p_tcode: getCode(), p_code: code });
  }
  /* في حساب بنفس الاسم ورقم الموبايل؟ (منع التسجيل المكرر) */
  function findStudent(name, phone) {
    return rpc('find_student', { p_name: String(name || ''), p_phone: String(phone || '') });
  }

  /* في حساب بنفس رقم الموبايل؟ true / false، أو null لو الدالة مش متاحة */
  function findPhone(phone) {
    return rpc('find_student_phone', { p_phone: String(phone || '') });
  }

  /* لوحة الشرف: أعلى 3 طلبة بالمتوسط — من غير أي بيانات تانية */
  function honor() {
    if (!on()) return Promise.reject(new Error('offline'));
    return fetch(C.url + '/rest/v1/rpc/public_honor', { method: 'POST', headers: hdr(), body: '{}' })
      .then(function (r) { if (!r.ok) throw new Error('rpc ' + r.status); return r.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows)) throw new Error('bad shape');
        return rows;
      });
  }

  function save(item) { return rpc('save_hymn', { p_code: getCode(), p_hymn: item }); }
  function remove(id) { return rpc('delete_hymn', { p_code: getCode(), p_id: id }); }

  window.KHCloud = {
    on: on, list: list, check: check, save: save, remove: remove, honor: honor,
    getCode: getCode, setCode: setCode,
    reg: reg, me: me, markOpen: markOpen, students: students, grade: grade, block: block, deleteStudent: deleteStudent, findStudent: findStudent, findPhone: findPhone,
    videoUrl: videoUrl, issueTicket: ticket, upload: upload, removeObject: removeObject,
    usage: usage, maxMb: MAX_MB, bucket: BUCKET
  };
})();
