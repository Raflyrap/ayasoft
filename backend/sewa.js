// Sewa grup: addsewa, delsewa (owner), dan ceksewa (semua pengguna).
// Masa sewa disimpan per grup di data bot (sewa.json). Pengingat dan pemberitahuan habis
// dikirim otomatis oleh watcher yang berjalan setiap 10 menit saat bot terhubung.
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");
const U = require("./userdata");

const ACTIONS = new Set(["addsewa", "delsewa", "ceksewa"]);
const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const MAX_MS = 3650 * DAY;
const CHECK_EVERY = 60 * SEC;
const UNITS = { d: DAY, h: HOUR, m: MIN, s: SEC };

// "30" (hari), "30d", "12h", "45m", "90s". Mengembalikan milidetik atau null.
function parseDuration(tok) {
  const m = /^(\d+)([dhms])?$/i.exec(String(tok || ""));
  if (!m) return null;
  const n = Number(m[1]);
  const unit = UNITS[(m[2] || "d").toLowerCase()];
  const ms = n * unit;
  return n >= 1 && ms >= SEC && ms <= MAX_MS ? ms : null;
}

// Ambil kode undangan dari link grup WhatsApp.
function inviteCodeOf(tok) {
  const m = /chat\.whatsapp\.com\/([A-Za-z0-9]+)/.exec(String(tok || ""));
  return m ? m[1] : null;
}

const fileOf = (uid) => path.join(DATA_DIR, "users", uid, "sewa.json");

function readAll(uid) {
  try { return JSON.parse(fs.readFileSync(fileOf(uid), "utf8")); } catch { return {}; }
}
function writeAll(uid, data) {
  const file = fileOf(uid);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function get(uid, jid) {
  return readAll(uid)[jid] || null;
}

// Grup dianggap aktif bila masa sewanya belum habis.
function isActive(uid, jid) {
  const s = get(uid, jid);
  return !!s && s.until > Date.now();
}

function add(uid, jid, ms) {
  const data = readAll(uid);
  const cur = data[jid];
  const base = cur && cur.until > Date.now() ? cur.until : Date.now();
  data[jid] = { until: base + ms, reminded: false, ended: false };
  writeAll(uid, data);
  return data[jid];
}

function del(uid, jid) {
  const data = readAll(uid);
  if (!data[jid]) return false;
  delete data[jid];
  writeAll(uid, data);
  return true;
}

const fmtDate = (ms) => new Intl.DateTimeFormat("id-ID", {
  day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
}).format(new Date(ms)) + " WIB";

function leftText(ms) {
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / HOUR);
  const mi = Math.floor((ms % HOUR) / MIN);
  const se = Math.floor((ms % MIN) / SEC);
  if (d > 0) return `${d} hari ${h} jam`;
  if (h > 0) return `${h} jam ${mi} menit`;
  if (mi > 0) return `${mi} menit ${se} detik`;
  return `${se} detik`;
}

// ---------- Command ----------
async function run({ sock, uid, jid, m, name, args, say, isGroup, prefix, settings }) {
  const pre = prefix || "!";

  if (name === "ceksewa") {
    if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
    const s = get(uid, jid);
    const head = `[ CEK SEWA ]\nID : ${jid}`;
    if (!s) return say(`${head}\nExpired: Tidak ada masa sewa`);
    const left = s.until - Date.now();
    if (left <= 0) return say(`${head}\nExpired: ${fmtDate(s.until)} (sudah habis)`);
    return say(`${head}\nExpired: ${fmtDate(s.until)}`);
  }

  // addsewa / delsewa: target dari link grup, ID grup (...@g.us), atau grup tempat command dikirim.
  let target = null;
  const linkTok = args.find((a) => inviteCodeOf(a));
  const jidTok = args.find((a) => /@g\.us$/.test(a));
  if (linkTok) {
    const code = inviteCodeOf(linkTok);
    try {
      const info = await sock.groupGetInviteInfo(code);
      target = info?.id || null;
    } catch {
      target = null;
    }
    if (!target) return say("Link grup tidak valid, atau bot tidak bisa membaca info grup itu.");
  } else if (jidTok) {
    target = jidTok;
  } else if (isGroup && name === "addsewa") {
    target = jid; // addsewa boleh tanpa tujuan (memakai grup ini); delsewa wajib menyebut id/link grup
  }

  if (!target) {
    if (name === "delsewa") return say(`Kirim ${pre}delsewa id_group`);
    return say(`Jalankan di dalam grup, atau kirim link grup.\nContoh: ${pre}${name} https://chat.whatsapp.com/xxxx 30d`);
  }

  if (name === "delsewa") {
    return say(del(uid, target) ? `Berhasil\n\nID : ${target}\nMasa sewa grup dihapus.` : `Gagal\n\nID : ${target}\nGrup ini belum punya masa sewa.`);
  }

  // addsewa [link|ID grup] <durasi>. Durasi: 30 atau 30d (hari), 12h, 45m, 90s.
  const durTok = args.find((a) => parseDuration(a) !== null);
  const ms = durTok ? parseDuration(durTok) : null;
  if (ms === null) {
    return say(`Tulis durasi: 30d (hari), 12h (jam), 45m (menit), atau 90s (detik). Maksimal 3650 hari.\nContoh: ${pre}${name} https://chat.whatsapp.com/xxxx 30d`);
  }
  const s = add(uid, target, ms);
  return say(`Berhasil\n\nSisa Waktu: ${leftText(s.until - Date.now())}\nTanggal Berakhir: ${fmtDate(s.until)}`);
}

// ---------- Pengecekan berkala ----------
function startWatcher(bot) {
  if (bot.slot || bot._sewaTimer) return; // sesi tambahan memakai data sewa milik bot utama
  bot._sewaTimer = setInterval(() => tick(bot).catch(() => {}), CHECK_EVERY);
  bot._sewaTimer.unref?.();
}

async function tick(bot) {
  const sock = bot.sock;
  if (!sock) return;
  const uid = bot.userId;
  const handler = require("./handler"); // dimuat saat dipakai untuk menghindari dependensi melingkar
  const settings = U.getSettings(uid);
  const mess = U.getMess(uid);
  const data = readAll(uid);
  let changed = false;

  for (const [jid, s] of Object.entries(data)) {
    const left = s.until - Date.now();
    if (!s.ended && left <= 0) {
      s.ended = true;
      changed = true;
      const text = handler.render(mess.sewaEnd, { ownerList: handler.ownerListOf(uid, settings) });
      const sent = await sock.sendMessage(jid, { text }).then(() => true).catch(() => false);
      // Masa sewa habis: bot keluar dari grup setelah pesan terkirim (jeda 2 detik agar pesan sampai).
      // Bila pesan gagal terkirim, bot tetap keluar. Tidak berlaku bila sewa tidak diwajibkan (sewaRequired dimatikan).
      if (settings.sewaRequired !== false) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          await sock.groupLeave(jid);
          bot.log?.(`Masa sewa grup ${jid} habis${sent ? "" : " (pesan tidak terkirim)"}, bot keluar dari grup.`);
        } catch (err) {
          bot.log?.(`Gagal keluar dari grup ${jid} setelah sewa habis: ${err.message}`, "warn");
        }
      }
    } else if (!s.reminded && !s.ended && left <= DAY) {
      s.reminded = true;
      changed = true;
      await sock.sendMessage(jid, { text: mess.sewaReminder }).catch(() => {});
    }
  }
  if (changed) writeAll(uid, data);
}

const list = (uid) => readAll(uid);

module.exports = { ACTIONS, run, isActive, get, add, del, list, startWatcher, tick };
