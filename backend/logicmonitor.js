// Pemantau logika bot untuk halaman admin "Pantau logika".
// - Menghitung setiap tahap pipeline pesan di handler.js (lihat STAGES) per bot, sejak server nyala.
// - Menyimpan jejak keputusan terbaru (ring buffer) agar admin tahu alasan tiap pesan diterima atau ditolak.
// - Menyusun laporan kondisi: bot, command, modul, timer latar, konfigurasi, dan pemeriksaan logika.
// Modul ini hanya membaca dan menghitung. Tidak mengubah data bot.
const fs = require("fs");
const path = require("path");
const { SESSIONS_DIR, GROUP_SEWA_ENFORCED } = require("./config");
const U = require("./userdata");
const auth = require("./auth");
const mod = require("./moderation");
const sewa = require("./sewa");
const monitor = require("./monitor");
const ownerfeatures = require("./ownerfeatures");
const ownerbot = require("./ownerbot");
const groupadmin = require("./groupadmin");
const groupfeatures = require("./groupfeatures");
const ownercontact = require("./ownercontact");
const sticker = require("./sticker");
const afk = require("./afk");

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MAX_EXTRA_LABEL = 1; // sama dengan MAX_EXTRA di server.js

// Tahap pipeline pesan, sesuai urutan di handler.js.
const STAGES = [
  { key: "pesan", label: "Pesan diproses", desc: "Setiap pesan yang sampai ke handler, termasuk pesan dari nomor bot sendiri." },
  { key: "blacklist", label: "Nomor blacklist", desc: "Diabaikan karena nomor pengirim masuk daftar blacklist admin." },
  { key: "tanpa_teks", label: "Tanpa teks", desc: "Media tanpa caption. Tidak ada command yang bisa dibaca." },
  { key: "autosticker", label: "Autosticker", desc: "Gambar atau video di grup dengan autosticker aktif diubah jadi stiker." },
  { key: "antilink", label: "Dihapus antilink", desc: "Pesan berisi link grup WhatsApp dari non-admin dihapus." },
  { key: "bukan_command", label: "Bukan command", desc: "Teks tanpa prefix yang cocok, atau prefix tanpa kata command." },
  { key: "tidak_dikenal", label: "Command tidak dikenal", desc: "Kata setelah prefix tidak ada di daftar command maupun alias." },
  { key: "nonaktif", label: "Nonaktif / maintenance", desc: "Command dimatikan atau sedang maintenance." },
  { key: "bantuan", label: "Bantuan --help", desc: "Permintaan bantuan command. Tidak memotong limit dan tidak kena cooldown." },
  { key: "tolak_aturan", label: "Ditolak aturan", desc: "Tidak memenuhi aturan command: group, private, owner, premium, atau admin grup." },
  { key: "tolak_sewa", label: "Ditolak sewa", desc: "Command grup dipakai di grup yang masa sewanya tidak aktif." },
  { key: "tolak_join", label: "Ditolak join wajib", desc: "Pengguna belum tergabung di grup wajib (Join To Use)." },
  { key: "tolak_cooldown", label: "Ditolak cooldown", desc: "Command dipakai sebelum jeda cooldown selesai." },
  { key: "tolak_level", label: "Ditolak level", desc: "Level pengguna belum mencukupi." },
  { key: "tolak_limit", label: "Ditolak limit", desc: "Limit harian dan saldo tidak cukup." },
  { key: "dijalankan", label: "Command dijalankan", desc: "Lolos semua pemeriksaan lalu diteruskan ke modul logika." },
  { key: "belum_logika", label: "Belum ada logika", desc: "Command aktif tetapi logikanya belum dibuat. Bot membalas \"belum tersedia\"." },
];
const STAGE_KEYS = new Set(STAGES.map((s) => s.key));
const LABEL = Object.fromEntries(STAGES.map((s) => [s.key, s.label]));
// Tahap yang berarti pesan ditolak atau diabaikan.
const DENIED = ["blacklist", "antilink", "nonaktif", "tidak_dikenal", "tolak_aturan", "tolak_sewa", "tolak_join", "tolak_cooldown", "tolak_level", "tolak_limit"];

// ---------- Penghitung dan jejak keputusan ----------
const counters = new Map(); // uid -> { tahap: jumlah }
const TRACE_MAX = 300;
const trace = [];            // { id, t, uid, stage, cmd, sender, group }
let seq = 0;

// Dipanggil dari handler.js. Tahap "pesan" hanya dihitung, tidak masuk jejak.
function hit(uid, stage, info = {}) {
  if (!uid || !STAGE_KEYS.has(stage)) return;
  const c = counters.get(uid) || {};
  c[stage] = (c[stage] || 0) + 1;
  counters.set(uid, c);
  if (stage === "pesan") return;
  trace.push({ id: ++seq, t: Date.now(), uid, stage, cmd: String(info.cmd || ""), sender: String(info.sender || ""), group: !!info.group });
  if (trace.length > TRACE_MAX) trace.shift();
}

const sumOf = (counts, keys) => keys.reduce((n, k) => n + (counts[k] || 0), 0);
function sumCounts(uids) {
  const out = {};
  for (const id of uids) for (const [k, v] of Object.entries(counters.get(id) || {})) out[k] = (out[k] || 0) + v;
  return out;
}

// ---------- Data per user (dibaca dari file, tidak di-cache) ----------
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) { return fallback; }
}
const dataFile = (uid, name) => path.join(U.dirOf(uid), name);

function economyOf(uid) {
  const rows = Object.values(readJson(dataFile(uid, "economy.json"), {}));
  const now = Date.now();
  return {
    users: rows.length,
    premium: rows.filter((r) => (r.premiumUntil || 0) > now).length,
    balance: rows.reduce((n, r) => n + (Number(r.balance) || 0), 0),
  };
}
function groupsOf(uid) {
  const rows = Object.values(readJson(dataFile(uid, "groups.json"), {}));
  return {
    groups: rows.length,
    antilink: rows.filter((r) => r.antilink).length,
    welcome: rows.filter((r) => r.welcome).length,
    absen: rows.filter((r) => r.absen && r.absen.startedAt).length,
    warned: rows.reduce((n, r) => n + Object.values(r.warns || {}).filter((x) => x > 0).length, 0),
  };
}
function afkOf(uid) {
  const groups = Object.values(readJson(dataFile(uid, "afk.json"), {})).filter((g) => g && Object.keys(g).length);
  return { groups: groups.length, entries: groups.reduce((n, g) => n + Object.keys(g).length, 0) };
}
function sewaOf(uid) {
  const now = Date.now();
  const left = Object.values(sewa.list(uid)).map((s) => (s.until || 0) - now);
  return {
    total: left.length,
    aktif: left.filter((l) => l > DAY).length,
    segera: left.filter((l) => l > 0 && l <= DAY).length,
    habis: left.filter((l) => l <= 0).length,
  };
}

// Pemakaian command 30 hari terakhir, di-cache 15 detik karena membaca banyak file.
let runsCache = { key: "", at: 0, val: {} };
function runsOf(uids, days = 30) {
  const key = `${days}|${uids.join(",")}`;
  if (runsCache.key === key && Date.now() - runsCache.at < 15 * 1000) return runsCache.val;
  const val = {};
  for (const uid of uids) for (const r of U.readStats(uid, days)) val[r.cmd] = (val[r.cmd] || 0) + 1;
  runsCache = { key, at: Date.now(), val };
  return val;
}

// ---------- Command ----------
// Modul yang memuat logika tiap command. Command "menu", "ping", "profile" ditangani handler.js.
function moduleOf(name) {
  if (["menu", "ping", "profile"].includes(name)) return "handler.js";
  const map = [
    ["ownerfeatures.js", ownerfeatures.ACTIONS],
    ["ownerbot.js", ownerbot.ACTIONS],
    ["groupadmin.js", groupadmin.ACTIONS],
    ["sewa.js", sewa.ACTIONS],
    ["ownercontact.js", ownercontact.ACTIONS],
    ["sticker.js", sticker.ACTIONS],
    ["afk.js", afk.ACTIONS],
    ["groupfeatures.js", groupfeatures.ACTIONS],
  ];
  const found = map.find(([, set]) => set.has(name));
  return found ? found[0] : "-";
}

function commandRows(list, impl, runs) {
  return list.map((c) => {
    const implemented = impl.has(c.name);
    const status = !implemented ? "belum_logika" : c.maintenance ? "maintenance" : !c.active ? "nonaktif" : "siap";
    return {
      name: c.name,
      cat: c.cat || "-",
      module: moduleOf(c.name),
      implemented,
      active: !!c.active,
      maintenance: !!c.maintenance,
      status,
      limit: c.limit || 0,
      level: c.level || 0,
      cd: c.cd || 0,
      cons: c.cons || [],
      aliases: c.aliases || [],
      beta: !!c.beta,
      desc: c.desc || "",
      runs: runs[c.name] || 0,
    };
  });
}

// ---------- Pemeriksaan ----------
const RANK = { ok: 0, info: 1, warn: 2, err: 3 };

// Masalah pada satu bot. Dipakai untuk satu bot, atau digabung untuk semua bot.
function issuesOf(u, b, impl, now) {
  const s = U.getSettings(u.id);
  const access = auth.getAccess(u);
  const m = b?.metrics || {};
  const out = [];
  const add = (level, name, detail) => out.push({ level, name, detail });
  const maxOwners = auth.maxOwners(u);

  const ban = mod.getUserBan(u.id);
  if (ban) add("err", "Bot dibanned admin", ban.reason || "tanpa alasan");
  if (!access.active && b && b.state !== "offline") add("err", "Akses habis, bot masih berjalan", "Bot seharusnya berhenti otomatis. Periksa pengecek masa akses.");
  if (b?.state === "online") {
    const since = Math.max(m.lastMsgAt || 0, b.startedAt || 0);
    if (since && now - since > HOUR) add("info", "Online tanpa pesan masuk > 1 jam", `Pesan terakhir ${Math.round((now - since) / MINUTE)} menit lalu.`);
  }
  if ((m.errors || 0) > 0) add("warn", "Error saat memproses pesan", `${m.errors} kejadian sejak server nyala. Cek Log server.`);
  if ((m.reconnects || 0) >= 5) add("warn", "Sering putus koneksi", `${m.reconnects} kali menyambung ulang sejak server nyala.`);
  if (!s.owners.length) add("warn", "Owner belum diatur", "Command khusus owner tidak bisa dipakai siapa pun.");
  if (s.owners.length > maxOwners) add("warn", "Owner melebihi batas paket", `${s.owners.length} owner, batas ${maxOwners}. Kelebihannya tidak dianggap owner.`);
  if (!(s.limitDaily > 0)) add("warn", "Limit harian 0", "Pengguna biasa tidak punya limit untuk command berlimit.");
  if (s.joinOn && !s.joinId) add("warn", "Join wajib tanpa ID grup", "Syarat join aktif tetapi ID grup kosong, jadi syaratnya tidak berlaku.");
  if (!GROUP_SEWA_ENFORCED || !s.sewaRequired) add("info", "Sewa grup tidak wajib", "Command grup berjalan di grup mana pun.");
  if (s.prefixMode === "none") add("info", "Tanpa prefix", "Setiap teks dianggap calon command. Pastikan tidak bentrok dengan obrolan biasa.");
  const missing = U.getCommands(u.id).filter((c) => c.active && !c.maintenance && !impl.has(c.name)).map((c) => c.name);
  if (missing.length) add("warn", "Command aktif tanpa logika", `${missing.length} command: ${missing.slice(0, 12).join(", ")}${missing.length > 12 ? " …" : ""}`);
  const sw = sewaOf(u.id);
  if (sw.segera) add("warn", "Sewa grup segera habis", `${sw.segera} grup habis dalam 24 jam.`);
  return out;
}

// Gabungkan masalah yang sama dari banyak bot menjadi satu baris.
function groupIssues(list) {
  const map = new Map();
  for (const it of list) {
    const g = map.get(it.name) || { level: it.level, name: it.name, detail: it.detail, bots: [] };
    g.bots.push(it.bot);
    if (RANK[it.level] > RANK[g.level]) g.level = it.level;
    map.set(it.name, g);
  }
  return [...map.values()].map((g) => ({
    level: g.level,
    name: g.name,
    detail: `${g.bots.length} bot: ${g.bots.slice(0, 5).join(", ")}${g.bots.length > 5 ? ` +${g.bots.length - 5} lainnya` : ""}. Contoh: ${g.detail}`,
  }));
}

// ---------- Konstanta modul ----------
const MODULE_DEFS = [
  { file: "server.js", peran: "Route HTTP, login wajib, satu sesi bot WhatsApp per user, pemulihan bot saat restart, dan pengecek masa akses.", data: (c) => `${c.bots} user · ${c.extrasOnline} sesi tambahan online · ${c.sessions} sesi login` },
  { file: "handler.js", peran: "Pipeline pesan: blacklist, antilink, prefix, aturan command, sewa, join, cooldown, limit, lalu dispatch ke modul.", data: (c) => `${c.impl.size} command punya logika ·${c.rt.cooldowns} cooldown aktif · ${c.rt.groupCache} metadata grup tersimpan` },
  { file: "auth.js", peran: "User, sesi login, hash kata sandi, pembatas percobaan login, dan masa akses trial atau paket.", data: (c) => `${c.users} user · ${c.sessions} sesi login` },
  { file: "moderation.js", peran: "Ban bot per user dan blacklist nomor WhatsApp.", data: (c) => `${c.bans} bot dibanned · ${c.numBans} nomor diblacklist` },
  { file: "userdata.js", peran: "Config, pesan, override command, menu, dan log statistik per bot.", data: (c) => `${c.runTotal} pemakaian command 30 hari terakhir` },
  { file: "economy.js", peran: "Limit harian, saldo, level, XP, dan premium per pengguna bot.", data: (c) => `${c.econ.users} pengguna bot · ${c.econ.premium} premium aktif · saldo total ${c.econ.balance}` },
  { file: "sewa.js", peran: "Masa sewa grup, pengingat sebelum habis, dan keluar otomatis saat habis.", data: (c) => `${c.sew.total} grup · ${c.sew.aktif} aktif · ${c.sew.segera} segera habis` },
  { file: "afk.js", peran: "Status AFK per grup dan pemberitahuan saat ditag atau di-reply.", data: (c) => `${c.afk.groups} grup memakai AFK · ${c.afk.entries} entri` },
  { file: "groupfeatures.js", peran: "Absen, welcome dan goodbye, antilink, serta warn.", data: (c) => `${c.grp.groups} grup tercatat · ${c.grp.antilink} antilink · ${c.grp.welcome} welcome · ${c.grp.absen} absen aktif · ${c.grp.warned} warn aktif` },
  { file: "groupadmin.js", peran: "Kick, add, promote, demote, open, close, hidetag, tagall, linkgroup, setname, setdesc, dan groupinfo.", data: (c) => `${c.cmdByFile["groupadmin.js"] || 0} command admin grup` },
  { file: "ownerfeatures.js", peran: "Ekonomi (addbalance, addlevel, addlimit, addxp, resetlimit), backup, dan premium (addpremium, delpremium, listprem).", data: (c) => `${c.cmdByFile["ownerfeatures.js"] || 0} command owner` },
  { file: "ownerbot.js", peran: "Join, leave, listgroup, setbot, setppbot, autoread, autotyping, anticall, clearchat, dan pairing sesi tambahan.", data: (c) => `${c.cmdByFile["ownerbot.js"] || 0} command owner bot` },
  { file: "ownercontact.js", peran: "Kartu kontak owner bot (vCard).", data: (c) => `${c.cmdByFile["ownercontact.js"] || 0} command` },
  { file: "sticker.js", peran: "Stiker dari gambar dan video, toimg, dan autosticker di grup.", data: (c) => `${c.autosticker} grup autosticker aktif` },
  { file: "commandhelp.js", peran: "Bantuan command (--help) yang tidak memotong limit.", data: () => "Dibuat dari data command" },
  { file: "monitor.js", peran: "CPU, RAM, event loop lag, dan riwayat 15 menit.", data: (c) => `CPU ${c.mon.cpu}% · lag ${c.mon.lag} ms` },
  { file: "devmonitor.js", peran: "Log server, metrik HTTP, statistik command, daftar sewa, dan diagnostik.", data: () => "Log server 500 baris terakhir" },
  { file: "backup.js", peran: "Cadangan data berkala ke BACKUP_DIR.", data: (c) => (c.backupHours > 0 ? `Setiap ${c.backupHours} jam` : "Mati") },
  { file: "defaults.json", peran: "Pesan bawaan dan daftar command bawaan.", data: () => `${U.DEFAULTS.commands.length} command bawaan · ${Object.keys(U.DEFAULTS.mess).length} pesan bawaan` },
];

// ---------- Laporan ----------
// userId kosong = semua bot (gabungan). Mengembalikan null bila userId tidak ditemukan.
function report({ userId = "", bots, extraBots, backupHours }) {
  const handler = require("./handler");
  const impl = handler.IMPLEMENTED;
  const rt = handler.runtimeStats();
  const now = Date.now();
  const users = auth.listUsers();
  const target = userId ? users.find((u) => u.id === userId) : null;
  if (userId && !target) return null;
  const scope = target ? [target] : users;
  const scopeIds = scope.map((u) => u.id);
  const byId = new Map(users.map((u) => [u.id, u]));
  const extrasOf = (uid) => [...extraBots.entries()]
    .filter(([k]) => k.startsWith(`${uid}:`))
    .map(([k, eb]) => ({ phone: k.split(":")[1], state: eb.state, startedAt: eb.startedAt || null, metrics: eb.metrics || {}, wanted: !!eb.wanted }));

  // Tahap pipeline.
  const counts = sumCounts(scopeIds);
  const pesan = counts.pesan || 0;
  const stages = STAGES.map((s) => ({
    ...s,
    count: counts[s.key] || 0,
    pct: pesan ? Math.round(((counts[s.key] || 0) / pesan) * 1000) / 10 : 0,
  }));

  // Ringkasan per bot (semua user, untuk pilihan bot).
  const botRows = users.map((u) => {
    const b = bots.get(u.id);
    const c = counters.get(u.id) || {};
    const ex = extrasOf(u.id);
    const s = U.getSettings(u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      state: b?.state || "offline",
      startedAt: b?.startedAt || null,
      linked: fs.existsSync(path.join(SESSIONS_DIR, u.id, "creds.json")),
      phone: s.linkedPhone || "",
      active: auth.getAccess(u).active,
      banned: !!mod.getUserBan(u.id),
      extras: ex.length,
      extrasOnline: ex.filter((e) => e.state === "online").length,
      pesan: c.pesan || 0,
      dijalankan: c.dijalankan || 0,
      ditolak: sumOf(c, DENIED),
      msgIn: b?.metrics?.msgIn || 0,
      cmd: b?.metrics?.cmd || 0,
      errors: b?.metrics?.errors || 0,
      reconnects: b?.metrics?.reconnects || 0,
      blocked: b?.metrics?.blocked || 0,
    };
  });

  // Total untuk ruang lingkup yang dipilih.
  const scopeBots = botRows.filter((r) => scopeIds.includes(r.id));
  const scopeExtras = scopeIds.flatMap((id) => extrasOf(id));
  const sumM = (k) => scopeBots.reduce((n, r) => n + (r[k] || 0), 0) + scopeExtras.reduce((n, e) => n + (e.metrics[k] || 0), 0);
  const totals = {
    bots: scopeBots.length,
    online: scopeBots.filter((r) => r.state === "online").length,
    connecting: scopeBots.filter((r) => r.state === "connecting").length,
    extras: scopeExtras.length,
    extrasOnline: scopeExtras.filter((e) => e.state === "online").length,
    pesan,
    dijalankan: counts.dijalankan || 0,
    ditolak: sumOf(counts, DENIED),
    belumLogika: counts.belum_logika || 0,
    msgIn: sumM("msgIn"),
    cmd: sumM("cmd"),
    errors: sumM("errors"),
    reconnects: sumM("reconnects"),
  };

  // Daftar command. Bila semua bot, pakai daftar bawaan dan hitung berapa bot yang mengaktifkannya.
  const runs = runsOf(scopeIds, 30);
  let commands;
  if (target) {
    commands = commandRows(U.getCommands(target.id), impl, runs).map((c) => ({ ...c, botAktif: 1, botTotal: 1 }));
  } else {
    const perBot = users.map((u) => U.getCommands(u.id));
    commands = commandRows(U.DEFAULTS.commands, impl, runs).map((c) => ({
      ...c,
      botAktif: perBot.filter((list) => list.find((x) => x.name === c.name)?.active).length,
      botTotal: users.length,
    }));
  }
  const cmdByFile = {};
  for (const c of commands) cmdByFile[c.module] = (cmdByFile[c.module] || 0) + 1;

  // Data modul (gabungan untuk ruang lingkup).
  const econ = scopeIds.map(economyOf);
  const grp = scopeIds.map(groupsOf);
  const afks = scopeIds.map(afkOf);
  const sews = scopeIds.map(sewaOf);
  const sumOfKey = (arr, k) => arr.reduce((n, x) => n + (x[k] || 0), 0);
  const econT = { users: sumOfKey(econ, "users"), premium: sumOfKey(econ, "premium"), balance: sumOfKey(econ, "balance") };
  const grpT = { groups: sumOfKey(grp, "groups"), antilink: sumOfKey(grp, "antilink"), welcome: sumOfKey(grp, "welcome"), absen: sumOfKey(grp, "absen"), warned: sumOfKey(grp, "warned") };
  const afkT = { groups: sumOfKey(afks, "groups"), entries: sumOfKey(afks, "entries") };
  const sewT = { total: sumOfKey(sews, "total"), aktif: sumOfKey(sews, "aktif"), segera: sumOfKey(sews, "segera"), habis: sumOfKey(sews, "habis") };
  const autosticker = scopeIds.reduce((n, id) => n + (U.getSettings(id).autostickerGroups || []).length, 0);
  const mon = monitor.snapshot();
  const ctx = {
    impl, rt, backupHours, mon, cmdByFile, econ: econT, grp: grpT, afk: afkT, sew: sewT, autosticker,
    bots: users.length, extrasOnline: totals.extrasOnline, sessions: auth.listAllSessions().length, users: users.length,
    bans: mod.listUserBans().length, numBans: mod.listNumberBans().length,
    runTotal: Object.values(runs).reduce((n, v) => n + v, 0),
  };
  const modules = MODULE_DEFS.map((m) => ({ file: m.file, peran: m.peran, commands: cmdByFile[m.file] || 0, data: m.data(ctx) }));

  // Timer dan proses latar.
  const scopeBotObjs = scopeIds.map((id) => bots.get(id)).filter(Boolean);
  const watchers = scopeBotObjs.filter((b) => b._sewaTimer).length;
  const reconnecting = scopeBotObjs.filter((b) => b.wanted && b.state === "connecting").length
    + scopeExtras.filter((e) => e.wanted && e.state === "connecting").length;
  const running = scopeBotObjs.filter((b) => b.state !== "offline").length;
  const timers = [
    { nama: "Pengecek masa akses & ban", interval: "60 dtk", status: "Aktif", detail: `${running} bot berjalan dipantau` },
    { nama: "Watcher sewa grup", interval: "60 dtk", status: watchers ? "Aktif" : "Tidak aktif", detail: `${watchers} bot memakai watcher sewa` },
    { nama: "Reconnect otomatis Baileys", interval: "3 dtk setelah putus", status: "Siap", detail: `${reconnecting} sesi sedang menyambung ulang` },
    { nama: "Restore bot saat server start", interval: "Sekali saat start", status: "Sekali", detail: "Menyalakan lagi bot yang berjalan sebelum server dimatikan" },
    { nama: "Cadangan otomatis", interval: backupHours > 0 ? `${backupHours} jam` : "-", status: backupHours > 0 ? "Aktif" : "Mati", detail: "Menyimpan 7 cadangan terbaru" },
    { nama: "Pemantau sistem", interval: "10 dtk", status: "Aktif", detail: `${mon.history.length} sampel riwayat CPU dan RAM` },
    { nama: "Cache metadata grup", interval: "TTL 5 menit", status: "Aktif", detail: `${rt.groupCache} grup tersimpan (admin dan status bot)` },
    { nama: "Cooldown per pengirim", interval: "Saat dipakai", status: "Aktif", detail: `${rt.cooldowns} entri cooldown` },
    { nama: "Cache foto profil", interval: "TTL 5 menit", status: "Aktif", detail: `${rt.photoCache} entri foto profil` },
    { nama: "Reset limit harian", interval: "05:05 WIB", status: "Saat diakses", detail: "Dihitung ulang saat pengguna dipakai pertama kali di hari baru" },
    { nama: "Sesi WhatsApp tambahan", interval: "Realtime", status: `${scopeExtras.length} sesi`, detail: `${totals.extrasOnline} online · maksimal ${MAX_EXTRA_LABEL} per user` },
  ];

  // Konfigurasi bot (hanya bila satu bot dipilih).
  let config = null;
  if (target) {
    const s = U.getSettings(target.id);
    const yn = (v) => (v ? "Ya" : "Tidak");
    config = [
      ["Nama bot", s.botName],
      ["Packname / author", `${s.packname} / ${s.author}`],
      ["Prefix", `${s.prefixMode} · ${s.prefixChars}`],
      ["Owner", `${s.owners.length} dari batas ${auth.maxOwners(target)}`],
      ["Limit harian", s.limitDaily],
      ["Harga 1 limit", `${s.balancePerLimit} saldo`],
      ["Sewa grup wajib", GROUP_SEWA_ENFORCED ? yn(s.sewaRequired) : "Tidak (aturan dimatikan global)"],
      ["Join wajib", s.joinOn ? `Ya · ID ${s.joinId || "kosong"}${s.joinPrivOnly ? " · hanya PM" : ""}${s.joinBypassPremium ? " · premium lolos" : ""}` : "Tidak"],
      ["Auto read", yn(s.autoread)],
      ["Auto typing", yn(s.autotyping)],
      ["Anti call", yn(s.anticall)],
      ["Autosticker grup", (s.autostickerGroups || []).length],
      ["Nomor WhatsApp bot", s.linkedPhone || "belum tertaut"],
    ];
  }

  // Pemeriksaan logika.
  const issueList = [];
  for (const u of scope) {
    for (const it of issuesOf(u, bots.get(u.id), impl, now)) issueList.push({ ...it, bot: u.email });
  }
  let checks;
  if (target) {
    checks = issueList.length
      ? issueList.map(({ level, name, detail }) => ({ level, name, detail }))
      : [{ level: "ok", name: "Tidak ada masalah", detail: "Semua pemeriksaan untuk bot ini lolos." }];
  } else {
    checks = issueList.length
      ? groupIssues(issueList)
      : [{ level: "ok", name: "Tidak ada masalah", detail: "Semua bot lolos pemeriksaan logika." }];
  }
  checks.push(
    backupHours > 0
      ? { level: "ok", name: "Cadangan otomatis aktif", detail: `Setiap ${backupHours} jam.` }
      : { level: "warn", name: "Cadangan otomatis mati", detail: "BACKUP_HOURS=0. Data tidak dicadangkan otomatis." },
  );
  checks.push({ level: "info", name: "Blacklist", detail: `${ctx.numBans} nomor diblacklist, ${ctx.bans} bot dibanned.` });
  checks.sort((a, b) => RANK[b.level] - RANK[a.level]);

  // Jejak keputusan terbaru, terbaru di atas.
  const traceRows = trace
    .filter((t) => !target || t.uid === target.id)
    .slice(-150)
    .reverse()
    .map((t) => ({
      t: t.t,
      stage: t.stage,
      label: LABEL[t.stage] || t.stage,
      cmd: t.cmd,
      sender: t.sender,
      group: t.group,
      bot: byId.get(t.uid)?.email || "-",
    }));

  return {
    generatedAt: now,
    user: target ? { id: target.id, name: target.name, email: target.email } : null,
    stages,
    totals,
    bots: botRows,
    commands,
    modules,
    timers,
    config,
    checks,
    trace: traceRows,
  };
}

module.exports = { hit, report, STAGES, DENIED };
