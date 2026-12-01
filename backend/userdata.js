// Data bot per user: pengaturan config, pesan (mess), override command, menu, dan log statistik.
const fs = require("fs");
const path = require("path");

const { DATA_DIR } = require("./config");
const DATA_ROOT = path.join(DATA_DIR, "users");
const DEFAULTS = require("./defaults.json");

const DEFAULT_SETTINGS = {
  botName: "Aya Bot",
  packname: "AyaSoft",
  author: "Aya Team",
  limitDaily: 100,
  balancePerLimit: 100,
  transferTax: 5,               // pajak transfer balance, dalam persen
  prefixMode: "multi",          // multi | single | none
  prefixChars: "!#$./?",
  owners: [],                   // [{ name, phone }] maks 5
  autoread: false,              // bot membaca semua pesan
  autotyping: false,            // bot menampilkan status mengetik
  anticall: false,              // bot menolak panggilan masuk
  joinOn: false,
  joinId: "",
  joinCooldown: 0,
  joinNoCache: false,
  joinPrivOnly: false,
  joinBypassPremium: false,
  allow: { nOnline: false, nPremium: false, nGroup: false, nOwner: false },
  autostickerGroups: [],        // JID grup yang autosticker-nya aktif
  sewaRequired: true,           // command grup hanya jalan di grup yang masa sewanya aktif
  linkedPhone: "",              // nomor WhatsApp asli bot (diisi otomatis saat terhubung)
};

const dirOf = (uid) => path.join(DATA_ROOT, uid);
fs.mkdirSync(DATA_ROOT, { recursive: true });

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  const text = JSON.stringify(data, null, 2);
  fs.writeFileSync(tmp, text);
  try {
    fs.renameSync(tmp, file);
  } catch (err) {
    if (err.code === "EPERM" || err.code === "EBUSY") {
      fs.writeFileSync(file, text);
      try { fs.unlinkSync(tmp); } catch {}
    } else {
      throw err;
    }
  }
}

function loadBot(uid) {
  return readJson(path.join(dirOf(uid), "bot.json"), {});
}
function saveBot(uid, data) {
  writeJson(path.join(dirOf(uid), "bot.json"), data);
}

// Status jalan bot (agar bisa dinyalakan lagi otomatis setelah server restart).
function getRunning(uid) {
  return !!loadBot(uid).running;
}
// Waktu mulai sesi bot yang sedang berjalan. Tetap ada saat server/panel restart,
// dan dihapus hanya saat user menghentikan atau keluar dari bot (lihat server.js).
function getSessionStart(uid) {
  return loadBot(uid).sessionStartedAt || 0;
}
function setSessionStart(uid, ts) {
  const bot = loadBot(uid);
  if (ts) bot.sessionStartedAt = ts;
  else delete bot.sessionStartedAt;
  saveBot(uid, bot);
}
function setRunning(uid, value) {
  const bot = loadBot(uid);
  bot.running = !!value;
  saveBot(uid, bot);
}

// ---------- Config ----------
function getSettings(uid) {
  const s = { ...DEFAULT_SETTINGS, ...(loadBot(uid).settings || {}) };
  // Batasi limit harian sesuai paket pemilik bot (Free/Nitro), termasuk setelah paket habis.
  try {
    const auth = require("./auth");
    const cap = auth.maxLimitDaily(auth.findUserById(uid));
    if (s.limitDaily > cap) s.limitDaily = cap;
  } catch {}
  return s;
}
function setSettings(uid, patch) {
  const bot = loadBot(uid);
  bot.settings = { ...getSettings(uid), ...patch };
  saveBot(uid, bot);
  return bot.settings;
}

// ---------- Mess ----------
function getMess(uid) {
  const saved = { ...(loadBot(uid).mess || {}) };
  // Pesan sewaEnd lama menulis nomor owner langsung; pakai default ({ownerList}) agar ikut daftar owner.
  if (typeof saved.sewaEnd === "string" && saved.sewaEnd.includes("+6289581093901 wa owner")) delete saved.sewaEnd;
  return { ...DEFAULTS.mess, ...saved };
}
function setMess(uid, patch) {
  const bot = loadBot(uid);
  const known = Object.keys(DEFAULTS.mess);
  bot.mess = { ...(bot.mess || {}) };
  for (const k of known) if (typeof patch[k] === "string") bot.mess[k] = patch[k].slice(0, 2000);
  saveBot(uid, bot);
  return getMess(uid);
}

// ---------- Command yang sudah dihapus dari bawaan ----------
// Dibersihkan dari data tersimpan (menu dan override) supaya tidak muncul lagi di bot yang sudah berjalan.
const REMOVED_COMMANDS = new Set(["banchat", "dungeon", "bingung", "ceknomor"]);
const REMOVED_LINE = new RegExp(`^\\|➤ \\{prefix\\}(${[...REMOVED_COMMANDS].join("|")})\\s*$`, "i");
function pruneMenuText(text) {
  return String(text).split("\n").filter((line) => !REMOVED_LINE.test(line)).join("\n");
}

// ---------- Commands ----------
function defaultCommands() {
  return DEFAULTS.commands.map((c) => JSON.parse(JSON.stringify(c)));
}
// Pengaturan command dipisah per platform. WhatsApp tetap memakai field lama "commandOverrides";
// Telegram dan Discord punya salinan sendiri di "commandOverridesByPlatform". Saat pertama kali dibaca,
// salinan itu diisi dari pengaturan WhatsApp yang berlaku saat ini, jadi perilaku tidak berubah sampai diedit.
const CMD_PLATFORMS = ["whatsapp", "telegram", "discord"];
const cmdPlatform = (p) => (p === "telegram" || p === "discord" ? p : "whatsapp");
function pruneOverrides(ov) {
  const out = { ...(ov || {}) };
  for (const name of REMOVED_COMMANDS) delete out[name];
  return out;
}
function getCommandOverrides(uid, platform) {
  const plat = cmdPlatform(platform);
  const bot = loadBot(uid);
  if (plat === "whatsapp") return pruneOverrides(bot.commandOverrides);
  const by = bot.commandOverridesByPlatform || {};
  if (!by[plat]) {
    by[plat] = JSON.parse(JSON.stringify(pruneOverrides(bot.commandOverrides)));
    bot.commandOverridesByPlatform = by;
    saveBot(uid, bot);
  }
  return pruneOverrides(by[plat]);
}
function getCommands(uid, platform) {
  const ov = getCommandOverrides(uid, platform);
  return defaultCommands().map((c) => ({ ...c, ...(ov[c.name] || {}) }));
}
function setCommandOverride(uid, name, fields, platform) {
  const plat = cmdPlatform(platform);
  const def = DEFAULTS.commands.find((c) => c.name === name);
  if (!def) return null;
  const current = getCommandOverrides(uid, plat); // memastikan salinan platform sudah terisi
  const bot = loadBot(uid);
  const ov = { ...current };
  const clean = {};
  for (const k of ["limit", "level", "cd"]) {
    if (fields[k] !== undefined) clean[k] = Math.max(0, parseInt(fields[k], 10) || 0);
  }
  if (typeof fields.active === "boolean") clean.active = fields.active;
  if (Array.isArray(fields.aliases)) clean.aliases = fields.aliases.map(String).slice(0, 20);
  if (Array.isArray(fields.cons)) clean.cons = fields.cons.map(String);
  // Simpan hanya yang berbeda dari bawaan.
  const diff = {};
  for (const k of Object.keys(clean)) {
    if (JSON.stringify(clean[k]) !== JSON.stringify(def[k])) diff[k] = clean[k];
  }
  // Nilai yang kembali sama dengan bawaan dihapus dari override.
  const merged = { ...(ov[name] || {}) };
  for (const k of Object.keys(clean)) delete merged[k];
  Object.assign(merged, diff);
  if (Object.keys(merged).length) ov[name] = merged;
  else delete ov[name];
  if (plat === "whatsapp") bot.commandOverrides = ov;
  else bot.commandOverridesByPlatform = { ...(bot.commandOverridesByPlatform || {}), [plat]: ov };
  saveBot(uid, bot);
  return getCommands(uid, plat).find((c) => c.name === name);
}
function resetCommandOverrides(uid, platform) {
  const plat = cmdPlatform(platform);
  const bot = loadBot(uid);
  if (plat === "whatsapp") bot.commandOverrides = {};
  else bot.commandOverridesByPlatform = { ...(bot.commandOverridesByPlatform || {}), [plat]: {} };
  saveBot(uid, bot);
}

// ---------- Menu ----------
// Telegram dan Discord punya teks menu sendiri (plain text, tanpa tipe/gambar/tombol).
// WhatsApp tetap memakai field "menu" yang lama.
const BOT_MENU_PLATFORMS = ["telegram", "discord"];
// Menu default Telegram & Discord: hanya command yang berjalan di kedua platform (lihat multibot/core.js).
// Format baris command harus "|➤ {prefix}nama" agar bisa disembunyikan saat command dimatikan.
const PLATFORM_MENU_DEFAULT = `╭─❖ {namebot} ❖
│ Halo {pushname}, {ucapan}!
│ Status  : {status}
│ Balance : {balance}
│ Level   : {level}
│ Runtime : {runtime}
╰──────────────

┌──────⌈ UMUM ⌋
|➤ {prefix}menu
|➤ {prefix}ping
|➤ {prefix}id
|➤ {prefix}profile
|➤ {prefix}calc
|➤ {prefix}pilih
|➤ {prefix}dice
└──────────────

┌──────⌈ EKONOMI ⌋
|➤ {prefix}balance
|➤ {prefix}daily
|➤ {prefix}transfer
|➤ {prefix}leaderboard
└──────────────

┌──────⌈ GAME ⌋
|➤ {prefix}slot
|➤ {prefix}coinflip
└──────────────

┌──────⌈ TOKO ⌋
|➤ {prefix}katalog
|➤ {prefix}order
|➤ {prefix}pesanan
|➤ {prefix}batal
└──────────────

┌──────⌈ GRUP (ADMIN) ⌋
|➤ {prefix}antilink
|➤ {prefix}antispam
|➤ {prefix}welcome
|➤ {prefix}setwelcome
|➤ {prefix}kick
|➤ {prefix}ban
|➤ {prefix}unban
|➤ {prefix}warn
|➤ {prefix}warns
|➤ {prefix}resetwarn
|➤ {prefix}del
└──────────────`;

function getMenu(uid, platform) {
  if (BOT_MENU_PLATFORMS.includes(platform)) {
    const pm = (loadBot(uid).platformMenus || {})[platform];
    return { text: pm && typeof pm.text === "string" ? pm.text.slice(0, 4000) : PLATFORM_MENU_DEFAULT, type: null };
  }
  const m = loadBot(uid).menu || {};
  return {
    text: typeof m.text === "string" ? pruneMenuText(m.text) : DEFAULTS.menuText,
    type: m.type || null,
  };
}
function setMenu(uid, patch, platform) {
  const bot = loadBot(uid);
  if (BOT_MENU_PLATFORMS.includes(platform)) {
    const cur = getMenu(uid, platform);
    bot.platformMenus = { ...(bot.platformMenus || {}), [platform]: {
      text: typeof patch.text === "string" ? patch.text.slice(0, 4000) : cur.text,
    } };
    saveBot(uid, bot);
    return { text: bot.platformMenus[platform].text, type: null };
  }
  const cur = getMenu(uid);
  bot.menu = {
    text: typeof patch.text === "string" ? patch.text.slice(0, 4000) : cur.text,
    // "type" hanya diubah bila dikirim: simpan teks saja tidak menghapus tipe menu.
    type: "type" in patch ? (patch.type && typeof patch.type === "object" ? patch.type : null) : cur.type,
  };
  saveBot(uid, bot);
  return bot.menu;
}

// ---------- Statistik ----------
function appendStat(uid, row) {
  const file = path.join(dirOf(uid), "stats.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, JSON.stringify(row) + "\n");
}
function readStats(uid, days) {
  const file = path.join(dirOf(uid), "stats.jsonl");
  let lines = [];
  try { lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean); } catch { return []; }
  const since = Date.now() - days * 24 * 60 * 60 * 1000;
  return lines.map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((r) => r && r.t >= since);
}

module.exports = {
  DEFAULTS, DEFAULT_SETTINGS,
  getSettings, setSettings,
  getMess, setMess,
  getCommands, setCommandOverride, resetCommandOverrides, CMD_PLATFORMS,
  getMenu, setMenu,
  appendStat, readStats,
  dirOf, getRunning, setRunning, getCommandOverrides, getSessionStart, setSessionStart,
};
