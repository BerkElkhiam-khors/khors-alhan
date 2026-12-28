/* ============================================================
   المخزن المشترك للألحان (Supabase، مجاني)
   - القراءة مفتوحة لأي زائر: الألحان بتظهر على كل الأجهزة.
   - الكتابة (إضافة / تعديل / حذف) بتعدّي بس بكود المعلم، والسيرفر
     هو اللي بيتأكد من الكود. الكود نفسه مش مكتوب في أي ملف هنا.
   ============================================================ */
(function () {
  'use strict';
  var C = (window.KHORS_CONFIG || {}).cloud || {};
  /* جلسة المعلم: تصريح مؤقت من السيرفر مدته ساعتين.
     بيتحفظ في ذاكرة التاب (sessionStorage) عشان المعلم يقدر يفتح صفحة
     الكورس وأي لحن وهو داخل، وبيروح أول ما التاب يتقفل.
     لوحة المعلم نفسها بتطلب الكود تاني في كل تحميل — القفل زي ما هو. */
  var TOK = null, ROLE = 'teacher', LAST = null;
  var OLD_KEY = 'khors.admincode.v1';
  var OLD_FLAG = 'khors.admin.v1';
  var TKEY = 'khors.ttok.v1', RKEY = 'khors.trole.v1';
  try { sessionStorage.removeItem(OLD_KEY); sessionStorage.removeItem(OLD_FLAG); } catch (e) {}
  var DEV_KEY = 'khors.dev.v1';
  function devId() {
    try {
      var d = localStorage.getItem(DEV_KEY);
      if (!d) { d = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(DEV_KEY, d); }
      return d;
    } catch (e) { return 'nodev'; }
  }

  function saveTok(t, role) {
    TOK = t || null;
    ROLE = role || 'teacher';
    try {
      if (TOK) { sessionStorage.setItem(TKEY, TOK); sessionStorage.setItem(RKEY, ROLE); }
      else { sessionStorage.removeItem(TKEY); sessionStorage.removeItem(RKEY); }
    } catch (e) {}
  }
  function loadTok() { try { return sessionStorage.getItem(TKEY) || ''; } catch (e) { return ''; } }
  function loadRole() { try { return sessionStorage.getItem(RKEY) || 'teacher'; } catch (e) { return 'teacher'; } }

  function on() { return !!(C.url && C.key); }
  function hdr() {
    return { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json' };
  }
  function getCode() { return TOK || loadTok(); }
  /* التوكن اللي في ذاكرة الصفحة بس (من غير اللي محفوظ من تاب تاني) */
  function memCode() { return TOK || ''; }
  function role() { return TOK ? ROLE : loadRole(); }
  function isAdmin() { return role() === 'admin'; }
  /* القفل: التصريح بيتلغي على السيرفر فورًا (keepalive عشان يشتغل وقت الخروج) */
  function lock() {
    var t = getCode();
    saveTok(null);
    if (!t || !on()) return;
    try {
      fetchT(C.url + '/rest/v1/rpc/teacher_lock', { method: 'POST', keepalive: true, headers: hdr(), body: JSON.stringify({ p_token: t }) }).catch(function () {});
    } catch (e) {}
  }
  /* setCode اتحذفت وظيفتها: مفيش كود بيتحفظ على الجهاز. */
  function setCode() { }

  /* نتيجة الدالة: القيمة من السيرفر لو نجحت · false لو السيرفر رفض · null لو مفيش نت.
     الفرق ده مهم: null معناها «جرّب تاني لما النت يرجع»، وfalse معناها «مش هتنجح، قول للخادم». */
  /* كل طلبات الشبكة ليها مهلة: طلب معلّق ما يقفلش الصفحة ولا يوقف طابور الحفظ */
  var TIMEOUT_MS = 15000;
  function fetchT(url, opts) {
    opts = opts || {};
    if (!window.AbortController) return fetch(url, opts);
    var ac = new AbortController(), done = false;
    var o = {};
    for (var k in opts) o[k] = opts[k];
    o.signal = ac.signal;
    var timer = setTimeout(function () { done = true; try { ac.abort(); } catch (e) {} }, TIMEOUT_MS);
    return fetch(url, o).then(function (r) { if (!done) clearTimeout(timer); return r; },
      function (e) { if (!done) clearTimeout(timer); throw e; });
  }
  function rpc(name, body) {
    if (!on()) return Promise.resolve(null);
    return fetchT(C.url + '/rest/v1/rpc/' + name, { method: 'POST', headers: hdr(), body: JSON.stringify(body) })
      .then(function (r) {
        if (!r.ok) return false;
        /* الدوال اللي مش بترجّع حاجة (void) بترجع جسم فاضي — بنعتبرها نجحت (true).
           أما null الصريحة (زي student_me لكود مش موجود) فبتفضل null زي ما هي. */
        return r.json().then(function (j) { return j; }, function () { return true; });
      })
      .catch(function () { return null; });
  }


  /* كل الألحان من السيرفر. null = السيرفر مش متاح (نسيب اللي على الجهاز). */
  function list() {
    if (!on()) return Promise.resolve(null);
    return fetchT(C.url + '/rest/v1/hymns?select=data&order=updated_at.asc', { headers: hdr(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) { return Array.isArray(rows) ? rows.map(function (x) { return x.data; }) : null; })
      .catch(function () { return null; });
  }
  /* true / false. سبب الرفض بيتحفظ في KHCloud.lastError */
  function check(code) {
    LAST = null;
    if (String(code || '').length >= 32) return Promise.resolve(false);
    /* لوحة المعلم تقبل كود المعلم (sha256) أو كود الإدارة (bcrypt).
       التحقق الاتنين على السيرفر في دالة واحدة، فالمحاولة الواحدة بتتحسب مرة واحدة. */
    return rpc('panel_unlock', { p_code: String(code || ''), p_device: devId() }).then(function (r) {
      if (r && r.ok && r.token) { saveTok(r.token, r.role || 'teacher'); LAST = r; return true; }
      LAST = r || { ok: false, error: 'مفيش نت، جرّب تاني.' };
      return false;
    });
  }
  /* استرجاع تصريح ساري محفوظ في نفس التاب — السيرفر هو اللي بيأكده */
  function resume() {
    var t = getCode();
    if (!t) return Promise.resolve({ ok: false });
    return rpc('teacher_check', { p_token: t, p_device: devId() }).then(function (r) {
      if (r && r.ok) { saveTok(t, r.role || loadRole()); return { ok: true, role: r.role || 'teacher' }; }
      saveTok(null);
      return { ok: false };
    });
  }

  /* إعدادات الموقع العامة (عدد ألحان الكورس الكامل مثلًا) */
  function settings() { return rpc('public_settings', {}); }
  /* إعداد القفل (قفل/فتح + تاريخ + نص) — القراءة للكل، والكتابة بكود الأدمن بس */
  function lockCfg() { return rpc('public_lock', {}); }
  function setLock(on, until, text) { return rpc('adm_set_lock', { p_atok: getCode(), p_on: !!on, p_until: until || null, p_text: text || null }); }
  function setCourseTotal(n) { return rpc('adm_set_course_total', { p_atok: getCode(), p_n: Number(n) }); }
  /* مدة الفيديو بتتحط أول ما حد يشغّله — السيرفر بيرفض لو فيه مدة أصلًا */
  function setDuration(id, d) {
    if (!on()) return Promise.resolve(false);
    return rpc('set_hymn_duration', { p_id: String(id || ''), p_d: Math.round(Number(d) || 0) });
  }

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
  function usage() { return rpc('storage_usage', { p_tcode: getCode() }); }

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
      return fetchT(C.url + '/storage/v1/object/' + BUCKET + '/' + t.path, {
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
  /* نفس student_me، بس بترجّع كمان وقت السيرفر من هيدر الرد.
     مقارنة التعارض لازم تكون على وقت السيرفر — وقت الجهاز ممكن يكون ورا أو قدام. */
  function meAt(code) {
    if (!on()) return Promise.resolve(null);
    return fetchT(C.url + '/rest/v1/rpc/student_me', {
      method: 'POST', headers: hdr(), body: JSON.stringify({ p_code: String(code || '') })
    }).then(function (r) {
      if (!r.ok) return null;
      var srv = Date.parse(r.headers.get('date') || '') || 0;
      var got = Date.now();
      return r.json().then(function (j) { return { d: j, srv: srv, got: got }; }, function () { return null; });
    }).catch(function () { return null; });
  }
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
  /* تغيير صورة الطالب — محتاجة دالة student_set_photo على السيرفر */
  function setPhoto(code, photo) {
    return rpc('student_set_photo2', { p_code: String(code || ''), p_photo: String(photo || '') });
  }

  function findPhone(phone) {
    return rpc('find_student_phone', { p_phone: String(phone || '') });
  }

  /* لوحة الشرف: أعلى 3 طلبة بالمتوسط — من غير أي بيانات تانية */
  function honor() {
    if (!on()) return Promise.reject(new Error('offline'));
    return fetchT(C.url + '/rest/v1/rpc/public_honor', { method: 'POST', headers: hdr(), body: '{}' })
      .then(function (r) { if (!r.ok) throw new Error('rpc ' + r.status); return r.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows)) throw new Error('bad shape');
        return rows;
      });
  }

  /* علامة «خلصت اللحن» على السيرفر: قراءة علامات الطالب وكتابة علامة واحدة بكوده هو بس */
  function doneList(code) { return rpc('student_done', { p_code: String(code || '') }); }
  function setDone(code, hymn, on) {
    return rpc('mark_done', { p_code: String(code || ''), p_hymn: String(hymn || ''), p_on: !!on });
  }

  function save(item) { return rpc('save_hymn', { p_code: getCode(), p_hymn: item }); }
  function remove(id) { return rpc('delete_hymn', { p_code: getCode(), p_id: id }); }

  window.KHCloud = {
    on: on, list: list, check: check, resume: resume, save: save, remove: remove, honor: honor,
    getCode: getCode, memCode: memCode, role: role, isAdmin: isAdmin, lastError: function () { return LAST; },
    setCode: setCode, lock: lock,
    settings: settings, setCourseTotal: setCourseTotal, setDuration: setDuration, lockCfg: lockCfg, setLock: setLock,
    reg: reg, me: me, meAt: meAt, markOpen: markOpen, doneList: doneList, setDone: setDone, students: students, grade: grade, block: block, deleteStudent: deleteStudent, findStudent: findStudent, findPhone: findPhone, setPhoto: setPhoto,
    videoUrl: videoUrl, issueTicket: ticket, upload: upload, removeObject: removeObject,
    usage: usage, maxMb: MAX_MB, bucket: BUCKET
  };
})();
