/* ============================================================
   الإعدادات — الملف الوحيد اللي المفروض تعدّل فيه
   ============================================================ */
window.KHORS_CONFIG = {

  // اسم الخورس والكنيسة (بيظهروا في الهيدر والفوتر)
  choirName: 'شمامسة كنيسة العذراء مريم برك الخيام',
  churchLine: 'كورس ألحان قداس عيد الميلاد 2027',

  /* رقم واتساب المعلم جرجس — بالصيغة الدولية من غير + ومن غير مسافات
     مثال: 201012345678
     سايبه فاضي عن قصد: لحد ما تحطه، زرار «سمّع» بيعرض الرسالة
     جوه الصفحة بدل ما يفتح واتساب. */
  teacherWhatsApp: '201212557396',

  /* كود دخول لوحة المعلم (أي كلمة تختارها انت والمعلم)
     سايبه فاضي عن قصد: لحد ما تحطه، اللوحة بتفتح بوضع التجربة
     وبتبيّن تنبيه إنها مفتوحة. */
  adminCode: '',  // الكود بقى على السيرفر مش هنا

  /* الفيديوهات بقت على يوتيوب وبتشتغل جوه الصفحة.
     كود الفيديو لكل لحن بيتحط في data.js في السطر yt.
     الصوت (اختياري) لسه ملفات على الموقع نفسه. */
  audioPath: 'assets/audio/',

  /* ربط جوجل شيت — مقفول دلوقتي
     لما تعمل حساب الجوجل وتنشر Apps Script، حط هنا:
       enabled: true
       url: 'https://script.google.com/macros/s/XXXX/exec'
       secret: 'نفس الكلمة اللي في Code.gs'
     لحد ساعتها الموقع بيخزن على الموبايل نفسه (localStorage). */
  /* المخزن المشترك (Supabase) — بيخلّي الألحان تظهر لكل الطلبة على أي جهاز */
  cloud: {
    url: 'https://eauyqlywglpqyamcspdf.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhdXlxbHl3Z2xwcXlhbWNzcGRmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNjk4MjMsImV4cCI6MjExMTk0NTgyM30.BDQdUxqjvzqiNp2kH32e7JX1UpbAHOka1_ts8P52wV4'
  },

  sheet: {
    enabled: false,
    url: '',
    secret: ''
  }
};

/* تحميل المخزن المشترك (cloud.js) في كل الصفحات من غير ما نعدّل كل صفحة.
   لازم يتحمّل هنا، قبل app.js، عشان الألحان تتقرا من السيرفر أول ما الصفحة تفتح. */
document.write('<script src="assets/js/cloud.js"><\/script>');
