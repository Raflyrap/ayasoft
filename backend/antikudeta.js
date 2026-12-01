// Antikudeta: melindungi struktur admin grup.
//  - `antikudeta enable|disable`: mengaktifkan perlindungan di grup ini.
//  - `addwhitelist <@user | reply | nomor>`: member whitelist dianggap sah dan tidak ditendang.
//
// Saat aktif, perubahan admin oleh pelaku yang tidak sah (bukan owner grup, bukan owner bot,
// bukan member whitelist) akan dibatalkan lalu pelaku dikeluarkan dari grup:
//  - promote  : admin yang diangkat diturunkan kembali
//  - demote   : admin yang diturunkan diangkat kembali
//  - remove   : admin/owner yang dikeluarkan dimasukkan kembali (dan dijadikan admin lagi bila sebelumnya admin)
// Bot harus menjadi admin grup. Aksi oleh bot sendiri diabaikan.
//
// Data per bot di DATA_DIR/users/<uid>/antikudeta.json:
//   { "<jid grup>": { on: boolean, whitelist: ["<nomor>", ...] } }
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");
const U = require("./userdata");

const ACTIONS = new Set(["antikudeta", "addwhitelist", "delwhitelist", "listwhitelist"]);
const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const fileOf = (uid) => path.join(DATA_DIR, "users", uid, "antikudeta.json");

// ---------- penyimpanan ----------
const store = new Map();
function load(uid) {
  if (!store.has(uid)) {
    let d = {};
    try { d = JSON.parse(fs.readFileSync(fileOf(uid), "utf8")); } catch (_) {}
    store.set(uid, d);
  }
  return store.get(uid);
}
function save(uid) {
  const f = fileOf(uid);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(load(uid)));
  fs.renameSync(tmp, f);
}
const peek = (uid, jid) => load(uid)[jid] || {};
const whitelistOf = (uid, jid) => peek(uid, jid).whitelist || [];

// Aktif bila diaktifkan di grup DAN command-nya aktif di dashboard.
function isOn(uid, jid) {
  if (!peek(uid, jid).on) return false;
  const c = U.getCommands(uid).find((x) => x.name === "antikudeta");
  return !!c && c.active && !c.maintenance;
}

// ---------- metadata grup, di-cache 60 detik ----------
const metaCache = new Map();
async function metaOf(sock, jid, fresh = false) {
  const c = metaCache.get(jid);
  if (!fresh && c && Date.now() - c.at < 60000) return c.meta;
  const meta = await sock.groupMetadata(jid);
  metaCache.set(jid, { at: Date.now(), meta });
  return meta;
}

// Daftar nomor (digit) yang mewakili sebuah JID, termasuk nomor telepon bila ID-nya LID.
function idsOf(meta, jid) {
  const set = new Set();
  if (phoneOf(jid)) set.add(phoneOf(jid));
  const p = (meta?.participants || []).find((x) => x.id === jid || phoneOf(x.id) === phoneOf(jid));
  if (p && phoneOf(p.phoneNumber)) set.add(phoneOf(p.phoneNumber));
  return set;
}
const sameAny = (a, b) => [...a].some((x) => b.has(x));

// Nomor admin sebelum perubahan, dipakai untuk tahu apakah anggota yang dikeluarkan dulunya admin.
const adminSnapshot = new Map();
function snapshot(jid, meta) {
  const s = new Set();
  for (const p of meta.participants || []) {
    if (p.admin) [phoneOf(p.id), phoneOf(p.phoneNumber)].filter(Boolean).forEach((n) => s.add(n));
  }
  adminSnapshot.set(jid, s);
}

// ---------- command ----------
async function run({ sock, jid, m, uid, name, args, say, prefix }) {
  if (name === "addwhitelist") return runWhitelist({ sock, jid, m, uid, args, say, prefix });
  if (name === "delwhitelist") return runDelWhitelist({ sock, jid, m, uid, args, say, prefix });
  if (name === "listwhitelist") return runListWhitelist({ sock, jid, m, uid, say });

  const v = (args[0] || "").toLowerCase();
  const g = (load(uid)[jid] ??= {});
  if (!["enable", "disable"].includes(v)) {
    return say(`Antikudeta grup ini: ${g.on ? "AKTIF" : "mati"}.\nPakai: ${prefix}antikudeta enable atau ${prefix}antikudeta disable`);
  }
  g.on = v === "enable";
  save(uid);
  let note = "";
  if (g.on) {
    const meta = await metaOf(sock, jid, true).catch(() => null);
    if (meta) {
      snapshot(jid, meta);
      const botPhone = phoneOf(sock.user?.id);
      const me = meta.participants.find((p) => phoneOf(p.id) === botPhone || phoneOf(p.phoneNumber) === botPhone);
      if (!me?.admin) note = "\nJadikan bot admin grup supaya bisa membatalkan perubahan dan mengeluarkan pelaku.";
    }
  }
  return say(`Antikudeta ${g.on ? "diaktifkan" : "dimatikan"}.${note}`);
}

async function runWhitelist({ sock, jid, m, uid, args, say, prefix }) {
  const meta = await metaOf(sock, jid).catch(() => null);
  if (!meta) return say("Gagal mengambil data grup, coba lagi.");
  const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.contextInfo || {};
  const targets = new Set(ctx.mentionedJid || []);
  if (ctx.participant) targets.add(ctx.participant);
  for (const a of args) {
    const n = a.replace(/\D/g, "");
    if (/^\d{8,15}$/.test(n)) targets.add(`${n}@s.whatsapp.net`);
  }
  if (!targets.size) return say(`Tag, reply, atau tulis nomor yang mau di-whitelist.\nContoh: ${prefix}addwhitelist @user`);

  const d = load(uid);
  const g = (d[jid] ??= {});
  const list = new Set(g.whitelist || []);
  const added = [];
  for (const t of targets) {
    const nums = [...idsOf(meta, t)];
    const phone = nums[0];
    if (!phone || list.has(phone)) continue;
    list.add(phone);
    added.push(phone);
  }
  g.whitelist = [...list];
  save(uid);
  if (!added.length) return say("Semua nomor tadi sudah ada di whitelist.");
  return say(`${added.length} member ditambahkan ke whitelist antikudeta.`);
}

// Hapus member dari whitelist: tag, reply, nomor, atau "all" untuk mengosongkan.
async function runDelWhitelist({ sock, jid, m, uid, args, say, prefix }) {
  const g = (load(uid)[jid] ??= {});
  const list = g.whitelist || [];
  if (!list.length) return say("Whitelist antikudeta di grup ini masih kosong.");
  if (["all", "semua"].includes((args[0] || "").toLowerCase())) {
    g.whitelist = [];
    save(uid);
    return say(`Whitelist dikosongkan (${list.length} nomor dihapus).`);
  }
  const meta = await metaOf(sock, jid).catch(() => null);
  if (!meta) return say("Gagal mengambil data grup, coba lagi.");
  const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.contextInfo || {};
  const targets = new Set(ctx.mentionedJid || []);
  if (ctx.participant) targets.add(ctx.participant);
  for (const a of args) {
    const n = a.replace(/\D/g, "");
    if (/^\d{8,15}$/.test(n)) targets.add(`${n}@s.whatsapp.net`);
  }
  if (!targets.size) return say(`Tag, reply, atau tulis nomor yang mau dihapus dari whitelist.\nContoh: ${prefix}delwhitelist @user\nKosongkan semua: ${prefix}delwhitelist all`);
  const remove = new Set();
  for (const t of targets) for (const n of idsOf(meta, t)) remove.add(n);
  const kept = list.filter((n) => !remove.has(n));
  const removed = list.length - kept.length;
  if (!removed) return say("Nomor itu tidak ada di whitelist.");
  g.whitelist = kept;
  save(uid);
  return say(`${removed} member dihapus dari whitelist antikudeta.`);
}

// Daftar member whitelist.
async function runListWhitelist({ sock, jid, m, uid, say }) {
  const list = whitelistOf(uid, jid);
  if (!list.length) return say("Whitelist antikudeta di grup ini masih kosong.");
  const text = `*WHITELIST ANTIKUDETA (${list.length})*\n\n${list.map((n, i) => `${i + 1}. @${n}`).join("\n")}`;
  return sock.sendMessage(jid, { text, mentions: list.map((n) => `${n}@s.whatsapp.net`) }, { quoted: m });
}

// ---------- event group-participants.update ----------
// Dipanggil dari server.js. Tidak melakukan apa pun bila fitur mati atau bot bukan admin.
async function onParticipants({ sock, uid, update, owners = [], bot }) {
  const { id: jid, action, author } = update;
  if (!["promote", "demote", "remove"].includes(action)) return;
  if (!isOn(uid, jid)) return;

  const meta = await metaOf(sock, jid, true);
  const prevAdmins = adminSnapshot.get(jid) || new Set();
  snapshot(jid, meta);

  const botPhone = phoneOf(sock.user?.id);
  const me = meta.participants.find((p) => phoneOf(p.id) === botPhone || phoneOf(p.phoneNumber) === botPhone);
  if (!me?.admin) return bot?.log?.("Antikudeta dilewati: bot bukan admin grup.", "warn");

  if (!author) return;
  const authorIds = idsOf(meta, author);
  if (authorIds.has(botPhone)) return; // aksi oleh bot sendiri

  // Target yang relevan: promote/demote selalu, remove hanya bila yang dikeluarkan dulunya admin.
  const targets = (update.participants || [])
    .map((p) => (typeof p === "string" ? p : p.id))
    .filter((t) => t && !sameAny(idsOf(meta, t), authorIds)) // keluar sendiri bukan kudeta
    .filter((t) => !idsOf(meta, t).has(botPhone)) // bot sendiri tidak diproses
    .filter((t) => action !== "remove" || [...idsOf(meta, t)].some((n) => prevAdmins.has(n)));
  if (!targets.length) return;

  // Pelaku yang sah: owner grup, owner bot, dan member whitelist.
  const groupOwner = meta.owner ? idsOf(meta, meta.owner) : new Set();
  const ownerSet = new Set(owners.map((o) => phoneOf(o.phone || o)).filter(Boolean));
  const wl = new Set(whitelistOf(uid, jid));
  if (sameAny(authorIds, groupOwner) || sameAny(authorIds, ownerSet) || sameAny(authorIds, wl)) return;

  const authorPhone = [...authorIds][0] || phoneOf(author);
  const tpl = U.getMess(uid).antikudeta;

  for (const t of targets) {
    const tIds = idsOf(meta, t);
    const wasAdmin = [...tIds].some((n) => prevAdmins.has(n));
    try {
      if (action === "promote") {
        await sock.groupParticipantsUpdate(jid, [t], "demote");
      } else if (action === "demote") {
        await sock.groupParticipantsUpdate(jid, [t], "promote");
      } else if (action === "remove") {
        await sock.groupParticipantsUpdate(jid, [t], "add");
        if (wasAdmin) await sock.groupParticipantsUpdate(jid, [t], "promote");
      }
    } catch (err) {
      bot?.log?.(`Antikudeta gagal membatalkan (${action}): ${err.message}`, "warn");
    }
  }

  // Keluarkan pelaku, lalu kirim pemberitahuan.
  try {
    await sock.groupParticipantsUpdate(jid, [author], "remove");
  } catch (err) {
    bot?.log?.(`Antikudeta gagal mengeluarkan pelaku: ${err.message}`, "warn");
  }
  const body = fill(tpl, {
    author: authorPhone,
    author_pn: authorPhone,
    user: targets.map((t) => [...idsOf(meta, t)][0] || phoneOf(t)).join(", "),
    user_pn: [...idsOf(meta, targets[0])][0] || phoneOf(targets[0]),
  });
  try {
    await sock.sendMessage(jid, { text: body, mentions: [author] });
  } catch (err) {
    bot?.log?.(`Antikudeta gagal kirim pesan: ${err.message}`, "warn");
  }
}

function fill(tpl, vars) {
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
}

module.exports = { ACTIONS, run, onParticipants, isOn, idsOf };
