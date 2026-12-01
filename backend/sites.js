// Sites: situs statis per user di subdomain sendiri (nama.SITES_DOMAIN).
// Satu user = satu situs. Konten: Upload ZIP (index.html di root) atau Editor inline.
// Data: data/sites.json (metadata) dan data/sites/<id>/ (berkas situs).
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const R = require("../sites-render"); // renderer template (juga dipakai sites.html untuk pratinjau)

const DOMAIN = (process.env.SITES_DOMAIN || "ayasoft.my.id").toLowerCase();
const QUOTA = 50 * 1024 * 1024;        // total penyimpanan per situs
const MAX_ZIP = 25 * 1024 * 1024;      // ukuran ZIP
const MAX_FILES = 500;
const MAX_HTML = 190 * 1024;           // batas editor inline (JSON global 200kb)
const RESERVED = new Set(["www", "api", "app", "admin", "mail", "ftp", "panel", "dashboard", "login", "register", "static", "assets", "cdn", "status", "docs", "blog", "support", "ns1", "ns2", "smtp", "imap", "pop", "webmail", "ayasoft", "sites"]);
const BLOCKED_EXT = /\.(php\d?|phtml|cgi|pl|py|rb|sh|bash|exe|dll|bat|cmd|msi|jar|war|asp|aspx|jsp)$/i;
const MODES = ["template", "html"];

const defaultHtml = () => `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Situs Saya</title>
</head>
<body>
  <h1>Halo dari AyaSoft Sites</h1>
</body>
</html>
`;

const escHtml = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MAX_IMG = 2 * 1024 * 1024;    // gambar template (logo, OG, favicon)

// ---------- Pembaca ZIP minimal (tanpa dependensi) ----------
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("File ZIP tidak valid.");
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (total > MAX_FILES * 4) throw new Error("Isi ZIP terlalu banyak.");
  const out = [];
  for (let n = 0; n < total; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("File ZIP rusak.");
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString("utf8");
    p += 46 + nlen + elen + clen;
    if (name.endsWith("/")) continue;
    if (flags & 1) throw new Error("ZIP berpassword tidak didukung.");
    out.push({ name, method, csize, usize, lho });
  }
  return out;
}
function extractEntry(buf, e) {
  const nlen = buf.readUInt16LE(e.lho + 26), elen = buf.readUInt16LE(e.lho + 28);
  const start = e.lho + 30 + nlen + elen;
  const raw = buf.slice(start, start + e.csize);
  if (e.method === 0) return raw;
  if (e.method === 8) return zlib.inflateRawSync(raw, { maxOutputLength: Math.max(e.usize, 1) + 1024 });
  throw new Error("Metode kompresi ZIP tidak didukung.");
}

module.exports = function mountSites(app, { auth, DATA_DIR }) {
  // Sites hanya untuk user yang pernah Nitro. Berlaku untuk seluruh API /api/sites.
  app.use("/api/sites", auth.requireAuth, (req, res, next) => {
    const u = auth.findUserById(req.userId);
    if (!auth.hasNitroHistory(u)) return res.status(403).json({ error: "Fitur Sites hanya untuk user yang pernah Nitro." });
    next();
  });
  const FILE = path.join(DATA_DIR, "sites.json");
  const ROOT = path.join(DATA_DIR, "sites");
  fs.mkdirSync(ROOT, { recursive: true });
  let db;
  try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { db = {}; }
  if (!db.sites || typeof db.sites !== "object") db.sites = {}; // userId -> site
  const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(db, null, 2)); } catch (e) { console.error("[sites] gagal simpan:", e.message); } };
  const dirOf = (s) => path.join(ROOT, s.id);
  const bySub = (sub) => Object.values(db.sites).find((s) => s.subdomain === sub);

  function dirSize(d) {
    let t = 0;
    const walk = (x) => { for (const f of fs.readdirSync(x, { withFileTypes: true })) { const fp = path.join(x, f.name); if (f.isDirectory()) walk(fp); else t += fs.statSync(fp).size; } };
    try { walk(d); } catch {}
    return t;
  }
  const clearDir = (d) => { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); };
  const view = (s) => s && ({
    subdomain: s.subdomain, host: `${s.subdomain}.${DOMAIN}`, mode: s.mode, status: s.status,
    template: s.template || null, used: dirSize(dirOf(s)), quota: QUOTA,
    createdAt: s.createdAt, publishedAt: s.publishedAt || null,
  });
  const mine = (req) => db.sites[req.userId];
  const fail = (res, code, msg) => res.status(code).json({ error: msg });

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_ZIP, files: 1, fields: 4 } });

  app.get("/api/sites", auth.requireAuth, (req, res) => {
    res.json({ domain: DOMAIN, quota: QUOTA, site: view(mine(req)) });
  });

  app.get("/api/sites/check", auth.requireAuth, (req, res) => {
    const sub = String(req.query.subdomain || "").toLowerCase();
    res.json({ ok: validSub(sub) === "" && !bySub(sub), error: validSub(sub) || (bySub(sub) ? "Subdomain sudah dipakai." : "") });
  });

  function validSub(sub) {
    if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(sub)) return "Subdomain 3-30 karakter: huruf kecil, angka, dan tanda hubung.";
    if (sub.includes("--")) return "Subdomain tidak boleh memuat tanda hubung ganda.";
    if (RESERVED.has(sub)) return "Subdomain ini dicadangkan.";
    return "";
  }

  app.post("/api/sites", auth.requireAuth, (req, res) => {
    if (mine(req)) return fail(res, 400, "Kamu sudah punya situs.");
    const sub = String((req.body || {}).subdomain || "").trim().toLowerCase();
    const mode = String((req.body || {}).mode || "");
    const bad = validSub(sub);
    if (bad) return fail(res, 400, bad);
    if (!MODES.includes(mode)) return fail(res, 400, "Mode tidak valid.");
    if (bySub(sub)) return fail(res, 409, "Subdomain sudah dipakai.");
    const s = { id: crypto.randomBytes(8).toString("hex"), userId: req.userId, subdomain: sub, mode, status: "draft", createdAt: Date.now() };
    if (mode === "template") s.template = R.emptyTemplate();
    fs.mkdirSync(dirOf(s), { recursive: true });
    db.sites[req.userId] = s;
    save();
    res.json({ site: view(s) });
  });

  // Ambil isi index.html untuk editor.
  app.get("/api/sites/content", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    let html = "";
    try { html = fs.readFileSync(path.join(dirOf(s), "index.html"), "utf8"); } catch {}
    res.json({ html: html || defaultHtml(), hasContent: !!html, template: s.mode === "template" ? R.sanitize(s.template) : null });
  });

  // Simpan konten (inline atau template) lalu terbitkan.
  app.put("/api/sites/content", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    const b = req.body || {};
    let html;
    if (s.mode === "template") {
      const t = R.sanitize(b.template);
      const bad = R.validate(t);
      if (bad) return fail(res, 400, bad);
      s.template = t;
      html = R.render(t);
    } else {
      html = String(b.html == null ? "" : b.html);
      if (!html.trim()) return fail(res, 400, "HTML tidak boleh kosong.");
      if (Buffer.byteLength(html) > MAX_HTML) return fail(res, 400, "HTML terlalu besar untuk editor (maks 190 KB). Pakai Upload ZIP.");
    }
    const d = dirOf(s);
    fs.mkdirSync(d, { recursive: true });
    // Editor inline hanya mengganti index.html; berkas lain dari ZIP tetap ada.
    if (dirSize(d) - (fs.existsSync(path.join(d, "index.html")) ? fs.statSync(path.join(d, "index.html")).size : 0) + Buffer.byteLength(html) > QUOTA) return fail(res, 400, "Penyimpanan penuh.");
    fs.writeFileSync(path.join(d, "index.html"), html);
    if (s.mode === "template") pruneAssets(s);
    s.status = "published"; s.publishedAt = Date.now();
    save();
    res.json({ site: view(s) });
  });

  // ----- Gambar template (logo, gambar OG, favicon) -----
  const IMG_TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };
  const sniffImg = (b) => {
    if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
    if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
    if (b.length > 12 && b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") return "webp";
    if (b.length > 6 && /^GIF8[79]a/.test(b.slice(0, 6).toString("latin1"))) return "gif";
    const head = b.slice(0, 512).toString("utf8").trimStart().toLowerCase();
    if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) {
      const full = b.toString("utf8").toLowerCase();
      if (/<script|<foreignobject|\son[a-z]+\s*=|javascript:|<iframe|<embed|<object/.test(full)) return "";
      return "svg";
    }
    return "";
  };
  const imgUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMG, files: 1, fields: 2 } });
  const assetDir = (s) => path.join(dirOf(s), "assets");

  app.post("/api/sites/asset", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    if (s.mode !== "template") return fail(res, 400, "Unggah gambar hanya untuk mode Template.");
    imgUpload.single("file")(req, res, (err) => {
      if (err) return fail(res, 400, err.code === "LIMIT_FILE_SIZE" ? "Ukuran gambar maksimal 2 MB." : "Gagal mengunggah gambar.");
      if (!req.file) return fail(res, 400, "Pilih gambar dulu.");
      const ext = sniffImg(req.file.buffer);
      if (!ext) return fail(res, 400, "Gambar harus PNG, JPG, WebP, GIF, atau SVG yang aman.");
      if (dirSize(dirOf(s)) + req.file.size > QUOTA) return fail(res, 400, "Penyimpanan penuh.");
      const name = crypto.randomBytes(8).toString("hex") + "." + ext;
      fs.mkdirSync(assetDir(s), { recursive: true });
      fs.writeFileSync(path.join(assetDir(s), name), req.file.buffer);
      res.json({ url: "/assets/" + name, site: view(s) });
    });
  });

  // Pratinjau di panel: gambar dibaca lewat sesi pemilik situs.
  app.get("/api/sites/asset/:name", auth.requireAuth, (req, res) => {
    const s = mine(req);
    const name = String(req.params.name || "");
    if (!s || !/^[a-f0-9]{16}\.(png|jpg|webp|gif|svg)$/.test(name)) return res.status(404).end();
    const fp = path.join(assetDir(s), name);
    if (!fs.existsSync(fp)) return res.status(404).end();
    res.set({ "Content-Type": IMG_TYPES[name.split(".")[1]], "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'", "Cache-Control": "private, max-age=300" });
    res.sendFile(fp);
  });

  // Hapus gambar yang tidak lagi dipakai template supaya tidak memenuhi penyimpanan.
  function pruneAssets(s) {
    const used = new Set([s.template.logo, s.template.seo.ogImage, s.template.seo.favicon].filter(Boolean).map((u) => path.basename(u)));
    try { for (const f of fs.readdirSync(assetDir(s))) if (!used.has(f)) fs.unlinkSync(path.join(assetDir(s), f)); } catch {}
  }

  // Upload bundle ZIP (index.html wajib di root).
  app.post("/api/sites/upload", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    upload.single("zip")(req, res, (err) => {
      if (err) return fail(res, 400, err.code === "LIMIT_FILE_SIZE" ? "Ukuran ZIP maksimal 25 MB." : "Gagal mengunggah file.");
      try {
        if (!req.file) throw new Error("Pilih file .zip dulu.");
        const buf = req.file.buffer;
        if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error("File bukan ZIP yang valid.");
        let entries = readZip(buf).filter((e) => !/(^|\/)(__MACOSX|\.git)\//.test(e.name) && !/(^|\/)\.DS_Store$/.test(e.name));
        if (entries.length > MAX_FILES) throw new Error(`Maksimal ${MAX_FILES} file.`);
        // Jika semua berkas ada di satu folder induk, anggap folder itu sebagai root.
        if (!entries.some((e) => e.name === "index.html")) {
          const tops = new Set(entries.map((e) => e.name.split("/")[0]));
          if (tops.size === 1 && entries.every((e) => e.name.includes("/"))) { const pre = [...tops][0] + "/"; entries = entries.map((e) => ({ ...e, name: e.name.slice(pre.length) })); }
        }
        if (!entries.some((e) => e.name === "index.html")) throw new Error("index.html wajib ada di root ZIP.");
        let total = 0;
        for (const e of entries) {
          total += e.usize;
          const n = e.name.replace(/\\/g, "/");
          if (n.startsWith("/") || n.split("/").some((x) => x === ".." || x === "")) throw new Error("Nama file tidak aman di dalam ZIP.");
          if (BLOCKED_EXT.test(n)) throw new Error(`Tipe file tidak diizinkan: ${n}`);
        }
        if (total > QUOTA) throw new Error("Isi ZIP melebihi penyimpanan 50 MB.");
        const d = dirOf(s), tmp = d + ".tmp";
        fs.rmSync(tmp, { recursive: true, force: true });
        fs.mkdirSync(tmp, { recursive: true });
        try {
          for (const e of entries) {
            const data = extractEntry(buf, e);
            const fp = path.join(tmp, e.name);
            if (!fp.startsWith(tmp + path.sep)) throw new Error("Nama file tidak aman di dalam ZIP.");
            fs.mkdirSync(path.dirname(fp), { recursive: true });
            fs.writeFileSync(fp, data);
          }
        } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
        fs.rmSync(d, { recursive: true, force: true });
        fs.renameSync(tmp, d);
        s.status = "published"; s.publishedAt = Date.now();
        save();
        res.json({ site: view(s), files: entries.length });
      } catch (e) { fail(res, 400, e.message || "Gagal memproses ZIP."); }
    });
  });

  // Ganti subdomain: konten tetap, alamat lama langsung tidak aktif. Maks 1x per 24 jam.
  app.put("/api/sites/subdomain", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    const sub = String((req.body || {}).subdomain || "").trim().toLowerCase();
    if (sub === s.subdomain) return fail(res, 400, "Itu subdomain kamu saat ini.");
    const bad = validSub(sub);
    if (bad) return fail(res, 400, bad);
    if (bySub(sub)) return fail(res, 409, "Subdomain sudah dipakai.");
    if (s.renamedAt && Date.now() - s.renamedAt < 24 * 3600 * 1000) return fail(res, 429, "Subdomain hanya bisa diganti sekali per 24 jam.");
    s.subdomain = sub; s.renamedAt = Date.now(); save();
    res.json({ site: view(s) });
  });

  // Publikasikan ulang: terbitkan lagi konten yang sudah ada.
  app.post("/api/sites/republish", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    if (!fs.existsSync(path.join(dirOf(s), "index.html"))) return fail(res, 400, "Belum ada konten untuk diterbitkan.");
    s.status = "published"; s.publishedAt = Date.now(); save();
    res.json({ site: view(s) });
  });

  // Reset: kosongkan konten dan kembali ke draft.
  app.post("/api/sites/reset", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    clearDir(dirOf(s)); s.status = "draft"; delete s.publishedAt;
    if (s.mode === "template") s.template = R.emptyTemplate();
    save();
    res.json({ site: view(s) });
  });

  app.delete("/api/sites", auth.requireAuth, (req, res) => {
    const s = mine(req); if (!s) return fail(res, 404, "Situs belum dibuat.");
    fs.rmSync(dirOf(s), { recursive: true, force: true });
    delete db.sites[req.userId]; save();
    res.json({ ok: true });
  });

  // ----- Penyaji situs publik (berdasarkan Host) -----
  // Pasang paling awal di server.js, sebelum express.static.
  const cache = new Map();
  const serveFor = (s) => {
    let h = cache.get(s.id);
    if (!h) { h = express.static(dirOf(s), { dotfiles: "ignore", index: "index.html", maxAge: "5m", setHeaders: (r) => r.set("X-Content-Type-Options", "nosniff") }); cache.set(s.id, h); }
    return h;
  };
  return function hostMiddleware(req, res, next) {
    const host = String(req.headers.host || "").toLowerCase().split(":")[0];
    if (!host.endsWith("." + DOMAIN)) return next();
    const sub = host.slice(0, -DOMAIN.length - 1);
    const s = bySub(sub);
    if (!s || s.status !== "published") {
      res.status(404).type("html").send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Situs tidak ditemukan</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#0f1020;color:#eef0ff;text-align:center"><div><h1>404</h1><p>${escHtml(host)} belum terbit atau tidak ada.</p></div>`);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).end();
    serveFor(s)(req, res, () => res.status(404).type("text").send("Halaman tidak ditemukan."));
  };
};
module.exports.DOMAIN = DOMAIN;
