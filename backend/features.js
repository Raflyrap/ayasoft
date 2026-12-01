// Rilis bertahap (beta) untuk fitur baru.
// Tiap fitur punya tahap:
//   off      : mati untuk semua user (admin tetap bisa untuk uji coba)
//   beta     : hanya untuk user yang dipilih (daftar email) + admin
//   percent  : daftar beta + persentase user lain (acak tetap per user, naikkan pelan-pelan)
//   all      : semua user
// Pengaturan disimpan di DATA_DIR/features.json, jadi tidak hilang saat kode di-deploy ulang.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const { DATA_DIR } = require("./config");

const FILE = path.join(DATA_DIR, "features.json");
const STAGES = ["off", "beta", "percent", "all"];

// Daftar fitur yang bisa dirilis bertahap. Tambah baris baru di sini untuk fitur berikutnya.
const CATALOG = {
  galeri: { label: "Galeri Script", def: { stage: "percent", percent: 10, users: [] } },
};

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")) || {}; } catch { return {}; }
}
function save(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE);
}

function get(key) {
  const base = CATALOG[key];
  if (!base) return null;
  const saved = load()[key] || {};
  return {
    key,
    label: base.label,
    stage: STAGES.includes(saved.stage) ? saved.stage : base.def.stage,
    percent: Math.min(100, Math.max(0, Math.round(Number(saved.percent ?? base.def.percent) || 0))),
    users: Array.isArray(saved.users) ? saved.users : base.def.users.slice(),
    updatedAt: saved.updatedAt || 0,
  };
}

// Angka 0-99 yang tetap untuk kombinasi fitur + user (tidak berubah tiap refresh).
function bucket(key, userId) {
  const h = crypto.createHash("sha1").update(`${key}:${userId}`).digest();
  return h.readUInt32BE(0) % 100;
}

function enabledFor(key, user) {
  const f = get(key);
  if (!f) return true; // fitur yang tidak terdaftar tidak dibatasi
  if (!user) return false;
  if (user.role === "admin") return true;
  if (f.stage === "off") return false;
  if (f.stage === "all") return true;
  if (f.users.includes(user.id)) return true;
  if (f.stage === "percent") return bucket(key, user.id) < f.percent;
  return false;
}

// Dikirim ke browser lewat /api/auth/me: { galeri: { on: true, stage: "beta" } }
function forUser(user) {
  const out = {};
  for (const key of Object.keys(CATALOG)) {
    out[key] = { on: enabledFor(key, user), stage: get(key).stage };
  }
  return out;
}

function update(key, patch) {
  if (!CATALOG[key]) return null;
  const cur = get(key);
  const next = {
    stage: STAGES.includes(patch.stage) ? patch.stage : cur.stage,
    percent: patch.percent == null ? cur.percent : Math.min(100, Math.max(0, Math.round(Number(patch.percent) || 0))),
    users: Array.isArray(patch.users) ? Array.from(new Set(patch.users)) : cur.users,
    updatedAt: Date.now(),
  };
  const data = load();
  data[key] = next;
  save(data);
  return get(key);
}

// Middleware untuk API: tolak jika fitur belum dibuka untuk user ini.
function require_(key, auth) {
  return (req, res, next) => {
    const uid = auth.userIdFromRequest(req);
    const user = uid && auth.findUserById(uid);
    if (enabledFor(key, user)) return next();
    res.status(403).json({ error: "Fitur ini belum dibuka untuk akunmu (masih tahap beta)." });
  };
}

// Router admin: GET daftar fitur, PUT atur tahap/persen/email beta.
function adminRouter(auth, audit) {
  const r = express.Router();
  const view = (f) => {
    const users = auth.listUsers();
    return {
      key: f.key, label: f.label, stage: f.stage, percent: f.percent, updatedAt: f.updatedAt,
      emails: f.users.map((id) => (users.find((u) => u.id === id) || {}).email).filter(Boolean),
      reach: users.filter((u) => enabledFor(f.key, u)).length,
      total: users.length,
    };
  };
  r.get("/", (_req, res) => res.json({ features: Object.keys(CATALOG).map((k) => view(get(k))) }));
  r.put("/:key", (req, res) => {
    const key = req.params.key;
    if (!CATALOG[key]) return res.status(404).json({ error: "Fitur tidak ditemukan." });
    const b = req.body || {};
    if (b.stage != null && !STAGES.includes(b.stage)) return res.status(400).json({ error: "Tahap tidak valid." });
    const patch = { stage: b.stage, percent: b.percent };
    const unknown = [];
    if (Array.isArray(b.emails)) {
      const all = auth.listUsers();
      patch.users = [];
      for (const raw of b.emails) {
        const mail = String(raw || "").trim().toLowerCase();
        if (!mail) continue;
        const u = all.find((x) => x.email === mail);
        if (u) patch.users.push(u.id); else unknown.push(mail);
      }
    }
    const f = update(key, patch);
    if (audit) audit(req, "fitur-beta", `${key}: ${f.stage}${f.stage === "percent" ? " " + f.percent + "%" : ""}, ${f.users.length} user beta`);
    res.json({ feature: view(f), unknown });
  });
  return r;
}

module.exports = { CATALOG, STAGES, get, update, enabledFor, forUser, require: require_, adminRouter };
