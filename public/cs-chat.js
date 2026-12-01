// AyaSoft CS Bubble Chat Popup — terhubung langsung ke sistem Ticket CS (/api/tickets) & FAQ cepat.
// Juga menyediakan API global: LiveChat.open(), LiveChat.close(), LiveChat.toggle(), LiveChat.isOpen().
(function () {
  if (window.__ayaCsChatLoaded) return;
  window.__ayaCsChatLoaded = true;

  const FAQ = [
    {
      label: "Cara aktifkan bot",
      reply:
        "1. Pilih paket di halaman Pricing & selesaikan pembayaran QRIS.\n2. Masuk ke Dashboard → pilih platform (WhatsApp / Telegram / Discord).\n3. Scan QR / masukkan token bot, lalu bot langsung aktif 24/7!",
    },
    {
      label: "Kendala pembayaran QRIS",
      reply:
        "Pembayaran QRIS diverifikasi otomatis dalam 10–30 detik setelah transfer berhasil. Jika saldo sudah terpotong tapi paket belum aktif, tulis kode pesananmu di chat ini supaya langsung dicek admin.",
    },
    {
      label: "Bot Telegram / Discord",
      reply:
        "Untuk Telegram, buat bot di @BotFather lalu tempel tokennya di menu Config Telegram. Untuk Discord, ambil Bot Token di Discord Developer Portal lalu masukkan di Config Discord.",
    },
    {
      label: "Tanya Admin CS",
      reply:
        "Silakan ketik pertanyaan atau kendalamu di kolom pesan di bawah ya! Pesanmu langsung masuk ke tim CS AyaSoft dan akan dibalas di sini.",
    },
  ];

  const css = `
#ayaCsWrap{position:fixed;right:20px;bottom:20px;z-index:9998;font-family:inherit}
#ayaCsBtn{width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#6366f1,#4f46e5);color:#fff;box-shadow:0 10px 28px rgba(79,70,229,.42);transition:transform .2s ease,box-shadow .2s ease;position:relative}
#ayaCsBtn:hover{transform:translateY(-2px) scale(1.04);box-shadow:0 14px 34px rgba(79,70,229,.52)}
#ayaCsBtn:active{transform:scale(.96)}
#ayaCsBtn svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#ayaCsBadge{position:absolute;top:-3px;right:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#ef4444;color:#fff;font-size:11px;font-weight:700;display:none;align-items:center;justify-content:center;border:2px solid #0f172a}
#ayaCsBadge.show{display:flex}
#ayaCsBox{position:fixed;right:20px;bottom:88px;width:360px;max-width:calc(100vw - 24px);height:500px;max-height:calc(100vh - 110px);border-radius:18px;overflow:hidden;display:flex;flex-direction:column;background:var(--card,#111827);color:var(--text,#f8fafc);border:1px solid var(--border,rgba(148,163,184,.22));box-shadow:0 24px 60px rgba(0,0,0,.45);opacity:0;transform:translateY(14px) scale(.97);pointer-events:none;transition:opacity .2s ease,transform .2s ease;z-index:9999}
#ayaCsBox.open{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}
.ayacs-head{padding:14px 16px;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-shrink:0}
.ayacs-brand{display:flex;align-items:center;gap:10px;min-width:0}
.ayacs-ava{width:36px;height:36px;border-radius:12px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex-shrink:0}
.ayacs-title{font-size:14px;font-weight:700;line-height:1.2}
.ayacs-sub{font-size:11.5px;opacity:.9;display:flex;align-items:center;gap:5px;margin-top:2px}
.ayacs-dot{width:7px;height:7px;border-radius:50%;background:#4ade80;display:inline-block}
.ayacs-head-act{display:flex;align-items:center;gap:6px}
.ayacs-hbtn{background:rgba(255,255,255,.16);color:#fff;border:0;border-radius:8px;padding:5px 8px;font-size:11.5px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:4px}
.ayacs-hbtn:hover{background:rgba(255,255,255,.28)}
.ayacs-body{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--bg,#0b1120)}
.ayacs-body::-webkit-scrollbar{width:5px}
.ayacs-body::-webkit-scrollbar-thumb{background:rgba(148,163,184,.28);border-radius:99px}
.ayacs-msg{max-width:85%;padding:9px 12px;border-radius:14px;font-size:13px;line-height:1.48;white-space:pre-wrap;word-break:break-word}
.ayacs-msg.bot{align-self:flex-start;background:var(--card,#1e293b);color:var(--text,#f1f5f9);border:1px solid var(--border,rgba(148,163,184,.18));border-bottom-left-radius:4px}
.ayacs-msg.user{align-self:flex-end;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;border-bottom-right-radius:4px}
.ayacs-meta{font-size:10px;opacity:.65;margin-top:4px;display:block}
.ayacs-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
.ayacs-chip{background:var(--card,#1e293b);color:var(--text,#e2e8f0);border:1px solid var(--border,rgba(99,102,241,.35));border-radius:999px;padding:6px 11px;font-size:12px;cursor:pointer;transition:background .15s,border-color .15s}
.ayacs-chip:hover{background:rgba(99,102,241,.18);border-color:#6366f1}
.ayacs-foot{padding:10px 12px;background:var(--card,#111827);border-top:1px solid var(--border,rgba(148,163,184,.18));display:flex;gap:8px;align-items:center;flex-shrink:0}
.ayacs-inp{flex:1;min-width:0;border-radius:10px;border:1px solid var(--border,rgba(148,163,184,.25));background:var(--bg,#0f172a);color:var(--text,#f8fafc);padding:9px 12px;font-size:13px;outline:none}
.ayacs-inp:focus{border-color:#6366f1}
.ayacs-send{border:0;border-radius:10px;background:#6366f1;color:#fff;padding:9px 13px;font-size:13px;font-weight:600;cursor:pointer;flex-shrink:0}
.ayacs-send:hover{background:#4f46e5}
.ayacs-send:disabled{opacity:.55;cursor:not-allowed}
.ayacs-login{padding:12px;text-align:center;font-size:12.5px;background:var(--card,#111827);border-top:1px solid var(--border,rgba(148,163,184,.18));display:flex;align-items:center;justify-content:space-between;gap:8px}
.ayacs-login a{background:#6366f1;color:#fff;text-decoration:none;padding:7px 12px;border-radius:8px;font-weight:600;font-size:12px;white-space:nowrap}
@media (max-width:520px){
  #ayaCsWrap{right:14px;bottom:14px}
  #ayaCsBox{right:12px;left:12px;width:auto;bottom:78px;height:70vh}
}
`;

  function init() {
    if (!document.body) return;

    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    const wrap = document.createElement("div");
    wrap.id = "ayaCsWrap";
    wrap.innerHTML = `
      <div id="ayaCsBox" role="dialog" aria-label="CS AyaSoft Live Chat">
        <div class="ayacs-head">
          <div class="ayacs-brand">
            <div class="ayacs-ava">CS</div>
            <div>
              <div class="ayacs-title">CS AyaSoft</div>
              <div class="ayacs-sub"><span class="ayacs-dot"></span> Online · Siap membantu</div>
            </div>
          </div>
          <div class="ayacs-head-act">
            <a id="ayaCsWa" class="ayacs-hbtn" href="#" target="_blank" rel="noopener" style="display:none">WA</a>
            <a class="ayacs-hbtn" href="ticket" title="Buka halaman Ticket">Tiket</a>
            <button id="ayaCsClose" class="ayacs-hbtn" type="button" aria-label="Tutup">✕</button>
          </div>
        </div>
        <div id="ayaCsBody" class="ayacs-body"></div>
        <form id="ayaCsForm" class="ayacs-foot" style="display:none">
          <input id="ayaCsInp" class="ayacs-inp" type="text" placeholder="Tulis pesan ke CS..." maxlength="1500" autocomplete="off" />
          <button id="ayaCsSend" class="ayacs-send" type="submit">Kirim</button>
        </form>
        <div id="ayaCsLogin" class="ayacs-login" style="display:none">
          <span>Login untuk kirim chat langsung ke CS Admin.</span>
          <a href="login">Login</a>
        </div>
      </div>
      <button id="ayaCsBtn" type="button" aria-label="Buka CS Live Chat" title="Hubungi CS AyaSoft">
        <svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        <span id="ayaCsBadge"></span>
      </button>
    `;
    document.body.appendChild(wrap);

    const box = document.getElementById("ayaCsBox");
    const btn = document.getElementById("ayaCsBtn");
    const closeBtn = document.getElementById("ayaCsClose");
    const body = document.getElementById("ayaCsBody");
    const form = document.getElementById("ayaCsForm");
    const inp = document.getElementById("ayaCsInp");
    const sendBtn = document.getElementById("ayaCsSend");
    const loginBar = document.getElementById("ayaCsLogin");
    const badge = document.getElementById("ayaCsBadge");
    const waLink = document.getElementById("ayaCsWa");

    let opened = false;
    let loggedIn = null;
    let activeTicketId = null;
    let pollTimer = null;
    let localNotes = [];

    function fmtTime(ts) {
      if (!ts) return "";
      try {
        return new Date(ts).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      } catch {
        return "";
      }
    }

    function appendBubble(who, text, meta) {
      const div = document.createElement("div");
      div.className = "ayacs-msg " + (who === "user" ? "user" : "bot");
      div.textContent = text;
      if (meta) {
        const sp = document.createElement("span");
        sp.className = "ayacs-meta";
        sp.textContent = meta;
        div.appendChild(sp);
      }
      body.appendChild(div);
    }

    function renderFaqChips() {
      const chips = document.createElement("div");
      chips.className = "ayacs-chips";
      FAQ.forEach((item) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ayacs-chip";
        b.textContent = item.label;
        b.onclick = () => {
          localNotes.push({ by: "user", text: item.label, at: Date.now() });
          localNotes.push({ by: "bot", text: item.reply, at: Date.now() });
          renderMessages(lastTicketMsgs);
          if (item.label === "Tanya Admin CS" && loggedIn) {
            inp.focus();
          }
        };
        chips.appendChild(b);
      });
      body.appendChild(chips);
    }

    let lastTicketMsgs = [];

    function renderMessages(ticketMsgs) {
      lastTicketMsgs = Array.isArray(ticketMsgs) ? ticketMsgs : [];
      body.innerHTML = "";
      appendBubble(
        "bot",
        "Halo! Selamat datang di CS AyaSoft.\nPilih topik cepat di bawah atau langsung tulis pesanmu — tim admin siap bantu."
      );
      renderFaqChips();

      lastTicketMsgs.forEach((m) => {
        const who = m.by === "user" ? "user" : "bot";
        const label = m.by === "user" ? "Kamu" : (m.name || "Admin CS");
        appendBubble(who, m.text || "", `${label} · ${fmtTime(m.at)}`);
      });

      localNotes.forEach((m) => {
        appendBubble(m.by, m.text, m.by === "user" ? "Kamu" : "Info Cepat");
      });

      body.scrollTop = body.scrollHeight;
    }

    async function loadPayWa() {
      try {
        const r = await fetch("/api/pay/info", { credentials: "same-origin" });
        if (!r.ok) return;
        const d = await r.json();
        if (d && d.wa) {
          waLink.href = `https://wa.me/${String(d.wa).replace(/\D/g, "")}?text=${encodeURIComponent("Halo CS AyaSoft, saya butuh bantuan.")}`;
          waLink.style.display = "inline-flex";
        }
      } catch {}
    }

    async function checkUnread() {
      try {
        const r = await fetch("/api/tickets/unread", { credentials: "same-origin" });
        if (!r.ok) return;
        const d = await r.json();
        const n = Number(d?.count || d?.unread || 0);
        if (n > 0 && !opened) {
          badge.textContent = n > 9 ? "9+" : String(n);
          badge.classList.add("show");
        } else {
          badge.classList.remove("show");
        }
      } catch {}
    }

    async function syncTicket() {
      try {
        const r = await fetch("/api/tickets", { credentials: "same-origin" });
        if (r.status === 401 || r.status === 403) {
          loggedIn = false;
          form.style.display = "none";
          loginBar.style.display = "flex";
          renderMessages([]);
          return;
        }
        if (!r.ok) return;
        loggedIn = true;
        form.style.display = "flex";
        loginBar.style.display = "none";

        const data = await r.json();
        const list = Array.isArray(data?.tickets) ? data.tickets : [];
        const openTicket = list.find((t) => t.status !== "closed");
        if (openTicket) {
          activeTicketId = openTicket.id;
          const r2 = await fetch(`/api/tickets/${encodeURIComponent(activeTicketId)}`, { credentials: "same-origin" });
          if (r2.ok) {
            const d2 = await r2.json();
            renderMessages(d2?.ticket?.messages || []);
            badge.classList.remove("show");
            return;
          }
        } else {
          activeTicketId = null;
        }
        renderMessages([]);
      } catch {
        if (loggedIn === null) {
          loggedIn = false;
          form.style.display = "none";
          loginBar.style.display = "flex";
          renderMessages([]);
        }
      }
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = inp.value.trim();
      if (text.length < 2) return;
      sendBtn.disabled = true;
      inp.disabled = true;
      try {
        if (activeTicketId) {
          const r = await fetch(`/api/tickets/${encodeURIComponent(activeTicketId)}/reply`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: text }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            localNotes.push({ by: "bot", text: d.error || "Gagal mengirim pesan.", at: Date.now() });
            renderMessages(lastTicketMsgs);
          } else {
            inp.value = "";
            localNotes = [];
            renderMessages(d?.ticket?.messages || lastTicketMsgs);
          }
        } else {
          const msg = text.length < 5 ? text + " (Live Chat CS)" : text;
          const r = await fetch("/api/tickets", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subject: "Live Chat CS",
              category: "lainnya",
              priority: "sedang",
              message: msg,
            }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            localNotes.push({ by: "bot", text: d.error || "Gagal membuat chat CS.", at: Date.now() });
            renderMessages(lastTicketMsgs);
          } else {
            inp.value = "";
            localNotes = [];
            activeTicketId = d?.ticket?.id || null;
            renderMessages(d?.ticket?.messages || []);
          }
        }
      } catch {
        localNotes.push({ by: "bot", text: "Koneksi bermasalah, coba lagi sebentar.", at: Date.now() });
        renderMessages(lastTicketMsgs);
      } finally {
        sendBtn.disabled = false;
        inp.disabled = false;
        inp.focus();
      }
    });

    function open() {
      opened = true;
      box.classList.add("open");
      badge.classList.remove("show");
      syncTicket();
      if (!pollTimer) {
        pollTimer = setInterval(() => {
          if (opened && loggedIn) syncTicket();
        }, 10000);
      }
    }

    function close() {
      opened = false;
      box.classList.remove("open");
    }

    function toggle() {
      if (opened) close();
      else open();
    }

    function isOpen() {
      return opened;
    }

    btn.addEventListener("click", toggle);
    closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && opened) close();
    });

    window.LiveChat = { open, close, toggle, isOpen };

    loadPayWa();
    checkUnread();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
