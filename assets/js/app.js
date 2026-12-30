/* ============================================================
   الأساس المشترك: الأرقام العربية، التخزين، الهيدر، واتساب
   ============================================================ */
(function () {
  'use strict';

  var CFG = window.KHORS_CONFIG;
  var DATA = window.KHORS_DATA;

  /* ---------- أدوات ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* كل الأرقام على الموقع إنجليزية (0-9) */
  function ar(n) { return String(n); }
  /* تطبيع عربي للبحث: بيشيل التشكيل والتطويل ويوحّد الألف والياء والتاء المربوطة،
     عشان «الاله» تلاقي «الإله» و«مريم» تلاقي «مريم» بأي كتابة. */
  /* أرقام عربية (٠-٩ / ۰-۹) بتبقى NaN لو اتقرت بـparseFloat — دي بتحولها لرقم عادي */
  function digits(v) {
    return String(v == null ? '' : v)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function num(v) {
    var s = digits(v).replace(/[^0-9.\-]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }
  function normAr(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0626/g, '\u064A')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var ss = (s < 10 ? '0' : '') + ar(s);
    /* فيديو أطول من ساعة كان بيطلع «67:36» بدل «1:07:36» */
    if (h > 0) return ar(h) + ':' + (m < 10 ? '0' : '') + ar(m) + ':' + ss;
    return ar(m) + ':' + ss;
  }
  function toast(msg) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }

  /* ---------- تخزين ---------- */
  var K = {
    students: 'khors.students.v1',
    grades: 'khors.grades.v1',
    opens: 'khors.opens.v1',
    session: 'khors.session.v1',
    admin: 'khors.admin.v1',
    me: 'khors.me.v1'
  };
  function read(key, dflt) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : dflt;
    } catch (e) { return dflt; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { toast('مساحة التخزين على الجهاز اتملّت — جرّب صورة أصغر'); return false; }
  }

  /* ---------- تخزين ----------
     المصدر الحقيقي بقى السيرفر (Supabase). اللي على الجهاز بقى نسخة
     للسرعة وللعرض أول ما الصفحة تفتح. */
  var SC = { me: read(K.me, null), all: null };
  var CLOUD = !!(window.KHCloud && window.KHCloud.on());

  function stuOf(d) {
    if (!d) return null;
    var s = d.student || d;
    return {
      code: s.code, name: s.name, stage: s.stage, age: s.age, phone: s.phone,
      blocked: !!s.blocked, photo: d.photo || s.photo || '',
      at: s.created_at ? (Date.parse(s.created_at) || 0) : (typeof s.at === 'number' ? s.at : 0)
    };
  }
  function hKey(x) { return typeof x === 'string' ? x : ((x && (x.hymn || x.id)) || ''); }
  function hAt(x) { return (x && x.at) ? (Date.parse(x.at) || 0) : 0; }
  function flat(kind) {
    var out = [], key = kind === 'g' ? 'grades' : (kind === 'd' ? 'done' : 'opens');
    function push(code, arr) {
      (arr || []).forEach(function (x) {
        if (kind === 'g') out.push({ code: code, hymn: hKey(x), grade: x.grade, comment: x.comment || '', at: hAt(x) });
        else out.push({ code: code, hymn: hKey(x), at: hAt(x) });
      });
    }
    if (SC.me) push(SC.me.student.code, SC.me[key]);
    if (SC.all) SC.all.forEach(function (s) { push(s.code, s[key]); });
    return out;
  }
  function putIn(arr, key, obj) {
    if (!arr) return;
    for (var i = 0; i < arr.length; i++) {
      if (hKey(arr[i]) === key) {
        if (typeof arr[i] === 'string') arr[i] = { hymn: key };
        for (var k in obj) arr[i][k] = obj[k];
        return;
      }
    }
    arr.push(obj);
  }

  var store = {
    applyMe: function (d) {
      SC.me = d || null; SC.all = null;
      if (d && d.student) {
        write(K.session, d.student.code);
        write(K.me, { student: d.student, grades: d.grades || [], opens: d.opens || [] });
      }
    },
    applyAll: function (rows) { SC.all = Array.isArray(rows) ? rows : []; SC.me = null; },
    clear: function () { SC.me = null; SC.all = null; write(K.me, null); write(K.session, null); },

    students: function () {
      if (SC.all) return SC.all.map(stuOf);
      if (SC.me) return [stuOf(SC.me)];
      return read(K.students, []);
    },
    addStudent: function (st) {
      var all = read(K.students, []);
      all.push(st);
      write(K.students, all);
      return st;
    },
    updateStudent: function (code, patch) {
      var all = read(K.students, []);
      for (var i = 0; i < all.length; i++) if (all[i].code === code) { for (var k in patch) all[i][k] = patch[k]; }
      write(K.students, all);
      var t = store.byCode(code);
      if (t && patch) for (var k2 in patch) t[k2] = patch[k2];
      if (SC.all) SC.all.forEach(function (s) { if (s.code === code && patch) for (var k3 in patch) s[k3] = patch[k3]; });
      if (CLOUD && patch && patch.blocked !== undefined) return window.KHCloud.block(code, !!patch.blocked);
    },
    byCode: function (code) {
      if (!code) return null;
      code = String(code).toUpperCase();
      if (SC.me && SC.me.student && String(SC.me.student.code).toUpperCase() === code) return stuOf(SC.me);
      if (SC.all) {
        for (var j = 0; j < SC.all.length; j++) if (String(SC.all[j].code).toUpperCase() === code) return stuOf(SC.all[j]);
        return null;
      }
      var all = read(K.students, []);
      for (var i = 0; i < all.length; i++) if (String(all[i].code).toUpperCase() === code) return all[i];
      return null;
    },
    session: function () { return read(K.session, null); },
    setSession: function (code) { write(K.session, code || null); },
    /* يمسح أي أثر محلي لطالب السيرفر بيقول إنه مش موجود:
       من القوائم القديمة على الجهاز ومن نسخة الجلسة */
    purgeLocal: function (code) {
      if (!code) return;
      code = String(code).toUpperCase();
      write(K.students, read(K.students, []).filter(function (s) { return String(s.code || '').toUpperCase() !== code; }));
      write(K.grades, read(K.grades, []).filter(function (g) { return String(g.code || '').toUpperCase() !== code; }));
      write(K.opens, read(K.opens, []).filter(function (o) { return String(o.code || '').toUpperCase() !== code; }));
    },
    grades: function () {
      if (SC.me || SC.all) return flat('g');
      return read(K.grades, []);
    },
    gradeOf: function (code, hymnId) {
      var g = store.grades();
      for (var i = 0; i < g.length; i++) if (g[i].code === code && g[i].hymn === hymnId) return g[i];
      return null;
    },
    setGrade: function (code, hymnId, grade, comment) {
      var g = read(K.grades, []), found = false;
      for (var i = 0; i < g.length; i++) {
        if (g[i].code === code && g[i].hymn === hymnId) {
          g[i].grade = grade; g[i].comment = comment; g[i].at = Date.now(); found = true;
        }
      }
      if (!found) g.push({ code: code, hymn: hymnId, grade: grade, comment: comment, at: Date.now() });
      write(K.grades, g);

      var val = (grade === '' || grade == null) ? null : Number(grade);
      var at = new Date().toISOString();
      if (SC.me) putIn(SC.me.grades, hymnId, { hymn: hymnId, grade: val, comment: comment || '', at: at });
      if (SC.all) SC.all.forEach(function (s) {
        if (s.code === code) putIn(s.grades, hymnId, { hymn: hymnId, grade: val, comment: comment || '', at: at });
      });
      if (CLOUD) return (window.KHq ? window.KHq.run({ k: 'grade', p: { code: code, hymn: hymnId, grade: val, comment: comment || '' } })
        : window.KHCloud.grade(code, hymnId, val, comment || ''));
    },
    opens: function () {
      if (SC.me || SC.all) return flat('o');
      return read(K.opens, []);
    },
    markOpen: function (code, hymnId) {
      if (!code) return;
      var o = read(K.opens, []), hit = false;
      for (var i = 0; i < o.length; i++) if (o[i].code === code && o[i].hymn === hymnId) hit = true;
      if (!hit) { o.push({ code: code, hymn: hymnId, at: Date.now() }); write(K.opens, o); }
      if (SC.me) putIn(SC.me.opens, hymnId, { hymn: hymnId, at: new Date().toISOString() });
      if (CLOUD) return (window.KHq ? window.KHq.run({ k: 'open', p: { code: code, hymn: hymnId } })
        : window.KHCloud.markOpen(code, hymnId));
    },
    /* علامات «خلصت اللحن» جاية من السيرفر جوّه admin_students للمعلم */
    done: function () { return flat('d'); },
    doneBy: function (code) {
      var out = [], want = String(code || '').toUpperCase();
      store.done().forEach(function (d) { if (String(d.code || '').toUpperCase() === want) out.push(d); });
      return out;
    },
    openedBy: function (code) {
      var o = store.opens(), out = {};
      for (var i = 0; i < o.length; i++) if (o[i].code === code) out[o[i].hymn] = true;
      return out;
    },
    /* المعلم بقى بيتعرف عليه من تصريح السيرفر، مش من علم في المتصفح */
    admin: function () { return !!(window.KHCloud && window.KHCloud.getCode()); },
    setAdmin: function () { }
  };

  /* ---------- كتالوج الألحان ----------
     المصدر: الشيت (تاب hymns) لو شغال، أو اللي المعلم ضافه من لوحة المعلم.
     بنخزنه على الجهاز كذاكرة، وبنقرا منه على طول عشان الصفحات تفتح بسرعة. */
  var CAT = 'khors.hymns.v1';
  var WHO = { m: 'المعلم', c: 'الخورس', a: 'الكل' };

  function ytId(v) {
    v = String(v || '').trim();
    var m = v.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/|\/v\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{11}$/.test(v) ? v : '';
  }
  function merge(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) if (b[k] !== undefined) o[k] = b[k];
    return o;
  }
  function sortHymns(list) {
    return list.slice().sort(function (a, b) {
      var oa = Number(a.ord) || 0, ob = Number(b.ord) || 0;
      if (oa !== ob) return oa - ob;
      return String(a.t || '').localeCompare(String(b.t || ''), 'ar');
    });
  }
  function cleanHymn(h) {
    var o = {
      id: h.id || ('x' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100)),
      t: String(h.t || '').trim(),
      yt: ytId(h.yt),
      vid: String(h.vid || '').trim(),
      vname: String(h.vname || '').trim(),
      who: (h.who === 'm' || h.who === 'c') ? h.who : 'a',
      ord: Number(h.ord) || 0,
      d: Number(h.d) || 0,
      a: String(h.a || ''),
      kind: String(h.kind || '').trim(),
      voice: String(h.voice || '').trim(),
      lines: (Array.isArray(h.lines) ? h.lines : []).map(function (l) {
        l = l || {};
        return { w: (l.w === 'm' || l.w === 'c') ? l.w : 'a', x: String(l.x == null ? '' : l.x) };
      })
    };
    /* خانة tr قديمة من زمن المسارات — بنحافظ عليها في البيانات ومش بنستخدمها */
    if (h.tr) o.tr = String(h.tr);
    return o;
  }

  /* بعد أي تغيير: لو السيرفر رفض أو مش متاح، نقول للمعلم ونرجّع اللي على السيرفر */
  function cloudDo(p) {
    if (!p || !window.KHCloud || !window.KHCloud.on()) return;
    p.then(function (ok) {
      if (ok !== true) {
        toast(ok === false ? 'الكود مش مقبول، التعديل ماتحفظش. اطلع وادخل تاني' : 'مفيش نت، التعديل ماتحفظش على الموقع');
      }
      catalog.reload();
    });
  }
  function cloudSave(item) { cloudDo(window.KHCloud && window.KHCloud.save(item)); }

  var catalog = {
    list: function () { return sortHymns(read(CAT, [])); },
    save: function (list) {
      write(CAT, list);
      DATA.HYMNS = sortHymns(list);
      document.dispatchEvent(new CustomEvent('khors:catalog'));
    },
    add: function (h) {
      var item = cleanHymn(h);
      if (!item.t) return null;
      var list = catalog.list();
      list.push(item);
      catalog.save(list);
      cloudSave(item);
      return item;
    },
    update: function (id, patch) {
      var list = catalog.list(), item = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) { item = cleanHymn(merge(list[i], merge(patch, { id: id }))); list[i] = item; }
      }
      catalog.save(list);
      if (item) cloudSave(item);
      return item;
    },
    remove: function (id) {
      catalog.save(catalog.list().filter(function (h) { return h.id !== id; }));
      cloudDo(window.KHCloud && window.KHCloud.remove(id));
    },
    /* بيقرا من الشيت لو مفعّل، وبيحدّث الصفحة لما البيانات توصل */
    reload: function () {
      DATA.HYMNS = catalog.list();
      function apply(rows) {
        rows = Array.isArray(rows) ? rows : [];
        write(CAT, rows);
        DATA.HYMNS = sortHymns(rows);
        document.dispatchEvent(new CustomEvent('khors:catalog'));
      }
      if (window.KHCloud && window.KHCloud.on()) {
        // السيرفر هو المصدر: حتى لو القايمة فاضية (بعد حذف) بنطبّقها
        window.KHCloud.list().then(function (rows) { if (rows) apply(rows); });
      } else if (window.KHSheet && window.KHSheet.on()) {
        window.KHSheet.hymns().then(function (rows) {
          if (!rows || !rows.length) return;
          apply(rows);
        });
      }
    }
  };

  // أول ما الصفحة تفتح، بنحط اللي عندنا قبل أي رسم
  DATA.HYMNS = catalog.list();
  window.__khCount = DATA.HYMNS.length;

  /* ---------- إعدادات الموقع ----------
     عدد ألحان الكورس الكامل بقى إعداد في لوحة الأدمن (افتراضي 36).
     بنحفظ آخر قيمة على الجهاز عشان الصفحة تفتح بنفس الرقم من غير نت. */
  var TOTAL_KEY = 'khors.total.v1';
  (function () {
    var t = Number(read(TOTAL_KEY, 0));
    if (t > 0) DATA.COURSE_TOTAL = t;
  })();
  var settingsReady = null;
  function loadSettings() {
    if (!(window.KHCloud && window.KHCloud.on())) return Promise.resolve();
    settingsReady = window.KHCloud.settings().then(function (s) {
      var n = s && Number(s.course_total);
      if (!n || n < 1) return;
      if (n === Number(DATA.COURSE_TOTAL)) return;
      DATA.COURSE_TOTAL = n;
      write(TOTAL_KEY, n);
      document.dispatchEvent(new CustomEvent('khors:settings'));
    }).catch(function () {});
    return settingsReady;
  }

  /* لو الجهاز كان محتفظ بنسخة قديمة، الألحان بتوصل من السيرفر بعد الرسم.
     بنعيد الرسم مرة واحدة بس عشان الأرقام (1 من 5 مثلاً) تبقى مظبوطة. */
  /* قبل كده: لو القايمة اللي جاية من السيرفر مختلفة عن اللي على الجهاز،
     الصفحة كانت بتعمل reload كامل. كل الصفحات بقت بتعيد الرسم على
     حدث khors:catalog (وصفحة اللحن بتعيد boot)، فمفيش داعي لتحميل تاني. */

  /* ---------- إعداد القفل ----------
     بنحدّث نسخة الجهاز كل ما صفحة تفتح. لو الإعداد اتغيّر على السيرفر،
     بنعمل reload مرة واحدة عشان الحراسة (اللي بتقرا النسخة المحلية) تاخد بالها. */
  (function lockCache() {
    if (!(window.KHCloud && window.KHCloud.on && window.KHCloud.on() && window.KHCloud.lockCfg)) return;
    var KEY = 'khors.lockcfg.v1', prev = null;
    try { prev = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    window.KHCloud.lockCfg().then(function (c) {
      if (!c) return;
      var now = { on: !!c.on, until: c.until || '' };
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) {}
      /* مقارنة اللحظة نفسها مش نص التاريخ: السيرفر بيرجّع "+00:00" والنسخة
         المحفوظة أوفلاين بتكون "...Z" — نفس الميعاد بنص مختلف، وكانت بتسبب
         reload كامل للصفحة من غير داعي (تحميل مضاعف على نت بطيء). */
      var sameUntil = prev && (Date.parse(prev.until) || 0) === (Date.parse(now.until) || 0);
      if (prev && (prev.on !== now.on || !sameUntil) && !/lock\.html$/i.test(location.pathname)) {
        try {
          if (!sessionStorage.getItem('khors.lockreload')) {
            sessionStorage.setItem('khors.lockreload', '1');
            location.reload();
          }
        } catch (e) {}
      }
    }).catch(function () {});
  })();

  /* ---------- اللحن ---------- */
  function hymn(id) {
    for (var i = 0; i < DATA.HYMNS.length; i++) if (DATA.HYMNS[i].id === id) return DATA.HYMNS[i];
    return null;
  }
  function linesOf(h) {
    return (h.lines && h.lines.length ? h.lines : []);
  }
  /* عدد ألحان الكورس الكامل: الرقم المكتوب، أو عدد الألحان الموجود لو زاد عليه */
  function courseTotal() {
    var c = Number(DATA.COURSE_TOTAL) || 0;
    var n = (DATA.HYMNS || []).length;
    return Math.max(c, n);
  }
  function indexOf(h) {
    for (var i = 0; i < DATA.HYMNS.length; i++) if (DATA.HYMNS[i].id === h.id) return i;
    return 0;
  }

  /* ---------- كود الطالب ---------- */
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function newCode() {
    var out = '';
    for (var i = 0; i < 6; i++) out += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return store.byCode(out) ? newCode() : out;
  }

  /* ---------- واتساب ---------- */
  function waNumber() {
    var n = String(CFG.teacherWhatsApp || '').replace(/[^0-9]/g, '');
    return n.length >= 8 ? n : '';
  }
  function smaaMessage(st, h) {
    return 'السلام ونعمة. أنا ' + st.name + '، ' + st.stage + '، سن ' + st.age +
      '، موبايلي ' + st.phone + '.\nسمّعت لحن: ' + h.t + '.';
  }

  /* ---------- الهيدر والفوتر ---------- */
  /* المعلم داخل؟ جلسة المعلم بتتحفظ في sessionStorage باسم khors.ttok.v1 */
  function teacherIn() {
    try {
      if (window.KHCloud && window.KHCloud.getCode) return !!String(window.KHCloud.getCode() || '').trim();
      return !!String(sessionStorage.getItem('khors.ttok.v1') || '').trim();
    } catch (e) { return false; }
  }
  var PAGES = [
    { id: 'courses', href: 'index.html', label: 'الكورسات' },
    { id: 'student', href: 'student.html', label: 'صفحتي' },
    { id: 'honor', href: 'honor.html', label: 'لوحة الشرف' },
    { id: 'guide', href: 'guide.html', label: 'دليل' },
    { id: 'admin', href: 'admin.html', label: 'لوحة المعلم', ghost: true }
  ];
  function renderShell() {
    var active = document.body.getAttribute('data-page') || 'course';
    var head = document.createElement('header');
    head.className = 'site-head';
    head.innerHTML =
      '<div class="wrap in">' +
        '<a class="brand" href="index.html" aria-label="الصفحة الرئيسية — ' + esc(CFG.choirName) + '">' +
          '<img class="mark" src="assets/img/logo-96.webp" alt="" width="40" height="40" sizes="40px" ' +
            'srcset="assets/img/logo-64.webp 64w, assets/img/logo-96.webp 96w, assets/img/logo-128.webp 128w" ' +
            'fetchpriority="high" decoding="async">' +
          '<span class="t" aria-hidden="true"><b>' + esc(CFG.choirName) + '</b><span>' + esc(CFG.churchLine) + '</span></span>' +
        '</a>' +
        '<nav class="nav">' + PAGES.filter(function (p) {
          /* «لوحة المعلم» مش للزوار — بتظهر بس لما يكون فيه جلسة معلم على الجهاز */
          return !(p.ghost && !teacherIn());
        }).map(function (p) {
          return '<a href="' + p.href + '" class="' + (p.id === active ? 'on' : '') + (p.ghost ? ' ghost' : '') + '">' + p.label + '</a> ';
        }).join('') + '</nav>' +
      '</div>';
    document.body.insertBefore(head, document.body.firstChild);

    /* ارتفاع الهيدر الحقيقي: بنستخدمه في scroll-padding عشان أي قفزة
       (سطر لحن أو قسم) توقف تحت الشريط مش وراه. بيتحدّث مع المقاس واللف. */
    function setHdrVar() {
      var h = head.getBoundingClientRect().height || 72;
      document.documentElement.style.setProperty('--hdr', Math.round(h + 8) + 'px');
    }
    setHdrVar();
    window.addEventListener('resize', setHdrVar);
    window.addEventListener('orientationchange', setHdrVar);
    if (window.ResizeObserver) { try { new ResizeObserver(setHdrVar).observe(head); } catch (e) {} }
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(setHdrVar).catch(function () {}); }

    /* الصفحات العامة بس اللي بتاخد سطر التوقيع */
    var PUBLIC = !/\/(admin|manager|student)\.html$/i.test(location.pathname);

    var foot = document.createElement('footer');
    foot.innerHTML =
      '<div class="wrap">' +
        '<div class="f-brand"><img src="assets/img/logo-64.webp" alt="شمامسة كنيسة العذراء مريم برك الخيام" width="32" height="32" sizes="32px" ' +
          'srcset="assets/img/logo-64.webp 64w, assets/img/logo-96.webp 96w, assets/img/logo-128.webp 128w" decoding="async">' +
          '<span class="f-name">' + esc(CFG.choirName) + '</span></div>' +
        '<span class="f-line">' + esc(CFG.churchLine) + '</span>' +
        '<span class="f-priv">مش في جوجل — بس اللي عنده اللينك يقدر يفتحه. متحطوش في مكان عام.</span> ' +
        (teacherIn()
          ? '<div class="foot-admin">للمعلم: <a href="admin.html">لوحة المعلم</a>'
          : '<div class="foot-admin" style="display:none">') +
          ' · <a id="f-apk" href="khors-alhan-1.6.apk" download>ثبّت أبلكيشن الأندرويد (1.6)</a></div>' +
        '<div class="f-ver" id="f-ver"></div>' +
        (PUBLIC ? '<div class="f-made"><bdi dir="ltr">Made By Kerollos Atef</bdi></div>' : '') +
        '</div>';
    document.body.appendChild(foot);

    /* جوه الأبلكيشن؟ لينك التثبيت ملوش لازمة هناك.
       ثلاث إشارات: الـuser agent بتاع WebView، و?app= اللي الأبلكيشن بيحمّل بيه،
       وعلامة محفوظة عشان الصفحات اللي بعد أول واحدة (الباراميتر بيضيع مع التنقل). */
    var inApp = false;
    try {
      if (window.KHORS_APP || /\bwv\b|KhorsApp/i.test(navigator.userAgent || '')) inApp = true;
      if (!inApp && /[?&]app=/i.test(location.search || '')) {
        inApp = true;
        try { localStorage.setItem('khors.app.v1', '1'); } catch (e2) {}
      }
      if (!inApp) { try { inApp = localStorage.getItem('khors.app.v1') === '1'; } catch (e3) {} }
    } catch (e) {}
    var apkLink = document.getElementById('f-apk');
    if (inApp && apkLink && apkLink.parentNode) {
      var sep = apkLink.previousSibling;   /* « · » اللي قبله */
      apkLink.parentNode.removeChild(apkLink);
      if (sep && sep.nodeType === 3 && sep.nodeValue.indexOf('·') >= 0 && sep.parentNode) sep.parentNode.removeChild(sep);
    }

    /* رقم النسخة تحت — من version.json */
    (function versionLine() {
      var el = document.getElementById('f-ver');
      if (!el) return;
      function paint(o) {
        if (!o || !o.versionName) return;
        /* الرقم لاتيني — بنعزله LTR عشان ما ينعكسش في RTL */
        el.innerHTML = 'النسخة <span dir="ltr" style="unicode-bidi:isolate;display:inline-block">' +
          esc(o.versionName) + ' (' + esc(o.versionCode) + ')</span>';
      }
      var cached = null;
      try { cached = JSON.parse(sessionStorage.getItem('khors.ver') || 'null'); } catch (e) {}
      if (cached) { paint(cached); return; }
      fetch('version.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (o) { if (o) { try { sessionStorage.setItem('khors.ver', JSON.stringify(o)); } catch (e) {} paint(o); } })
        .catch(function () {});
    })();
  }

  /* ---------- جلسة الطالب ---------- */
  function me() { return store.byCode(store.session()); }
  function requireMe() {
    var s = me();
    if (!s) { location.replace('student.html'); return null; }
    return s;
  }

  /* ---------- تصدير ---------- */
  window.KH = {
    cfg: CFG, data: DATA, $: $, $$: $$, ar: ar, esc: esc, fmtTime: fmtTime, toast: toast,
    store: store, hymn: hymn, linesOf: linesOf, indexOf: indexOf, courseTotal: courseTotal,
    catalog: catalog, whoLabel: WHO, ytId: ytId, sortHymns: sortHymns, normAr: normAr, num: num, digits: digits,
    newCode: newCode, waNumber: waNumber, smaaMessage: smaaMessage,
    me: me, requireMe: requireMe, sync: window.KHSheet || null,
    loadSettings: loadSettings, settingsReady: function () { return settingsReady; }
  };

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) catalog.reload();
  });

  document.addEventListener('DOMContentLoaded', function () {
    renderShell();
    // لو جوجل شيت مفعّل: بيجيب الألحان منه ويحدّث الصفحة لما توصل
    catalog.reload();
    loadSettings();

    /* تحقق أمني: لو الجهاز فاكر طالب والسيرفر بيقول إنه مش موجود
       (اتحذف أو كان كود تجريبي)، نمسح أثره من الجهاز ونعيد تحميل الصفحة نضيفة.
       صفحة «صفحتي» بتعمل نفس التحقق بنفسها. */
    if (CLOUD && (document.body.getAttribute('data-page') || '') !== 'student') {
      var sc0 = store.session();
      if (sc0) {
        window.KHCloud.me(sc0).then(function (d) {
          if (d) return;
          /* النت مقطوع ≠ الطالب مش موجود: من غير السطر ده الطالب كان بيتطرد
             من حسابه أول ما الشبكة تقع، وكان مايقدرش يسجّل «خلصت اللحن» أوفلاين. */
          if (!navigator.onLine) return;
          store.purgeLocal(sc0); store.clear(); location.reload();
        });
      }
    }
  });
})();

/* ============================================================
   ذكرى بداية الموقع — بيتحط في الفوتر في كل الصفحات
   ============================================================ */
(function () {
  'use strict';
  var START = { g: '3 ديسمبر 2026', c: '24 هاتور 1743' };

  function paint() {
    var foot = document.querySelector('footer');
    if (!foot || foot.querySelector('.f-origin')) return;
    var box = document.createElement('div');
    box.className = 'f-origin';
    box.innerHTML =
      '<span class="fo-k">بداية الموقع</span>' +
      '<span class="fo-g">' + START.g + '</span>' +
      '<span class="fo-c">' + START.c + '</span>';
    var anchor = foot.querySelector('.f-priv');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
    else foot.appendChild(box);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
  else paint();
})();

/* ============================================================
   ٣٦٠: الجداول بتتحول لكروت على الموبايل.
   بيقرا اسم كل عمود من صف العناوين ويحطه على الخلية (data-l)،
   والـCSS بيرسمه كسطر «الاسم: القيمة». مفيش أي تغيير في شكل
   الصفحة على الشاشات الكبيرة، ومفيش أي بيانات بتتشال.
   ============================================================ */
(function () {
  var W = 560;
  function labelTables() {
    if (window.innerWidth > W) return;
    var tables = document.querySelectorAll('.atable table, .tw table, #pane table');
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i], rows = t.rows, head = null, hi = -1;
      for (var r = 0; r < rows.length; r++) {
        if (rows[r].querySelector('th')) { head = rows[r]; hi = r; break; }
      }
      if (!head) continue;
      head.className += ' kh-head';
      var labels = [];
      for (var c = 0; c < head.cells.length; c++) labels.push((head.cells[c].textContent || '').trim());
      for (var k = hi + 1; k < rows.length; k++) {
        var cells = rows[k].cells;
        for (var m = 0; m < cells.length; m++) {
          var cell = cells[m];
          if (cell.getAttribute('data-l') === null) cell.setAttribute('data-l', labels[m] || '');
        }
      }
    }
  }
  function soon() { try { labelTables(); } catch (e) { window.__khLblErr = String(e); } }
  window.KH_labelTables = soon;
  document.addEventListener('DOMContentLoaded', function () {
    soon();
    try {
      new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    window.addEventListener('load', soon);
    window.addEventListener('resize', soon);
  });
})();


/* ============================================================
   آخر موضع سماع + الألحان اللي الطالب خلّصها.
   بتتخزن على الجهاز نفسه، لكل كود طالب على حدة (والزائر باسم guest).
   ============================================================ */
(function () {
  var P = 'khors.pos.v1:', D = 'khors.done.v1:', M = 'khors.donemerged.v1:';
  /* السيرفر هو الأصل لما الطالب داخل بكوده. المحلي بقى نسخة سريعة للعرض. */
  function cloud() { return !!(window.KHCloud && window.KHCloud.on && window.KHCloud.on()); }
  function who() {
    var c = '';
    try { c = (window.KH && KH.store && KH.store.session && KH.store.session()) || ''; } catch (e) {}
    return c || 'guest';
  }
  function get(k, def) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  window.KHPOS = {
    who: who,
    getPos: function () { return get(P + who(), null); },
    setPos: function (o) { set(P + who(), o); },
    done: function () { var a = get(D + who(), []); return Array.isArray(a) ? a : []; },
    /* دمج علامات الجهاز القديمة مرة واحدة بس، وبعدها السيرفر هو المرجع */
    sync: function () {
      var code = who();
      if (code === 'guest' || !cloud()) return Promise.resolve(false);
      return window.KHCloud.doneList(code).then(function (rows) {
        if (!Array.isArray(rows)) return false;
        var srv = rows.map(function (r) { return r.hymn; });
        var mine = get(D + code, []);
        if (!Array.isArray(mine)) mine = [];
        if (!get(M + code, false)) {
          var add = mine.filter(function (id) { return srv.indexOf(id) < 0; });
          set(M + code, true);
          add.forEach(function (id) { window.KHCloud.setDone(code, id, true); });
          srv = srv.concat(add);
        }
        set(D + code, srv);
        return true;
      }).catch(function () { return false; });
    },
    markDone: function (id) {
      var a = window.KHPOS.done();
      if (a.indexOf(id) < 0) { a.push(id); set(D + who(), a); }
      var c = who();
      if (c !== 'guest' && cloud()) {
        var op = { k: 'done', p: { code: c, hymn: id, on: true } };
        if (window.KHq) window.KHq.run(op); else window.KHCloud.setDone(c, id, true);
      }
      return a;
    },
    unmarkDone: function (id) {
      var a = window.KHPOS.done().filter(function (x) { return x !== id; });
      set(D + who(), a);
      var c = who();
      if (c !== 'guest' && cloud()) {
        var op2 = { k: 'done', p: { code: c, hymn: id, on: false } };
        if (window.KHq) window.KHq.run(op2); else window.KHCloud.setDone(c, id, false);
      }
      return a;
    },
    isDone: function (id) { return window.KHPOS.done().indexOf(id) >= 0; }
  };
})();

/* ============================================================
   شبكة أمان الأخطاء + طابور الحفظ (أوفلاين)
   - أي خطأ غير متوقع بيظهر شريط أحمر بدل ما الصفحة تسكت.
   - أي حفظ (درجة / خلّصت / فتحة) بيتحفظ على الجهاز الأول، ولو النت
     قطع بيفضل في طابور ويرفع لوحده أول ما يرجع. مفيش حفظ بيضيع.
   ============================================================ */
(function () {
  'use strict';
  var QK = 'khors.q.v1', ERR = 'khors.lasterr.v1';

  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function toast(m) { try { window.KH.toast(m); } catch (e) {} }

  /* ---------- شريط الأخطاء ---------- */
  function errBar(msg) {
    var b = document.getElementById('kh-errbar');
    if (!b) {
      b = document.createElement('div');
      b.id = 'kh-errbar';
      b.innerHTML = '<span class="kh-eb-t"></span>' +
        '<button type="button" class="kh-eb-b">حدّث الصفحة</button>' +
        '<button type="button" class="kh-eb-x" aria-label="إغلاق">×</button>';
      document.body.appendChild(b);
      b.querySelector('.kh-eb-b').addEventListener('click', function () { location.reload(); });
      b.querySelector('.kh-eb-x').addEventListener('click', function () { b.classList.remove('on'); });
    }
    b.querySelector('.kh-eb-t').textContent = msg;
    b.classList.add('on');
  }
  function note(msg) { set(ERR, { m: String(msg || '').slice(0, 300), at: new Date().toISOString() }); }
  window.KH_errBar = errBar;
  window.KH_lastError = function () { return get(ERR, null); };

  window.addEventListener('error', function (e) {
    var m = (e && e.message) ? String(e.message) : '';
    if (!m || /Script error/i.test(m)) return;
    note(m);
    errBar('حصل خطأ غير متوقع — بياناتك اللي على الجهاز محفوظة. جرّب تحدّث الصفحة.');
  });
  window.addEventListener('unhandledrejection', function (e) {
    var m = '';
    try { m = String((e && e.reason && (e.reason.message || e.reason)) || ''); } catch (x) {}
    note('Promise: ' + m);
  });

  /* ---------- طابور الحفظ ---------- */
  function q() { var a = get(QK, []); return Array.isArray(a) ? a : []; }
  function qsave(a) { set(QK, a); badge(); }
  function key(o) { return o.k + '|' + ((o.p && o.p.code) || '') + '|' + ((o.p && o.p.hymn) || ''); }

  function badge() {
    var n = q().length, el = document.getElementById('kh-qbadge');
    if (!n) { if (el && el.parentNode) el.parentNode.removeChild(el); return; }
    if (!el) {
      el = document.createElement('button');
      el.id = 'kh-qbadge';
      el.type = 'button';
      el.addEventListener('click', function () { flush(true); });
      document.body.appendChild(el);
    }
    el.textContent = 'فيه ' + n + ' حفظ مستني الرفع — اضغط هنا';
  }

  function send(o) {
    var C = window.KHCloud;
    if (!C || !C.on()) return Promise.resolve(null);
    var p = (o && o.p) || {};
    if (o.k === 'grade') return C.grade(p.code, p.hymn, p.grade, p.comment);
    if (o.k === 'done') return C.setDone(p.code, p.hymn, !!p.on);
    if (o.k === 'open') return C.markOpen(p.code, p.hymn);
    return Promise.resolve(true);
  }

  var flushing = false;
  var QMAX = 200;

  /* فحص تعارض الدرجات وقت الرفع: لو السيرفر عنده درجة أحدث من وقت تعديلنا،
     الأحدث هو اللي يفضل (مش الأقدم زي قبل كده). لو الفحص نفسه فشل، بنرفع عادي. */
  function newerOnServer(o) {
    if (!o || o.k !== 'grade' || !o.at) return Promise.resolve(false);
    var C = window.KHCloud;
    if (!C || !C.on() || !C.meAt) return Promise.resolve(false);
    var hymn = o.p && o.p.hymn;
    /* المدة اللي عدّت من وقت التعديل — من ساعة الجهاز نفسها، فمش متأثرة بفرق الساعة
       بين الجهاز والسيرفر (لو ساعة الجهاز ورا، الفرق بين اللحظتين لسه صح). */
    var age = Date.now() - Number(o.at || 0);
    if (!(age >= 0)) age = 0;
    return C.meAt(o.p && o.p.code).then(function (res) {
      /* من غير وقت سيرفر ما نرميش أي حاجة — الحفظ يترفع عادي */
      if (!res || !res.srv) return false;
      var lag = res.got ? Math.max(0, Date.now() - res.got) : 0;
      var mineOnServer = res.srv - age - lag;
      var gs = (res.d && res.d.grades) || [];
      for (var j = 0; j < gs.length; j++) {
        if (gs[j] && String(gs[j].hymn) === String(hymn)) {
          /* هامش ٢ ثانية في الاتجاه الآمن: نرمي بس لو الأحدث على السيرفر أحدث بفارق واضح */
          return (Date.parse(gs[j].at) || 0) > mineOnServer + 2000;
        }
      }
      return false;
    }, function () { return false; });
  }

  /* جلسة المعلم سارية؟ (لو انتهت، مش هنرمي تعديلاته — بنحتفظ بيها ونطلب دخول تاني) */
  function sessionOk() {
    var C = window.KHCloud;
    if (!C || !C.on() || !C.getCode()) return Promise.resolve(false);
    if (!C.resume) return Promise.resolve(true);
    return C.resume().then(function (r) { return !!(r && r.ok); }, function () { return false; });
  }
  /* سجل محلي لأي حفظ اترمي فعلاً وليه — بيتعرض في لوحة الأدمن */
  function noteDrop(o, why) {
    try {
      var d = get('khors.dropped.v1', []);
      if (!Array.isArray(d)) d = [];
      d.push({ k: o.k, p: o.p, why: why || 'مرفوض', at: Date.now() });
      while (d.length > 50) d.shift();
      set('khors.dropped.v1', d);
    } catch (e) {}
  }
  window.KHdropped = function () { return get('khors.dropped.v1', []); };

  function flush(manual) {
    if (flushing) return Promise.resolve(false);
    var list = q();
    if (!list.length) { badge(); return Promise.resolve(true); }
    if (!navigator.onLine) {
      if (manual) toast('مفيش نت دلوقتي — الحفظ محفوظ وهيرفع لوحده أول ما النت يرجع');
      return Promise.resolve(false);
    }
    return doFlush(list, manual);
  }

  /* آخر مرة قلنا للمعلم إن الجلسة انتهت — مانكررش التنبيه كل ٤٥ ثانية */
  var saidExpiredAt = 0;
  function sayExpired() {
    if (Date.now() - saidExpiredAt < 10 * 60 * 1000) return;
    saidExpiredAt = Date.now();
    toast('جلسة الدخول انتهت — ادخل تاني والتعديلات المحفوظة هترفع لوحدها');
  }

  function doFlush(list, manual) {
    flushing = true;
    var kept = [], rejected = 0, skipped = 0, i = 0;
    return new Promise(function (resolve) {
      (function next() {
        if (i >= list.length) {
          flushing = false;
          qsave(kept);
          if (rejected) toast('فيه ' + rejected + ' حفظ اترفض من الموقع — اتأكد إن كودك صح');
          else if (skipped && manual) toast('فيه ' + skipped + ' تعديل قديم ما اترفعش — فيه تعديل أحدث منه على الموقع');
          else if (manual) toast(kept.length ? 'لسه مفيش نت كفاية — هجرّب تاني' : 'كل حاجة اترفعت ✓');
          resolve(true);
          return;
        }
        var o = list[i++];
        newerOnServer(o).then(function (skip) {
        if (skip) {
          /* فيه تعديل أحدث على الموقع — بنسيب الأحدث ونرمي تعديلنا القديم من الطابور */
          noteDrop(o, 'فيه تعديل أحدث على الموقع — الأحدث فضل');
          skipped++;
          next();
          return;
        }
        send(o).then(function (r) {
          /* السيرفر بيرجّع أحيانًا jsonb مش true — أي حاجة مش false وليست فاضية = اتكتبت. */
          if (r !== false && r != null) { next(); return; }
          if (r === false) {
            /* رفض: لو السبب إن جلسة المعلم خلصت، الحفظ يفضل مستني (مش بيترمي).
               الرفض النهائي بس هو اللي بيترمي وبيتسجل. */
            sessionOk().then(function (ok) {
              if (!ok) {
                kept.push(o);
                for (var j = i; j < list.length; j++) kept.push(list[j]);
                i = list.length;
                sayExpired();
              } else {
                rejected++; noteDrop(o, 'رفضه الموقع');
              }
              next();
            }, function () { kept.push(o); next(); });
            return;
          }
          o.tries = (o.tries || 0) + 1;
          kept.push(o);
          if (o.tries === 5) toast('فيه حفظ لسه مش راضي يرفع — اتأكد من النت وسيبه، هيرفع لوحده');
          next();
        }, function () { o.tries = (o.tries || 0) + 1; kept.push(o); next(); });
        });
      })();
    });
  }

  function enqueue(o) {
    /* وقت التعديل — بيستخدمه فحص التعارض وقت الرفع (الأحدث يغلب) */
    if (o && o.k === 'grade' && !o.at) o.at = Date.now();
    var list = q(), k = key(o), hit = false;
    for (var i = 0; i < list.length; i++) if (key(list[i]) === k) { list[i] = o; hit = true; }
    if (!hit) {
      if (list.length >= QMAX) {
        toast('الحفظ على الجهاز بقى مليان — وصّل النت عشان اللي متسجل يترفع الأول');
        return;
      }
      list.push(o);
    }
    qsave(list);
  }

  function run(o) {
    if (!navigator.onLine) { enqueue(o); return Promise.resolve(null); }
    return send(o).then(function (r) {
      if (r !== false && r != null) return true;   /* اتحفظ فعلًا — مش لازم يتحفظ على الجهاز كمان */
      if (r === false) { toast('مش مقبول — اتأكد من الكود وحاول تاني'); return false; }
      enqueue(o);
      return null;
    }, function () { enqueue(o); return null; });
  }

  window.KHq = { run: run, flush: flush, count: function () { return q().length; }, list: q };

  window.addEventListener('online', function () { flush(false); });
  document.addEventListener('DOMContentLoaded', function () {
    badge();
    if (q().length) setTimeout(function () { flush(false); }, 1200);
  });
  setInterval(function () { if (q().length && navigator.onLine) flush(false); }, 45000);

  /* ---------- عامل الخدمة: الموقع يفتح من غير نت ----------
     بيتسجل مرة واحدة، وبيخدم الصفحات من الكاش لو النت قطع.
     بيانات Supabase عمرها ما بتتخزن — القراءة والكتابة بيفضلوا شبكة/طابور. */
  try {
    /* شريط «فيه تحديث»: العامل الجديد بياخد السيطرة على الصفحة المفتوحة،
       فبدل ما المستخدم يفضل على نسخة قديمة لحد ما يقفل كل حاجة، نعرضله زرار تحديث. */
    function showUpdateBar() {
      if (document.getElementById('kh-upd')) return;
      var bar = document.createElement('div');
      bar.id = 'kh-upd';
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;inset-inline:12px;bottom:12px;z-index:9998;display:flex;gap:10px;' +
        'align-items:center;justify-content:space-between;background:#fffdf8;border:1px solid #e8dfcc;' +
        'border-radius:14px;padding:10px 14px;box-shadow:0 12px 30px rgba(80,60,20,.18);' +
        'font:inherit;font-size:13.5px;font-weight:800;color:#2b2721';
      var t = document.createElement('span');
      t.textContent = 'فيه نسخة جديدة من الموقع';
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'تحديث';
      b.style.cssText = 'min-height:44px;min-width:76px;padding:0 16px;border-radius:12px;border:1.5px solid #7a2130;' +
        'background:#7a2130;color:#fff;font:inherit;font-weight:800;cursor:pointer';
      b.onclick = function () { location.reload(); };
      bar.appendChild(t); bar.appendChild(b);
      document.body.appendChild(bar);
    }

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', function () {
        var hadCtrl = !!navigator.serviceWorker.controller;
        navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {});
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          if (!hadCtrl) return;          /* أول تثبيت مش تحديث */
          showUpdateBar();
        });
      });
    }
  } catch (e) {}

})();
