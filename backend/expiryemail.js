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

// stage: 3 | 1 | 0
function buildMail(stage, platform, expiresAt) {
  const label = PLATFORM_LABEL[platform] || platform;
  const when = new Date(expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const title = stage === 0 ? "Paket Kamu Sudah Berakhir" : "Paket Kamu Akan Berakhir";
  const badge = stage === 0 ? "EXPIRED" : "REMINDER";
  const text = stage === 0
    ? `Paket bot ${label} kamu sudah berakhir pada ${when}. Perpanjang sekarang agar bot aktif kembali dan database bot tidak hilang. Terimakasih!`
    : `Paket bot ${label} kamu akan berakhir dalam ${stage} hari (${when}). Perpanjang sekarang agar bot tetap aktif dan database bot tidak hilang. Terimakasih!`;
  const subject = stage === 0 ? `Paket ${label} kamu sudah berakhir` : `Paket ${label} kamu berakhir dalam ${stage} hari`;
  const link = `${SITE_URL}/pricing.html`;
  const html = `<!doctype html><html lang="id"><body style="margin:0;background:#d9dfec;font-family:Arial,Helvetica,sans-serif;color:#232744">
<div style="max-width:520px;margin:0 auto;padding:28px 14px">
 <div style="background:#f7f9fd;border-radius:20px;padding:34px 28px;box-shadow:0 10px 22px -10px rgba(90,102,150,.45),4px 4px 12px rgba(140,150,185,.3)">
  <div style="text-align:center;margin-bottom:20px">
   <div style="display:inline-block;background:#14123a;border-radius:22px;padding:16px 22px;box-shadow:0 6px 14px -4px rgba(20,18,58,.5)"><img src="cid:aslogo" alt="AyaSoft" width="120" style="display:block;width:120px;height:auto;border:0"></div>
   <div style="margin-top:14px"><span style="display:inline-block;background:#e6eaf4;color:#5b5ef4;font-size:11px;font-weight:700;letter-spacing:1px;padding:6px 14px;border-radius:99px">${badge}</span></div>
  </div>
  <h1 style="margin:0 0 12px;font-size:22px;text-align:center;color:#232744">${title}</h1>
  <p style="margin:0 0 26px;font-size:14px;line-height:1.7;color:#3f4466;text-align:center">${esc(text)}</p>
  <div style="text-align:center;margin-bottom:26px"><a href="${link}" style="display:inline-block;background:#5b5ef4;background-image:linear-gradient(135deg,#5b5ef4,#8b5cf6);color:#fff;text-decoration:none;font-weight:700;padding:14px 36px;border-radius:14px;box-shadow:0 6px 14px -5px rgba(91,94,244,.7)">Perpanjang Sekarang</a></div>
  <p style="font-size:12px;line-height:1.6;color:#5f6684;margin:0 0 18px;text-align:center">Tombol tidak berfungsi? Salin tautan ini ke browser kamu:<br><a href="${link}" style="color:#5b5ef4">${link}</a></p>
  <div style="background:#e6eaf4;border-radius:14px;padding:16px 18px;font-size:13px;line-height:1.6;color:#3f4466;box-shadow:inset 2px 2px 6px rgba(120,132,175,.35),inset -2px -2px 5px rgba(255,255,255,.9)"><b style="color:#232744">Butuh bantuan?</b><br>Ada pertanyaan soal perpanjangan? <a href="${SITE_URL}/ticket.html" style="color:#5b5ef4;font-weight:600">Hubungi tim kami</a>, kami siap membantu.</div>
 </div>
 <p style="text-align:center;font-size:11px;color:#5f6684;margin:16px 0 0">© AyaSoft · Platform Bot WhatsApp, Telegram &amp; Discord</p>
</div></body></html>`;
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
const LOGO = path.join(__dirname, "assets", "as-logo.png");

function buildRaw(cfg, to, mail) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
  const bRel = "rel_" + id, bAlt = "alt_" + id;
  let logo = null; try { logo = fs.readFileSync(LOGO); } catch {}
  const h = [
    `From: ${cfg.from}`, `To: ${to}`, `Reply-To: ${cfg.from}`, `Subject: =?UTF-8?B?${Buffer.from(mail.subject).toString("base64")}?=`,
    `Date: ${new Date().toUTCString()}`, `Message-ID: <${id}@ayasoft.my.id>`, "MIME-Version: 1.0",
    "X-Auto-Response-Suppress: OOF, AutoReply",
    `Content-Type: multipart/related; boundary="${bRel}"`, "",
    `--${bRel}`, `Content-Type: multipart/alternative; boundary="${bAlt}"`, "",
    `--${bAlt}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(mail.text), "",
    `--${bAlt}`, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(mail.html), "",
    `--${bAlt}--`, "",
  ];
  if (logo) h.push(`--${bRel}`, "Content-Type: image/png", "Content-Transfer-Encoding: base64", "Content-ID: <aslogo>", 'Content-Disposition: inline; filename="as-logo.png"', "", b64(logo), "");
  h.push(`--${bRel}--`);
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
  const subject = "Atur ulang kata sandi AyaSoft";
  const text = `Halo ${name}, kami menerima permintaan atur ulang kata sandi. Buka tautan ini (berlaku 30 menit): ${link}\nJika bukan kamu, abaikan email ini.`;
  const html = `<!doctype html><html lang="id"><body style="margin:0;background:#d9dfec;font-family:Arial,Helvetica,sans-serif;color:#232744">
<div style="max-width:520px;margin:0 auto;padding:28px 14px">
 <div style="background:#f7f9fd;border-radius:20px;padding:34px 28px;box-shadow:0 10px 22px -10px rgba(90,102,150,.45),4px 4px 12px rgba(140,150,185,.3)">
  <div style="text-align:center;margin-bottom:20px">
   <div style="display:inline-block;background:#14123a;border-radius:22px;padding:16px 22px"><img src="cid:aslogo" alt="AyaSoft" width="120" style="display:block;width:120px;height:auto;border:0"></div>
   <div style="margin-top:14px"><span style="display:inline-block;background:#e6eaf4;color:#5b5ef4;font-size:11px;font-weight:700;letter-spacing:1px;padding:6px 14px;border-radius:99px">KATA SANDI</span></div>
  </div>
  <h1 style="margin:0 0 12px;font-size:22px;text-align:center">Atur Ulang Kata Sandi</h1>
  <p style="margin:0 0 26px;font-size:14px;line-height:1.7;color:#3f4466;text-align:center">Halo ${esc(name)}, kami menerima permintaan untuk mengatur ulang kata sandi akun AyaSoft kamu. Tautan berlaku selama 30 menit.</p>
  <div style="text-align:center;margin-bottom:26px"><a href="${link}" style="display:inline-block;background:#5b5ef4;background-image:linear-gradient(135deg,#5b5ef4,#8b5cf6);color:#fff;text-decoration:none;font-weight:700;padding:14px 36px;border-radius:14px">Atur Kata Sandi Baru</a></div>
  <p style="font-size:12px;line-height:1.6;color:#5f6684;margin:0 0 18px;text-align:center">Tombol tidak berfungsi? Salin tautan ini ke browser kamu:<br><a href="${link}" style="color:#5b5ef4;word-break:break-all">${link}</a></p>
  <div style="background:#e6eaf4;border-radius:14px;padding:16px 18px;font-size:13px;line-height:1.6;color:#3f4466"><b style="color:#232744">Bukan kamu?</b><br>Abaikan email ini. Kata sandi kamu tidak berubah sebelum tautan dibuka dan kata sandi baru disimpan.</div>
 </div>
</div></body></html>`;
  return { subject, html, text };
}

module.exports = { start, buildMail, sendMail, buildResetMail, configured: () => !!loadConfig() };
