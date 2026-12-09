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
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return ar(m) + ':' + (s < 10 ? '0' : '') + ar(s);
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
  /* مسار «البرمون» اتشال من الكورس. أي لحن لسه متسجل عليه
     بيتحول لمسار «رفع بخور عشية وباكر» بدل ما يختفي من اللستة. */
  function normTr(h) {
    if (!h || h.tr !== 'baramon') return h;
    var c = {};
    for (var k in h) c[k] = h[k];
    c.tr = 'ashiya';
    return c;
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
      if (CLOUD) return window.KHCloud.grade(code, hymnId, val, comment || '');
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
      if (CLOUD) return window.KHCloud.markOpen(code, hymnId);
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
    return {
      id: h.id || ('x' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100)),
      t: String(h.t || '').trim(),
      tr: h.tr || 'ashiya',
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
  }

  /* بعد أي تغيير: لو السيرفر رفض أو مش متاح، نقول للمعلم ونرجّع اللي على السيرفر */
  function cloudDo(p) {
    if (!p || !window.KHCloud || !window.KHCloud.on()) return;
    p.then(function (ok) {
      if (ok !== true) {
        toast(ok === false ? 'الكود مش مقبول، التعديل ماتحفظش. اطلع وادخل تاني' : 'مفيش نت، التعديل ماتحفظش على السيرفر');
      }
      catalog.reload();
    });
  }
  function cloudSave(item) { cloudDo(window.KHCloud && window.KHCloud.save(item)); }

  var catalog = {
    list: function () { return sortHymns(read(CAT, []).map(normTr)); },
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
        rows = (Array.isArray(rows) ? rows : []).map(normTr);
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
  var repainted = false;
  document.addEventListener('khors:catalog', function () {
    if (repainted) return;
    if (DATA.HYMNS.length === window.__khCount) return;
    repainted = true;
    location.reload();
  });

  /* ---------- اللحن ---------- */
  function hymn(id) {
    for (var i = 0; i < DATA.HYMNS.length; i++) if (DATA.HYMNS[i].id === id) return DATA.HYMNS[i];
    return null;
  }
  function track(id) {
    for (var i = 0; i < DATA.TRACKS.length; i++) if (DATA.TRACKS[i].id === id) return DATA.TRACKS[i];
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
  var PAGES = [
    { id: 'courses', href: 'index.html', label: 'الكورسات' },
    { id: 'student', href: 'student.html', label: 'صفحتي' },
    { id: 'honor', href: 'honor.html', label: 'لوحة الشرف' },
    { id: 'admin', href: 'admin.html', label: 'لوحة المعلم', ghost: true }
  ];
  function renderShell() {
    var active = document.body.getAttribute('data-page') || 'course';
    var head = document.createElement('header');
    head.className = 'site-head';
    head.innerHTML =
      '<div class="wrap in">' +
        '<a class="brand" href="index.html">' +
          '<img class="mark" src="assets/img/12-logo-44.webp" alt="" width="44" height="44" sizes="44px" ' +
            'srcset="assets/img/12-logo-44.webp 1x, assets/img/13-logo-88.webp 2x, assets/img/14-logo-132.webp 3x" ' +
            'decoding="async">' +
          '<span class="t"><b>' + esc(CFG.choirName) + '</b><span>' + esc(CFG.churchLine) + '</span></span>' +
        '</a>' +
        '<nav class="nav">' + PAGES.map(function (p) {
          return '<a href="' + p.href + '" class="' + (p.id === active ? 'on' : '') + (p.ghost ? ' ghost' : '') + '">' + p.label + '</a>';
        }).join('') + '</nav>' +
      '</div>';
    document.body.insertBefore(head, document.body.firstChild);

    var foot = document.createElement('footer');
    foot.innerHTML =
      '<div class="wrap">' +
        '<div class="f-brand"><img src="assets/img/12-logo-44.webp" alt="" width="30" height="30" decoding="async">' +
          '<span class="f-name">' + esc(CFG.choirName) + '</span></div>' +
        '<span class="f-line">' + esc(CFG.churchLine) + '</span>' +
        '<span class="f-priv">لينك خاص — مش في جوجل. من فضلك متحطوش في مكان عام.</span>' +
        '<div class="foot-admin">للمعلم: <a href="admin.html">لوحة المعلم</a></div></div>';
    document.body.appendChild(foot);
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
    store: store, hymn: hymn, track: track, linesOf: linesOf, indexOf: indexOf, courseTotal: courseTotal,
    catalog: catalog, whoLabel: WHO, ytId: ytId, sortHymns: sortHymns,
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
          if (!d) { store.purgeLocal(sc0); store.clear(); location.reload(); }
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
      if (c !== 'guest' && cloud()) window.KHCloud.setDone(c, id, true);
      return a;
    },
    unmarkDone: function (id) {
      var a = window.KHPOS.done().filter(function (x) { return x !== id; });
      set(D + who(), a);
      var c = who();
      if (c !== 'guest' && cloud()) window.KHCloud.setDone(c, id, false);
      return a;
    },
    isDone: function (id) { return window.KHPOS.done().indexOf(id) >= 0; }
  };
})();
