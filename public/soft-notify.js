/* AyaSoft: notifikasi di ikon lonceng.
   - Titik hijau di lonceng muncul saat ada pemberitahuan yang belum dibaca.
   - Mendeteksi pembaruan aplikasi otomatis (server mengirim "versi" lewat /api/version):
       * halaman masih lama      -> "Pembaruan tersedia" + tombol Muat ulang
       * baru saja diperbarui    -> "Aplikasi sudah diperbarui"
   - Di browser (bukan aplikasi terpasang) ada tombol "Install / unduh APK".
   - Lencana di ikon aplikasi (Badging API) dipasang bila didukung perangkat. */
(function () {
  var bell = document.getElementById("bellBtn");
  var pop = document.getElementById("notifPop");
  if (!bell || !pop) return;

  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  var K_SEEN = "ayaSeenVer", K_READ = "ayaNotifRead";

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function readSet() { try { return JSON.parse(lsGet(K_READ) || "[]"); } catch (e) { return []; } }
  function isRead(id) { return readSet().indexOf(id) !== -1; }
  function markRead(id) {
    var r = readSet();
    if (r.indexOf(id) === -1) { r.push(id); lsSet(K_READ, JSON.stringify(r.slice(-60))); }
  }

  // ---- gaya: titik hijau + tombol kecil
  var css = document.createElement("style");
  css.textContent =
    "#bellBtn{position:relative;overflow:visible}" +
    "#bellBtn .aya-dot{position:absolute;top:-5px;right:-5px;width:13px;height:13px;border-radius:50%;background:#22c55e;pointer-events:none;" +
    "box-shadow:0 0 0 3px var(--bg,#111423),0 0 8px rgba(34,197,94,.7);animation:ayaDot 1.8s ease-in-out infinite}" +
    "@keyframes ayaDot{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}" +
    "@media (prefers-reduced-motion:reduce){#bellBtn .aya-dot{animation:none}}" +
    "#ayaNotifList .notif{border-bottom:1px solid var(--border,rgba(128,128,128,.2))}" +
    "#ayaNotifList .notif.unread h4::before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:#22c55e;margin-right:7px;vertical-align:middle}" +
    "#ayaNotifList .aya-acts{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 8px}" +
    "#ayaNotifList .aya-nbtn{font:inherit;font-size:12.5px;font-weight:600;padding:8px 14px;border-radius:12px;border:0;cursor:pointer;" +
    "background:var(--surface,#1e2339);color:var(--link,#7c83ff);box-shadow:var(--su-raise-sm,none)}" +
    "#ayaNotifList .aya-nbtn:active{box-shadow:var(--su-inset,none)}";
  document.head.appendChild(css);

  var dot = document.createElement("span");
  dot.className = "aya-dot"; dot.hidden = true; dot.setAttribute("aria-hidden", "true");
  bell.appendChild(dot);

  var list = document.createElement("div");
  list.id = "ayaNotifList";
  var head = pop.querySelector(".pop-head");
  if (head) head.insertAdjacentElement("afterend", list); else pop.insertBefore(list, pop.firstChild);

  // Pesan statis bawaan halaman ikut dihitung (id dari judulnya).
  var staticEl = pop.querySelector(".notif:not([data-aya])");
  var staticId = staticEl ? "s:" + ((staticEl.querySelector("h4") || {}).textContent || "info") : null;

  var loadedVer = null, serverVer = null;

  function items() {
    var out = [];
    if (serverVer && loadedVer && serverVer !== loadedVer) {
      out.push({
        id: "stale:" + serverVer, title: "Pembaruan tersedia",
        text: "Versi baru AyaSoft sudah rilis. Muat ulang supaya fitur terbarunya terpakai.",
        acts: [{ label: "Muat ulang", run: function () { reloadNow(serverVer); } }]
      });
    } else if (loadedVer && lsGet(K_SEEN) && lsGet(K_SEEN) !== loadedVer) {
      out.push({
        id: "upd:" + loadedVer, title: "Aplikasi sudah diperbarui",
        text: "Kamu sudah memakai versi terbaru. Lihat apa saja yang baru di Changelog.",
        acts: [{ label: "Lihat Changelog", href: "changelog" }]
      });
    }
    if (!standalone && out.length && typeof window.ayaInstallApk === "function") {
      out[0].acts.push({ label: "Install / unduh APK", run: function () { window.ayaInstallApk(); } });
    }
    return out;
  }

  function render() {
    var its = items();
    list.innerHTML = "";
    var unread = 0;
    its.forEach(function (it) {
      var un = !isRead(it.id);
      if (un) unread++;
      var el = document.createElement("div");
      el.className = "notif" + (un ? " unread" : ""); el.setAttribute("data-aya", "1");
      var h = document.createElement("h4"); h.textContent = it.title;
      var p = document.createElement("p"); p.textContent = it.text;
      el.appendChild(h); el.appendChild(p);
      if (it.acts && it.acts.length) {
        var box = document.createElement("div"); box.className = "aya-acts";
        it.acts.forEach(function (a) {
          var b = document.createElement(a.href ? "a" : "button");
          b.className = "aya-nbtn"; b.textContent = a.label;
          if (a.href) b.href = a.href; else { b.type = "button"; b.addEventListener("click", a.run); }
          box.appendChild(b);
        });
        el.appendChild(box);
      }
      list.appendChild(el);
    });
    if (staticId && !isRead(staticId)) unread++;
    dot.hidden = unread === 0;
    bell.setAttribute("aria-label", unread ? "Notifikasi, " + unread + " belum dibaca" : "Notifikasi");
    try {
      if (navigator.setAppBadge) { if (unread) navigator.setAppBadge(unread).catch(function () {}); else navigator.clearAppBadge().catch(function () {}); }
    } catch (e) {}
  }

  function readAll() {
    items().forEach(function (it) { markRead(it.id); });
    if (staticId) markRead(staticId);
    if (loadedVer) lsSet(K_SEEN, loadedVer);
    render();
  }

  function reloadNow(ver) {
    markRead("stale:" + ver); lsSet(K_SEEN, ver);
    var go = function () { location.reload(); };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).then(go, go);
    } else go();
  }

  function check(first) {
    fetch("/api/version", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.v) return;
      serverVer = d.v;
      if (first) {
        loadedVer = d.v;
        if (!lsGet(K_SEEN)) lsSet(K_SEEN, d.v); // pemakai baru: tidak perlu pemberitahuan
      }
      render();
    }).catch(function () { render(); });
  }

  var mr = document.getElementById("markRead");
  if (mr) mr.addEventListener("click", readAll);
  bell.addEventListener("click", function () { setTimeout(function () { if (pop.classList.contains("open")) check(false); }, 0); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) check(false); });
  setInterval(function () { if (!document.hidden) check(false); }, 5 * 60 * 1000);

  render();
  check(true);
})();
