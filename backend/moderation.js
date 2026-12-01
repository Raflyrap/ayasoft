// Ban akun (suspend user + bot-nya) dan ban nomor WhatsApp global (diabaikan semua bot).
// Disimpan di DATA_DIR/bans.json.
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");

const FILE = path.join(DATA_DIR, "bans.json");
const DAY = 24 * 60 * 60 * 1000;

function load() {
  try {
    const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return { users: d.users || {}, numbers: d.numbers || {} };
  } catch { return { users: {}, numbers: {} }; }
}
function save(d) {
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, FILE);
}

// until = 0 berarti permanen. Ban yang sudah lewat dianggap tidak ada.
const live = (b) => b && (!b.until || b.until > Date.now());
const untilOf = (days) => (Number(days) > 0 ? Date.now() + Number(days) * DAY : 0);
const cleanPhone = (p) => String(p || "").replace(/\D/g, "");

function getUserBan(id) {
  const b = load().users[id];
  return live(b) ? b : null;
}
function banUser(id, { reason, days, by }) {
  const d = load();
  d.users[id] = { reason: String(reason || "").slice(0, 200), until: untilOf(days), at: Date.now(), by: by || "" };
  save(d);
  return d.users[id];
}
function unbanUser(id) {
  const d = load();
  const had = !!d.users[id];
  delete d.users[id];
  save(d);
  return had;
}
function listUserBans() {
  const d = load();
  return Object.entries(d.users).filter(([, b]) => live(b)).map(([id, b]) => ({ id, ...b }));
}

// Cache singkat supaya handler pesan tidak membaca file di setiap pesan.
let cache = { at: 0, numbers: {} };
function isNumberBanned(phone) {
  if (Date.now() - cache.at > 5000) cache = { at: Date.now(), numbers: load().numbers };
  return live(cache.numbers[cleanPhone(phone)]);
}
function banNumber(phone, { reason, days, by }) {
  const p = cleanPhone(phone);
  if (!/^\d{8,15}$/.test(p)) return null;
  const d = load();
  d.numbers[p] = { reason: String(reason || "").slice(0, 200), until: untilOf(days), at: Date.now(), by: by || "" };
  save(d);
  cache.at = 0;
  return { phone: p, ...d.numbers[p] };
}
function unbanNumber(phone) {
  const p = cleanPhone(phone);
  const d = load();
  const had = !!d.numbers[p];
  delete d.numbers[p];
  save(d);
  cache.at = 0;
  return had;
}
function listNumberBans() {
  const d = load();
  return Object.entries(d.numbers).filter(([, b]) => live(b)).map(([phone, b]) => ({ phone, ...b }));
}

module.exports = { getUserBan, banUser, unbanUser, listUserBans, isNumberBanned, banNumber, unbanNumber, listNumberBans };
