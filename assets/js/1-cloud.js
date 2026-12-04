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

  function on() { return !!(C.url && C.key); }
  function hdr() {
    return { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json' };
  }
  function getCode() { try { return sessionStorage.getItem(CODE_KEY) || ''; } catch (e) { return ''; } }
  function setCode(c) { try { if (c) sessionStorage.setItem(CODE_KEY, c); else sessionStorage.removeItem(CODE_KEY); } catch (e) {} }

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
  function save(item) { return rpc('save_hymn', { p_code: getCode(), p_hymn: item }); }
  function remove(id) { return rpc('delete_hymn', { p_code: getCode(), p_id: id }); }

  window.KHCloud = { on: on, list: list, check: check, save: save, remove: remove, getCode: getCode, setCode: setCode };
})();
