/**
 * Apps Script لكورس ألحان عيد الميلاد
 * ------------------------------------------------------------
 * ده الملف اللي بيتحط جوه جوجل شيت. مش بيتحط على الموقع.
 *
 * الخطوات (بالترتيب):
 * 1. افتح شيت جوجل جديد جوه حساب الخورس.
 * 2. Extensions ← Apps Script، وامسح اللي مكتوب، والصق الكود ده كله.
 * 3. غيّر SECRET تحت لأي كلمة تختارها.
 * 4. Run ← setup (هيطلب صلاحية، اقبلها). ده بيعمل الشيتات والعناوين.
 * 5. Deploy ← New deployment ← Web app
 *      Execute as: Me
 *      Who has access: Anyone
 *    وخد اللينك اللي آخره /exec.
 * 6. حط اللينك ده و SECRET في assets/js/config.js وحوّل sheet.enabled لـ true.
 */

var SECRET = 'غير-الكلمة-دي';

var STUDENTS = 'Students';
var GRADES = 'Grades';
var OPENS = 'Opens';
var HYMNS = 'hymns';          // تاب الألحان — الموقع بيقرا منه
var PHOTOS_FOLDER = 'صور طلبة الكورس';

/* ---------- إعداد الشيت ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = sheetNamed_(ss, STUDENTS, ['code', 'name', 'stage', 'age', 'phone', 'photo', 'at']);
  sheetNamed_(ss, GRADES, ['code', 'hymn', 'grade', 'comment', 'at']);
  sheetNamed_(ss, OPENS, ['code', 'hymn', 'at']);
  sheetNamed_(ss, HYMNS, HYMNS_HEADERS);
  folder_();
  return 'تم';
}

var HYMNS_HEADERS = ['id', 'title', 'track', 'yt', 'who', 'ord', 'lines', 'at'];

function sheetNamed_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}

function folder_() {
  var it = DriveApp.getFoldersByName(PHOTOS_FOLDER);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(PHOTOS_FOLDER);
}

/* ---------- استقبال ---------- */
function doPost(e) {
  var out = { ok: false };
  try {
    var body = JSON.parse(e.postData.contents);
    if (body.secret !== SECRET) return json_({ ok: false, error: 'bad secret' });
    var p = body.payload || {};
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (body.action === 'register') {
      var photoUrl = '';
      if (p.photo && p.photo.indexOf('data:image') === 0) {
        photoUrl = savePhoto_(p.code, p.photo);
      }
      sheetNamed_(ss, STUDENTS, ['code', 'name', 'stage', 'age', 'phone', 'photo', 'at'])
        .appendRow([p.code, p.name, p.stage, p.age, p.phone, photoUrl, new Date()]);
      out = { ok: true, photo: photoUrl };
    }

    if (body.action === 'open') {
      sheetNamed_(ss, OPENS, ['code', 'hymn', 'at']).appendRow([p.code, p.hymn, new Date()]);
      out = { ok: true };
    }

    if (body.action === 'hymn-save') {
      var hs = sheetNamed_(ss, HYMNS, HYMNS_HEADERS);
      var rows = hs.getDataRange().getValues();
      var row = -1;
      for (var j = 1; j < rows.length; j++) {
        if (String(rows[j][0]) === String(p.id)) { row = j + 1; break; }
      }
      var vals = [p.id, p.t || '', p.tr || '', p.yt || '', p.who || 'a', p.ord || '',
                  linesToText_(p.lines), new Date()];
      if (row > 0) hs.getRange(row, 1, 1, vals.length).setValues([vals]);
      else hs.appendRow(vals);
      out = { ok: true };
    }

    if (body.action === 'hymn-delete') {
      var hd = sheetNamed_(ss, HYMNS, HYMNS_HEADERS);
      var dr = hd.getDataRange().getValues();
      for (var k = dr.length - 1; k >= 1; k--) {
        if (String(dr[k][0]) === String(p.id)) hd.deleteRow(k + 1);
      }
      out = { ok: true };
    }

    if (body.action === 'grade') {
      var sh = sheetNamed_(ss, GRADES, ['code', 'hymn', 'grade', 'comment', 'at']);
      var data = sh.getDataRange().getValues();
      var found = -1;
      for (var i = 1; i < data.length; i++) {
        if (data[i][0] === p.code && data[i][1] === p.hymn) { found = i + 1; break; }
      }
      if (found > 0) sh.getRange(found, 3, 1, 3).setValues([[p.grade, p.comment, new Date()]]);
      else sh.appendRow([p.code, p.hymn, p.grade, p.comment, new Date()]);
      out = { ok: true };
    }
  } catch (err) {
    out = { ok: false, error: String(err) };
  }
  return json_(out);
}

/* ---------- قراءة ---------- */
function doGet(e) {
  var out = { ok: false };
  try {
    if (e.parameter.secret !== SECRET) return json_({ ok: false, error: 'bad secret' });
    if (e.parameter.action === 'hymns') {
      var ss2 = SpreadsheetApp.getActiveSpreadsheet();
      out = { ok: true, hymns: hymns_(ss2) };
    }

    if (e.parameter.action === 'list') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      out = {
        ok: true,
        students: rows_(ss, STUDENTS, ['code', 'name', 'stage', 'age', 'phone', 'photo', 'at']),
        grades: rows_(ss, GRADES, ['code', 'hymn', 'grade', 'comment', 'at'])
      };
    }
  } catch (err) {
    out = { ok: false, error: String(err) };
  }
  return json_(out);
}

/* ---------- الألحان ---------- */
function hymns_(ss) {
  var sh = ss.getSheetByName(HYMNS);
  if (!sh || sh.getLastRow() < 2) return [];
  var data = sh.getRange(2, 1, sh.getLastRow() - 1, HYMNS_HEADERS.length).getValues();
  return data.filter(function (r) { return String(r[0]).trim() !== ''; }).map(function (r) {
    return {
      id: String(r[0]),
      t: String(r[1]),
      tr: String(r[2] || 'ashiya'),
      yt: String(r[3] || ''),
      who: String(r[4] || 'a'),
      ord: Number(r[5]) || 0,
      lines: textToLines_(r[6])
    };
  });
}

/* النص: كل سطر في سطر، والبادئة م: (المعلم) خ: (الخورس) ك: (الكل) */
function textToLines_(txt) {
  return String(txt || '').split('\n').map(function (l) { return l.trim(); }).filter(function (l) {
    return l !== '';
  }).map(function (l) {
    var w = 'a';
    var m = l.match(/^(م|خ|ك)\s*[:：]\s*(.+)$/);
    if (m) { w = m[1] === 'م' ? 'm' : (m[1] === 'خ' ? 'c' : 'a'); l = m[2]; }
    return { w: w, x: l };
  });
}

function linesToText_(lines) {
  if (!lines || !lines.length) return '';
  return lines.map(function (l) {
    return (l.w === 'm' ? 'م: ' : (l.w === 'c' ? 'خ: ' : 'ك: ')) + l.x;
  }).join('\n');
}

function rows_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var data = sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues();
  return data.map(function (r) {
    var o = {};
    headers.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

/* ---------- الصور ---------- */
function savePhoto_(code, dataUrl) {
  var m = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
  if (!m) return '';
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], code + '.' + m[1].split('/')[1]);
  var f = folder_().createFile(blob);
  f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return f.getUrl();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
