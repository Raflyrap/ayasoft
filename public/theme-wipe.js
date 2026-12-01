/* AyaSoft: animasi ganti tema (lingkaran menyebar dari tombol #themeBtn) untuk semua halaman.
   - Memakai View Transitions API: teks dan kartu tetap terlihat selama animasi.
   - Browser yang belum mendukung langsung ganti tema tanpa animasi.
   - ayaWipe(btn, goLight, apply): jalankan animasi, panggil apply() di tengah transisi.
   - Halaman dengan class "light" pada body ditangani otomatis.
   - Tombol dengan atribut data-own-theme ditangani sendiri oleh halamannya.
   - Setelah tema berganti, event "aya-theme-change" dikirim ke document. */
(function () {
  var busy = false;

  var style = document.createElement("style");
  style.textContent =
    "html.aya-theme-switching,html.aya-theme-switching *{transition:none!important;animation-play-state:paused!important}" +
    "::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal;}" +
    "::view-transition-old(root){z-index:0}::view-transition-new(root){z-index:1}";
  document.head.appendChild(style);

  function reduceMotion() {
    return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  window.ayaWipe = function (btn, goLight, apply) {
    var notify = function () { document.dispatchEvent(new Event("aya-theme-change")); };
    if (busy) return;
    if (reduceMotion() || !btn || !btn.getBoundingClientRect || !document.startViewTransition) {
      apply(); notify(); return;
    }

    busy = true;
    // Matikan transisi CSS selama animasi agar warna latar tidak ikut bergerak (muncul sebagai kotak).
    document.documentElement.classList.add("aya-theme-switching");
    var r = btn.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var from = "circle(0px at " + x + "px " + y + "px)";
    var to = "circle(" + end + "px at " + x + "px " + y + "px)";

    var t;
    try {
      t = document.startViewTransition(function () { apply(); });
    } catch (err) {
      apply(); notify(); busy = false;
      document.documentElement.classList.remove("aya-theme-switching"); return;
    }
    t.ready.then(function () {
      document.documentElement.animate(
        [{ clipPath: from }, { clipPath: to }],
        { duration: 1200, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(function () {});
    var end2 = function () {
      document.documentElement.classList.remove("aya-theme-switching");
      busy = false; notify();
    };
    t.finished.then(end2, end2);
  };

  // Halaman dengan class "light" pada body: tangkap klik sebelum handler lama halaman jalan.
  document.addEventListener("click", function (e) {
    var t = e.target;
    var btn = t && t.closest ? t.closest("#themeBtn") : null;
    if (!btn || btn.hasAttribute("data-own-theme")) return;
    e.stopImmediatePropagation();
    // Lepas fokus dari tombol setelah diklik agar tidak ada bingkai biru yang tertinggal.
    if (e.detail > 0 && btn.blur) btn.blur();
    var goLight = !document.body.classList.contains("light");
    window.ayaWipe(btn, goLight, function () {
      document.body.classList.toggle("light", goLight);
    });
  }, true);
})();
