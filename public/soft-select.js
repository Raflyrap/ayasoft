/* AyaSoft: ganti <select> bawaan dengan dropdown soft surface UI.
   <select> asli tetap ada (disembunyikan) agar .value, event "change", dan kode lama tetap jalan. */
(function () {
  if (window.__sxLoaded) return; window.__sxLoaded = true;
  var openWrap = null, openPanel = null, activeIdx = -1, seq = 0;

  function selLabel(sel) {
    var o = sel.options[sel.selectedIndex];
    return o ? o.text : "";
  }

  function syncWrap(wrap) {
    var sel = wrap.__sel;
    var lab = wrap.querySelector(".sx-label"), txt = selLabel(sel) || "\u00a0";
    if (lab.textContent !== txt) lab.textContent = txt;
    var btn = wrap.querySelector(".sx-btn");
    if (btn.disabled !== sel.disabled) btn.disabled = sel.disabled;
    wrap.classList.toggle("sx-disabled", sel.disabled);
  }

  function buildPanel(wrap) {
    var sel = wrap.__sel;
    var panel = document.createElement("div");
    panel.className = "sx-panel";
    panel.setAttribute("role", "listbox");
    Array.prototype.forEach.call(sel.options, function (o, i) {
      var it = document.createElement("div");
      it.className = "sx-item" + (o.disabled ? " sx-off" : "") + (i === sel.selectedIndex ? " sx-sel" : "");
      it.setAttribute("role", "option");
      it.setAttribute("aria-selected", i === sel.selectedIndex ? "true" : "false");
      it.dataset.i = i;
      it.textContent = o.text;
      panel.appendChild(it);
    });
    return panel;
  }

  function positionPanel(wrap, panel) {
    var r = wrap.querySelector(".sx-btn").getBoundingClientRect();
    var vh = window.innerHeight, space = vh - r.bottom - 12, up = space < 200 && r.top > space;
    panel.style.minWidth = r.width + "px";
    panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - r.width - 8)) + "px";
    panel.style.maxHeight = Math.max(120, Math.min(300, up ? r.top - 16 : space)) + "px";
    if (up) { panel.style.top = "auto"; panel.style.bottom = (vh - r.top + 6) + "px"; }
    else { panel.style.bottom = "auto"; panel.style.top = (r.bottom + 6) + "px"; }
  }

  function setActive(i) {
    if (!openPanel) return;
    var items = openPanel.querySelectorAll(".sx-item:not(.sx-off)");
    if (!items.length) return;
    activeIdx = Math.max(0, Math.min(items.length - 1, i));
    Array.prototype.forEach.call(items, function (el, k) { el.classList.toggle("sx-hot", k === activeIdx); });
    items[activeIdx].scrollIntoView({ block: "nearest" });
  }

  function close() {
    if (!openWrap) return;
    openWrap.classList.remove("sx-open");
    openPanel.remove();
    openWrap.querySelector(".sx-btn").setAttribute("aria-expanded", "false");
    openWrap = openPanel = null; activeIdx = -1;
  }

  function open(wrap) {
    if (openWrap === wrap) return close();
    close();
    syncWrap(wrap);
    openWrap = wrap;
    openPanel = buildPanel(wrap);
    document.body.appendChild(openPanel);
    positionPanel(wrap, openPanel);
    wrap.classList.add("sx-open");
    wrap.querySelector(".sx-btn").setAttribute("aria-expanded", "true");
    var cur = wrap.__sel.selectedIndex;
    setActive(cur >= 0 ? cur : 0);
  }

  function choose(wrap, idx) {
    var sel = wrap.__sel;
    if (idx < 0 || sel.options[idx].disabled) return;
    if (sel.selectedIndex !== idx) {
      sel.selectedIndex = idx;
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    syncWrap(wrap);
    close();
    wrap.querySelector(".sx-btn").focus();
  }

  function enhance(sel) {
    if (sel.dataset.sx || sel.multiple || sel.size > 1) return;
    sel.dataset.sx = "1";
    var wrap = document.createElement("div");
    wrap.className = "sx-wrap " + (sel.className || "");
    if (sel.style.width) wrap.style.width = sel.style.width;
    if (sel.style.minWidth) wrap.style.minWidth = sel.style.minWidth;
    if (sel.style.flex) wrap.style.flex = sel.style.flex;
    wrap.__sel = sel;
    wrap.innerHTML = '<button type="button" class="sx-btn" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="sx-label"></span>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>';
    var btn = wrap.querySelector(".sx-btn");
    if (sel.id) btn.id = "sx-" + sel.id;
    if (sel.getAttribute("aria-label")) btn.setAttribute("aria-label", sel.getAttribute("aria-label"));
    sel.parentNode.insertBefore(wrap, sel);
    sel.style.display = "none";
    sel.setAttribute("aria-hidden", "true");
    sel.tabIndex = -1;
    syncWrap(wrap);
    btn.addEventListener("click", function (e) { e.stopPropagation(); open(wrap); });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (openWrap !== wrap) open(wrap);
        else if (e.key === "ArrowDown") setActive(activeIdx + 1);
        else if (e.key === "ArrowUp") setActive(activeIdx - 1);
        else { var it = openPanel.querySelectorAll(".sx-item")[activeIdx]; if (it) choose(wrap, +it.dataset.i); }
      } else if (e.key === "Escape" || e.key === "Tab") close();
    });
    sel.addEventListener("change", function () { syncWrap(wrap); });
  }

  document.addEventListener("click", function (e) {
    if (!openPanel) return;
    if (e.target.closest(".sx-panel")) {
      var it = e.target.closest(".sx-item");
      if (it && !it.classList.contains("sx-off")) choose(openWrap, +it.dataset.i);
      return;
    }
    close();
  });
  document.addEventListener("mousemove", function (e) {
    if (!openPanel) return;
    var it = e.target.closest && e.target.closest(".sx-item");
    if (it && !it.classList.contains("sx-off")) {
      var items = Array.prototype.slice.call(openPanel.querySelectorAll(".sx-item:not(.sx-off)"));
      setActive(items.indexOf(it));
    }
  });
  window.addEventListener("resize", close);
  window.addEventListener("scroll", function (e) { if (openPanel && !openPanel.contains(e.target)) close(); }, true);

  var mo = null, busy = false;
  function scan() {
    busy = true;
    if (mo) mo.disconnect();
    document.querySelectorAll("select").forEach(enhance);
    document.querySelectorAll(".sx-wrap").forEach(function (w) {
      if (!w.__sel.isConnected) { if (openWrap === w) close(); w.remove(); }
      else syncWrap(w);
    });
    if (mo) mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    busy = false;
  }

  mo = new MutationObserver(function () { if (!busy) scan(); });
  function start() { scan(); mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
