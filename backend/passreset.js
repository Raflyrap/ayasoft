// Lupa kata sandi tanpa email: user minta reset -> admin buat link sekali pakai (30 menit) -> user set sandi baru.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const TTL = 30 * 60 * 1000;
const createMailer = require("./mailer");
const ex = require("./expiryemail"); // email HTML bertema AyaSoft lewat backend/mail-config.json

module.exports = function mountPassReset(app, admin, { auth, DATA_DIR, audit }) {
  const FILE = path.join(DATA_DIR, "resets.json");
  const mailer = createMailer(DATA_DIR);
  const mailOn = () => ex.configured() || mailer.configured();
  // Alamat dasar link reset dikunci (bukan dari header Host) agar tidak bisa dipalsukan.
  // Ubah lewat env PUBLIC_URL atau file public-url.txt di folder data.
  const baseUrl = () => {
    let u = process.env.PUBLIC_URL;
    if (!u) { try { u = fs.readFileSync(path.join(DATA_DIR, "public-url.txt"), "utf8"); } catch {} }
    u = String(u || "https://ayasoft.my.id").trim().replace(/\/+$/, "");
    return /^https?:\/\/[^\s/]+$/.test(u) ? u : "https://ayasoft.my.id";
  };
  let db;
  try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { db = {}; }
  db.requests = db.requests || [];
  db.tokens = db.tokens || {};
  const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(db)); } catch (e) { console.error("[reset] gagal simpan:", e.message); } };
  const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
  const prune = () => {
    const now = Date.now();
    for (const k of Object.keys(db.tokens)) if (db.tokens[k].exp < now) delete db.tokens[k];
    db.requests = db.requests.filter((r) => now - r.ts < 7 * 24 * 3600 * 1000).slice(-200);
  };
  const adminWa = () => { try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, "payments.json"), "utf8")).settings?.wa || ""; } catch { return ""; } };

  const hits = new Map();
  const limited = (key, max) => {
    const now = Date.now();
    const h = hits.get(key);
    if (!h || now - h.start > 3600000) { hits.set(key, { start: now, n: 1 }); return false; }
    return ++h.n > max;
  };
  setInterval(() => { const t = Date.now(); for (const [k, v] of hits) if (t - v.start > 3600000) hits.delete(k); }, 600000).unref();

  app.get("/api/auth/forgot-mode", (_req, res) => res.json({ auto: mailOn() }));

  // Publik: minta reset. Jawaban selalu sama agar email tidak bisa ditebak.
  app.post("/api/auth/forgot", (req, res) => {
    if (limited("f|" + req.ip, 30)) return res.status(429).json({ error: "Terlalu banyak permintaan. Coba lagi nanti." });
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Email tidak valid." });
    const u = auth.listUsers().find((x) => x.email === email);
    if (u && !db.requests.some((r) => r.userId === u.id && Date.now() - r.ts < 10 * 1000)) {
      db.requests.push({ userId: u.id, email, ts: Date.now() });
      prune();
      if (mailOn()) {
        const token = crypto.randomBytes(24).toString("hex");
        for (const k of Object.keys(db.tokens)) if (db.tokens[k].userId === u.id) delete db.tokens[k];
        db.tokens[sha(token)] = { userId: u.id, exp: Date.now() + TTL };
        const url = `${baseUrl()}/forgot#t=${token}`;
        const send = ex.configured()
          ? ex.sendMail(email, ex.buildResetMail(u.name || "", url))
          : mailer.send({ to: email, subject: "Atur ulang kata sandi AyaSoft", text: `Halo,\n\nKami menerima permintaan untuk mengatur ulang kata sandi akun AyaSoft kamu.\nBuka link ini (berlaku 30 menit, sekali pakai):\n\n${url}\n\nJika bukan kamu yang meminta, abaikan email ini.` });
        send.catch((e) => console.error("[reset] gagal kirim email:", e.message));
      }
      save();
    }
    res.json({ ok: true, wa: adminWa(), auto: mailOn() });
  });

  // Publik: pakai link dari admin untuk set sandi baru.
  app.post("/api/auth/reset", (req, res) => {
    if (limited("r|" + req.ip, 10)) return res.status(429).json({ error: "Terlalu sering. Coba lagi dalam 1 jam." });
    const token = String(req.body?.token || "");
    const password = String(req.body?.password || "");
    if (password.length < 8 || password.length > 16) return res.status(400).json({ error: "Kata sandi harus 8-16 karakter." });
    prune();
    const rec = db.tokens[sha(token)];
    if (!token || !rec) return res.status(400).json({ error: "Link tidak valid atau sudah kedaluwarsa. Minta link baru ke admin." });
    if (!auth.resetPassword(rec.userId, password)) return res.status(404).json({ error: "Akun tidak ditemukan." });
    delete db.tokens[sha(token)];
    save();
    res.json({ ok: true });
  });

  // Admin
  admin.get("/resets", (_req, res) => {
    prune();
    const handled = new Set(Object.values(db.tokens).map((t) => t.userId));
    res.json({ requests: db.requests.filter((r) => !handled.has(r.userId)).sort((a, b) => b.ts - a.ts).slice(0, 30) });
  });

  admin.get("/smtp", (_req, res) => res.json(mailer.publicConfig()));
  admin.put("/smtp", (req, res) => {
    try { mailer.save(req.body || {}); } catch (e) { return res.status(400).json({ error: e.message }); }
    audit(req, "ubah-smtp", String(req.body?.user || ""));
    res.json(mailer.publicConfig());
  });
  admin.post("/smtp/test", async (req, res) => {
    const to = String(req.body?.to || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return res.status(400).json({ error: "Email tujuan tidak valid." });
    try { await mailer.send({ to, subject: "Tes email AyaSoft", text: "Email berfungsi. Pengiriman link reset kata sandi otomatis siap dipakai." }); res.json({ ok: true }); }
    catch (e) { res.status(502).json({ error: e.message }); }
  });

  admin.post("/resets/link", (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const u = auth.listUsers().find((x) => x.email === email);
    if (!u) return res.status(404).json({ error: "User dengan email itu tidak ditemukan." });
    prune();
    for (const k of Object.keys(db.tokens)) if (db.tokens[k].userId === u.id) delete db.tokens[k];
    const token = crypto.randomBytes(24).toString("hex");
    db.tokens[sha(token)] = { userId: u.id, exp: Date.now() + TTL };
    save();
    audit(req, "buat-link-reset", email);
    res.json({ url: `${baseUrl()}/forgot#t=${token}`, expiresAt: Date.now() + TTL, email });
  });
};
