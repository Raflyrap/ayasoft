/* AyaSoft: menu "Install aplikasi" selalu tersedia di drawer halaman aplikasi.
   - Jika browser sudah siap memasang (beforeinstallprompt), tombol langsung memunculkan dialog pasang.
   - Jika belum, tombol menampilkan petunjuk sesuai perangkat (Android / iPhone).
   - Tidak tampil saat aplikasi sudah berjalan sebagai aplikasi terpasang. */
(function () {
  var deferred = null;
  var isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    var link = document.getElementById("ayaInstallLink");
    if (link) link.style.display = "";
  });
  window.addEventListener("appinstalled", function () {
    deferred = null;
    var link = document.getElementById("ayaInstallLink");
    if (link) link.remove();
  });

  function toast(msg) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.setAttribute("role", "status");
    Object.assign(t.style, {
      position: "fixed", left: "50%", bottom: "calc(24px + env(safe-area-inset-bottom, 0px))", transform: "translateX(-50%)",
      zIndex: "99999", background: "var(--surface)", color: "var(--text)", padding: "12px 18px", borderRadius: "14px",
      boxShadow: "var(--su-raise)", fontSize: "14px", maxWidth: "88vw", textAlign: "center", lineHeight: "1.5"
    });
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 5200);
  }

  function instructions() {
    var ua = navigator.userAgent || "";
    if (/iphone|ipad|ipod/i.test(ua)) return "Di iPhone: tekan tombol Bagikan lalu pilih \"Tambah ke Layar Utama\".";
    if (/android/i.test(ua)) return "Di Android: buka menu browser (⋮) lalu pilih \"Instal aplikasi\" atau \"Tambahkan ke layar utama\".";
    return "Buka menu browser lalu pilih \"Instal AyaSoft\" atau \"Tambahkan ke layar utama\".";
  }

  function addLink() {
    var nav = document.querySelector("#drawer nav.nav");
    if (!nav || document.getElementById("ayaInstallLink")) return;
    var a = document.createElement("a");
    a.className = "nav-link";
    a.id = "ayaInstallLink";
    a.href = "#";
    a.innerHTML = '<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>Install aplikasi';
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var drawer = document.getElementById("drawer");
      if (drawer) drawer.classList.remove("open");
      var overlay = document.getElementById("overlay");
      if (overlay) overlay.classList.remove("open");
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.catch(function () {}).finally(function () { deferred = null; a.style.display = "none"; });
      } else {
        toast(instructions());
      }
    });
    if (!deferred) a.style.display = "";
    // Tampilkan di bagian "Utama" yang selalu terbuka, sesudah Changelog (atau di akhir jika tidak ada).
    var anchor = nav.querySelector('a[href="changelog"]');
    if (anchor) anchor.insertAdjacentElement("afterend", a); else nav.appendChild(a);
  }

  if (isStandalone) return;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addLink);
  else addLink();
})();
