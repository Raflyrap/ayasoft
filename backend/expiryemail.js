// Email pengingat masa aktif paket AyaSoft.
// Tahap: 3 hari sebelum habis, 1 hari sebelum habis, dan saat sudah habis.
// Tiap (user, platform, tahap, masa aktif) hanya dikirim sekali.
//
// ENV yang dipakai (isi di panel Pterodactyl -> Startup):
//   SMTP_HOST (mis. smtp.gmail.com), SMTP_PORT (465), SMTP_USER, SMTP_PASS (App Password),
//   MAIL_FROM (mis. "AyaSoft <notification@ayasoft.my.id>"), SITE_URL (mis. https://ayasoft.my.id)
const fs = require("fs");
const path = require("path");

const SITE_URL = (process.env.SITE_URL || "https://ayasoft.my.id").replace(/\/$/, "");
const DAY = 86400000;
const PLATFORM_LABEL = { whatsapp: "WhatsApp", telegram: "Telegram", discord: "Discord" };

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

const LOGO_URL = `${SITE_URL}/assets/logo-ayasoft.png`;

function renderEmailShell({ badge, badgeBg, badgeColor, title, introHtml, ctaText, ctaLink, noteTitle, noteHtml }) {
  return `<!doctype html>
<html lang="id">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#eef2f7;padding:32px 14px">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 12px 32px rgba(15,23,42,.08)">
          <tr>
            <td align="center" style="background:#0f1229;background-image:linear-gradient(135deg,#0f1229 0%,#1e1b4b 55%,#312e81 100%);padding:30px 28px 26px">
              <img src="${LOGO_URL}" alt="AyaSoft" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:contain;border:0;margin:0 auto 10px">
              <div style="font-size:20px;font-weight:800;letter-spacing:-.3px;color:#ffffff">Aya<span style="color:#a5b4fc">soft.</span></div>
              <div style="font-size:12px;color:#c7d2fe;margin-top:4px;letter-spacing:.3px">Platform Bot WhatsApp, Telegram &amp; Discord</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 30px 28px">
              <div style="text-align:center;margin-bottom:16px">
                <span style="display:inline-block;background:${badgeBg};color:${badgeColor};font-size:11px;font-weight:700;letter-spacing:1.1px;padding:6px 14px;border-radius:999px;text-transform:uppercase">${badge}</span>
              </div>
              <h1 style="margin:0 0 12px;font-size:23px;line-height:1.3;font-weight:800;color:#0f172a;text-align:center">${title}</h1>
              <p style="margin:0 0 26px;font-size:14.5px;line-height:1.7;color:#475569;text-align:center">${introHtml}</p>
              <div style="text-align:center;margin:0 0 26px">
                <a href="${ctaLink}" style="display:inline-block;background:#4f46e5;background-image:linear-gradient(135deg,#4f46e5,#7c3aed);color:#ffffff;text-decoration:none;font-size:14.5px;font-weight:700;padding:14px 34px;border-radius:12px;letter-spacing:.2px">${ctaText}</a>
              </div>
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #4f46e5;border-radius:12px;padding:14px 16px;margin:0 0 22px">
                <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:4px">${noteTitle}</div>
                <div style="font-size:12.5px;line-height:1.6;color:#475569">${noteHtml}</div>
              </div>
              <div style="border-top:1px solid #f1f5f9;padding-top:16px;text-align:center">
                <p style="margin:0 0 6px;font-size:12px;color:#64748b">Tombol tidak berfungsi? Salin &amp; buka tautan berikut di browser:</p>
                <a href="${ctaLink}" style="font-size:12px;color:#4f46e5;word-break:break-all;text-decoration:none">${ctaLink}</a>
              </div>
            </td>
          </tr>
        </table>
        <p style="margin:18px 0 0;font-size:11.5px;color:#64748b;text-align:center">
          &copy; ${new Date().getFullYear()} AyaSoft &middot; <a href="${SITE_URL}" style="color:#4f46e5;text-decoration:none">ayasoft.my.id</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// stage: 3 | 1 | 0
function buildMail(stage, platform, expiresAt) {
  const label = PLATFORM_LABEL[platform] || platform;
  const when = new Date(expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const title = stage === 0 ? "Paket Kamu Sudah Berakhir" : "Paket Kamu Akan Berakhir";
  const badge = stage === 0 ? "EXPIRED" : "REMINDER";
  const text = stage === 0
    ? `Paket bot ${label} kamu sudah berakhir pada ${when}. Perpanjang sekarang agar bot aktif kembali dan database bot tidak hilang. Terima kasih!`
    : `Paket bot ${label} kamu akan berakhir dalam ${stage} hari (${when}). Perpanjang sekarang agar bot tetap aktif dan database bot tidak hilang. Terima kasih!`;
  const subject = stage === 0 ? `Paket ${label} kamu sudah berakhir` : `Paket ${label} kamu berakhir dalam ${stage} hari`;
  const link = `${SITE_URL}/pricing.html`;
  const html = renderEmailShell({
    badge,
    badgeBg: stage === 0 ? "#fee2e2" : "#eef2ff",
    badgeColor: stage === 0 ? "#dc2626" : "#4f46e5",
    title,
    introHtml: esc(text),
    ctaText: "Perpanjang Sekarang",
    ctaLink: link,
    noteTitle: "Butuh bantuan?",
    noteHtml: `Ada pertanyaan soal perpanjangan paket? <a href="${SITE_URL}/ticket.html" style="color:#4f46e5;font-weight:600;text-decoration:none">Hubungi tim CS AyaSoft</a>, kami siap membantu.`,
  });
  return { subject, html, text: `${text}\n\nPerpanjang: ${link}` };
}

// Konfigurasi: backend/mail-config.json, DATA_DIR/smtp.json (dari Admin Panel), atau ENV SMTP_*
function loadConfig() {
  let f = {};
  try { f = JSON.parse(fs.readFileSync(path.join(__dirname, "mail-config.json"), "utf8")); } catch {}
  if (!f.host || !f.user || !f.pass) {
    try {
      const { DATA_DIR } = require("./config");
      const s = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "smtp.json"), "utf8"));
      if (s && s.host && s.user && s.pass) f = s;
    } catch {}
  }
  const c = {
    host: process.env.SMTP_HOST || f.host, port: Number(process.env.SMTP_PORT || f.port || 465),
    user: process.env.SMTP_USER || f.user, pass: process.env.SMTP_PASS || f.pass,
    from: process.env.MAIL_FROM || f.from,
  };
  if (c.pass) c.pass = String(c.pass).replace(/\s+/g, ""); // App Password Gmail sering tertempel dengan spasi
  // Gmail memaksa alamat pengirim = akun login; nama tampilan boleh bebas.
  const nm = String(c.from || "").replace(/<[^>]*>/g, "").replace(/[\w.+-]+@[\w.-]+/g, "").replace(/["']/g, "").trim() || "AyaSoft";
  if (/gmail\.com$/i.test(c.host || "") || /smtp\.gmail\.com/i.test(c.host || "") || !c.from || !/<[^>]+@[^>]+>/.test(c.from)) c.from = `${nm} <${c.user}>`;
  return c.host && c.user && c.pass && !/ISI_/.test(c.pass) ? c : null;
}

// Klien SMTP minimal (TLS langsung, port 465), tanpa dependensi.
function smtpSend(cfg, to, raw) {
  const tls = require("tls");
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host, rejectUnauthorized: process.env.SMTP_INSECURE !== "1" });
    sock.setTimeout(30000, () => { sock.destroy(); reject(new Error("SMTP timeout")); });
    let buf = "", waiter = null;
    sock.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split("\r\n");
      const last = lines[lines.length - 2];
      if (lines.length > 1 && last && /^\d{3} /.test(last) && waiter) { const w = waiter; waiter = null; const r = buf; buf = ""; w(r); }
    });
    sock.on("error", reject);
    const read = () => new Promise((r) => { waiter = r; });
    const cmd = async (line, ok) => {
      if (line !== null) sock.write(line + "\r\n");
      const r = await read();
      if (!r.startsWith(String(ok))) throw new Error(`SMTP ${line ? line.split(" ")[0] : "connect"}: ${r.trim()}`);
    };
    const addr = (x) => (String(x).match(/<([^>]+)>/) || [null, String(x)])[1];
    (async () => {
      await cmd(null, 220);
      await cmd("EHLO ayasoft.my.id", 250);
      await cmd("AUTH LOGIN", 334);
      await cmd(Buffer.from(cfg.user).toString("base64"), 334);
      await cmd(Buffer.from(cfg.pass).toString("base64"), 235);
      await cmd(`MAIL FROM:<${addr(cfg.from)}>`, 250);
      await cmd(`RCPT TO:<${to}>`, 250);
      await cmd("DATA", 354);
      sock.write(raw.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..") + "\r\n.\r\n");
      const r = await read();
      if (!r.startsWith("250")) throw new Error("SMTP DATA: " + r.trim());
      sock.write("QUIT\r\n"); sock.end(); resolve();
    })().catch((e) => { sock.destroy(); reject(e); });
  });
}

const b64 = (x) => Buffer.from(x).toString("base64").replace(/.{76}/g, "$&\r\n");
// Pure multipart/alternative (plain text + HTML) tanpa lampiran CID agar tidak muncul ikon lampiran di Gmail.
function buildRaw(cfg, to, mail) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
  const bAlt = "alt_" + id;
  const h = [
    `From: ${cfg.from}`,
    `To: ${to}`,
    `Reply-To: ${cfg.from}`,
    `Subject: =?UTF-8?B?${Buffer.from(mail.subject).toString("base64")}?=`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${id}@ayasoft.my.id>`,
    "MIME-Version: 1.0",
    "X-Auto-Response-Suppress: OOF, AutoReply",
    `Content-Type: multipart/alternative; boundary="${bAlt}"`,
    "",
    `--${bAlt}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(mail.text),
    "",
    `--${bAlt}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(mail.html),
    "",
    `--${bAlt}--`,
  ];
  return h.join("\r\n");
}

async function sendMail(to, mail) {
  const cfg = loadConfig();
  if (!cfg) throw new Error("SMTP belum diatur: isi backend/mail-config.json");
  return smtpSend(cfg, to, buildRaw(cfg, to, mail));
}

function stageFor(expiresAt, now) {
  const left = expiresAt - now;
  if (left <= 0) return left > -7 * DAY ? 0 : null; // email "habis" hanya dalam 7 hari setelah berakhir
  if (left <= 1 * DAY) return 1;
  if (left <= 3 * DAY) return 3;
  return null;
}

/**
 * start({ dataDir, getUsers, getAccess, intervalMs })
 *  - getUsers(): array user ({ id, email, ... })
 *  - getAccess(user, platform): { active, expiresAt } (pakai auth.getAccess)
 */
function start({ dataDir, getUsers, getAccess, platforms = ["whatsapp", "telegram", "discord"], intervalMs = 3 * 3600 * 1000 }) {
  const file = path.join(dataDir, "expiry-email-sent.json");
  let sent = {};
  try { sent = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const save = () => { try { fs.writeFileSync(file, JSON.stringify(sent)); } catch {} };

  async function tick() {
    if (!loadConfig()) return;
    const now = Date.now();
    for (const u of getUsers()) {
      if (!u || !u.email) continue;
      for (const p of platforms) {
        let a; try { a = getAccess(u, p); } catch { continue; }
        if (!a || !a.expiresAt) continue;
        const stage = stageFor(a.expiresAt, now);
        if (stage === null) continue;
        const key = `${u.id}:${p}:${a.expiresAt}:${stage}`;
        if (sent[key]) continue;
        try {
          await sendMail(u.email, buildMail(stage, p, a.expiresAt));
          sent[key] = now; save();
        } catch (e) { console.error("[expiryemail]", u.email, e.message); }
      }
    }
  }
  // Email tes: buat file backend/test-email.txt berisi satu alamat email, lalu restart.
  // Dua email contoh (Reminder dan Expired) dikirim sekali, lalu file dihapus.
  const testFile = path.join(__dirname, "test-email.txt");
  try {
    const to = fs.readFileSync(testFile, "utf8").trim();
    fs.rmSync(testFile, { force: true });
    if (to) (async () => {
      try {
        await sendMail(to, buildMail(3, "whatsapp", Date.now() + 3 * DAY));
        await sendMail(to, buildMail(0, "whatsapp", Date.now() - DAY));
        console.log("[expiryemail] email tes terkirim ke", to);
      } catch (e) { console.error("[expiryemail] email tes gagal:", e.message); }
    })();
  } catch {}
  tick().catch(() => {});
  return setInterval(() => tick().catch(() => {}), intervalMs);
}

function buildResetMail(name, link) {
  const who = name ? esc(name) : "Pengguna";
  const subject = "Atur Ulang Kata Sandi Akun AyaSoft";
  const text = `Halo ${name || "Pengguna"},\n\nKami menerima permintaan untuk mengatur ulang kata sandi akun AyaSoft kamu.\nBuka tautan berikut (berlaku 30 menit, sekali pakai):\n${link}\n\nJika bukan kamu yang meminta, abaikan saja email ini.`;
  const html = renderEmailShell({
    badge: "KEAMANAN AKUN",
    badgeBg: "#eef2ff",
    badgeColor: "#4f46e5",
    title: "Atur Ulang Kata Sandi",
    introHtml: `Halo <b>${who}</b>, kami menerima permintaan untuk mengatur ulang kata sandi akun AyaSoft kamu. Klik tombol di bawah untuk membuat kata sandi baru (berlaku <b>30 menit</b>, sekali pakai).`,
    ctaText: "Atur Kata Sandi Baru",
    ctaLink: link,
    noteTitle: "Bukan kamu yang meminta?",
    noteHtml: "Abaikan saja email ini. Kata sandi akun kamu tetap aman dan tidak akan berubah selama tautan di atas tidak dibuka.",
  });
  return { subject, html, text };
}

module.exports = { start, buildMail, sendMail, buildResetMail, configured: () => !!loadConfig() };
