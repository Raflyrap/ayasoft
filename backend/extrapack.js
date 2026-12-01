// Paket command tambahan: Game (werewolf2), General (resend, streak), Group management & proteksi grup lengkap.
const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
let sharp = null;
try { sharp = require("sharp"); } catch {}

const { DATA_DIR } = require("./config");

const PROTECT_FLAGS = [
  "antilinkchannel",
  "antilinknokick",
  "antilinkuniversal",
  "antiluar",
  "antisticker",
  "antiwame",
  "antiwamenokick",
];

const ACTIONS = new Set([
  "werewolf2",
  "resend",
  "streak",
  "streakgrup",
  "descgc",
  "groupsetting",
  "kickme",
  "leavegc",
  "linkgc",
  "revokelink",
  "listonline",
  "refreshgroup",
  "reqjoin",
  "setdescgc",
  "setnamegc",
  "setppgc",
  "setppgcpanjang",
  ...PROTECT_FLAGS,
]);

// ---------- Penyimpanan per-user (proteksi grup & streak harian) ----------
const cache = new Map();
const fileOf = (uid) => path.join(DATA_DIR, "users", uid, "extrapack.json");

function load(uid) {
  if (cache.has(uid)) return cache.get(uid);
  let d = { protect: {}, streaks: {}, groupStreaks: {} };
  try {
    const raw = JSON.parse(fs.readFileSync(fileOf(uid), "utf8"));
    if (raw && typeof raw === "object") {
      d = {
        protect: raw.protect || {},
        streaks: raw.streaks || {},
        groupStreaks: raw.groupStreaks || {},
      };
    }
  } catch {}
  cache.set(uid, d);
  return d;
}

function save(uid) {
  const d = cache.get(uid);
  if (!d) return;
  try {
    fs.mkdirSync(path.dirname(fileOf(uid)), { recursive: true });
    fs.writeFileSync(fileOf(uid), JSON.stringify(d));
  } catch {}
}

// ---------- Tracking online terakhir di grup (in-memory, 15 menit terakhir) ----------
const onlineMap = new Map(); // `${uid}|${jid}` -> Map(senderJid -> { ts, phone })
const ONLINE_TTL = 15 * 60 * 1000;

function todayKey() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}
function yesterdayKey() {
  return new Date(Date.now() + 7 * 3600 * 1000 - 86400 * 1000).toISOString().slice(0, 10);
}

function bumpStreak(rec, today, yest) {
  if (!rec) return { current: 1, best: 1, total: 1, last: today };
  if (rec.last === today) return rec;
  const current = rec.last === yest ? (rec.current || 0) + 1 : 1;
  return {
    current,
    best: Math.max(rec.best || 0, current),
    total: (rec.total || 0) + 1,
    last: today,
  };
}

function recordActivity(uid, jid, sender, senderJid, isGroup) {
  const now = Date.now();
  if (isGroup && senderJid) {
    const k = `${uid}|${jid}`;
    let m = onlineMap.get(k);
    if (!m) { m = new Map(); onlineMap.set(k, m); }
    m.set(senderJid, { ts: now, phone: sender });
    if (m.size > 300) {
      for (const [id, v] of m) if (now - v.ts > ONLINE_TTL) m.delete(id);
    }
  }
  const d = load(uid);
  const today = todayKey();
  const prev = d.streaks[sender];
  let dirty = false;
  if (!prev || prev.last !== today) {
    d.streaks[sender] = bumpStreak(prev, today, yesterdayKey());
    dirty = true;
  }
  if (isGroup) {
    d.groupStreaks[jid] = d.groupStreaks[jid] || {};
    const gp = d.groupStreaks[jid][sender];
    if (!gp || gp.last !== today) {
      d.groupStreaks[jid][sender] = bumpStreak(gp, today, yesterdayKey());
      dirty = true;
    }
  }
  if (dirty) save(uid);
}

// ---------- Proteksi grup pada pesan masuk ----------
const RE_CHANNEL = /whatsapp\.com\/channel\/[A-Za-z0-9_-]+/i;
const RE_GROUP_LINK = /chat\.whatsapp\.com\/[A-Za-z0-9]+/i;
const RE_WAME = /(?:https?:\/\/)?(?:api\.)?wa\.me\/\S+/i;
const RE_ANY_URL = /https?:\/\/[^\s]+/i;

function unwrapMsg(msg) {
  let m = msg;
  if (m?.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m?.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m?.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m?.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  return m || {};
}

async function onMessage({ sock, jid, m, uid, text, sender, senderJid, isGroup, isOwner, isAdmin }) {
  recordActivity(uid, jid, sender, senderJid, isGroup);
  if (!isGroup || isOwner || isAdmin) return false;

  const cfg = load(uid).protect[jid];
  if (!cfg) return false;

  const body = String(text || "");
  const inner = unwrapMsg(m.message);
  const isSticker = !!inner.stickerMessage;

  const delMsg = () => sock.sendMessage(jid, { delete: m.key }).catch(() => {});
  const kickUser = () => senderJid && sock.groupParticipantsUpdate(jid, [senderJid], "remove").catch(() => {});
  const warnTag = (msg) => sock.sendMessage(jid, { text: msg, mentions: senderJid ? [senderJid] : [] }).catch(() => {});

  if (cfg.antiluar && sender && !sender.startsWith("62")) {
    await delMsg();
    await warnTag(`@${sender} nomor luar Indonesia (+62) tidak diizinkan di grup ini.`);
    await kickUser();
    return true;
  }

  if (cfg.antisticker && isSticker) {
    await delMsg();
    return true;
  }

  if (cfg.antilinkchannel && RE_CHANNEL.test(body)) {
    await delMsg();
    await warnTag(`@${sender} dilarang mengirim link channel WhatsApp di grup ini.`);
    return true;
  }

  if (cfg.antiwame && RE_WAME.test(body)) {
    await delMsg();
    await warnTag(`@${sender} dilarang mengirim link wa.me di grup ini.`);
    await kickUser();
    return true;
  }

  if (cfg.antiwamenokick && RE_WAME.test(body)) {
    await delMsg();
    await warnTag(`@${sender} link wa.me dihapus (antiwamenokick aktif).`);
    return true;
  }

  if (cfg.antilinknokick && RE_GROUP_LINK.test(body)) {
    await delMsg();
    await warnTag(`@${sender} link grup dihapus (antilinknokick aktif).`);
    return true;
  }

  if (cfg.antilinkuniversal && RE_ANY_URL.test(body)) {
    await delMsg();
    await warnTag(`@${sender} dilarang mengirim tautan di grup ini.`);
    return true;
  }

  return false;
}

// ---------- Helper unduh media (image / video / audio / sticker / document) ----------
async function downloadMediaBuffer(msgObj) {
  const inner = unwrapMsg(msgObj);
  const map = [
    ["imageMessage", "image"],
    ["videoMessage", "video"],
    ["audioMessage", "audio"],
    ["stickerMessage", "sticker"],
    ["documentMessage", "document"],
  ];
  for (const [k, type] of map) {
    if (inner[k]) {
      const stream = await downloadContentFromMessage(inner[k], type);
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      return { type, media: inner[k], buffer: Buffer.concat(chunks) };
    }
  }
  return null;
}

function quotedFrom(m) {
  const inner = unwrapMsg(m.message);
  const ctx = inner.extendedTextMessage?.contextInfo
    || inner.imageMessage?.contextInfo
    || inner.videoMessage?.contextInfo
    || inner.documentMessage?.contextInfo
    || inner.audioMessage?.contextInfo
    || inner.stickerMessage?.contextInfo;
  return ctx?.quotedMessage || null;
}

// ---------- Mini-game Werewolf2 per grup ----------
const wwGames = new Map(); // `${uid}|${jid}` -> game state

function wwKey(uid, jid) { return `${uid}|${jid}`; }

async function runWerewolf2({ sock, jid, uid, sender, senderJid, args, prefix, say }) {
  const sub = String(args[0] || "").toLowerCase();
  const key = wwKey(uid, jid);
  const g = wwGames.get(key);

  if (!sub || sub === "help") {
    return say(
      `*WEREWOLF 2*\n\n` +
      `• ${prefix}werewolf2 create — buat room baru\n` +
      `• ${prefix}werewolf2 join — gabung ke room\n` +
      `• ${prefix}werewolf2 start — mulai game (min 4 pemain)\n` +
      `• ${prefix}werewolf2 vote @user — vote pemain mencurigakan\n` +
      `• ${prefix}werewolf2 status — cek status permainan\n` +
      `• ${prefix}werewolf2 stop — akhiri permainan`
    );
  }

  if (sub === "create") {
    if (g) return say(`Room Werewolf sudah ada (${g.players.length} pemain). Ketik ${prefix}werewolf2 join untuk ikut.`);
    wwGames.set(key, {
      host: sender,
      phase: "lobby",
      players: [{ phone: sender, jid: senderJid, alive: true, role: "" }],
      votes: {},
      createdAt: Date.now(),
    });
    return say(`🐺 Room *Werewolf 2* dibuat oleh @${sender}!\nKetik *${prefix}werewolf2 join* untuk bergabung (minimal 4 pemain), lalu *${prefix}werewolf2 start*.`);
  }

  if (sub === "join") {
    if (!g) return say(`Belum ada room. Buat dulu dengan ${prefix}werewolf2 create.`);
    if (g.phase !== "lobby") return say("Game sudah berjalan, tunggu ronde berikutnya.");
    if (g.players.some((p) => p.phone === sender)) return say("Kamu sudah bergabung di room ini.");
    if (g.players.length >= 12) return say("Room sudah penuh (maksimal 12 pemain).");
    g.players.push({ phone: sender, jid: senderJid, alive: true, role: "" });
    return say(`✅ @${sender} bergabung! Total pemain: ${g.players.length}/12.`);
  }

  if (sub === "start") {
    if (!g) return say(`Belum ada room. Ketik ${prefix}werewolf2 create.`);
    if (g.phase !== "lobby") return say("Game sudah berjalan.");
    if (g.players.length < 4) return say(`Minimal 4 pemain untuk mulai (sekarang ${g.players.length} pemain).`);
    const roles = ["Werewolf", "Seer", "Guardian"];
    if (g.players.length >= 7) roles.push("Werewolf");
    while (roles.length < g.players.length) roles.push("Villager");
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }
    g.players.forEach((p, i) => { p.role = roles[i]; });
    g.phase = "day";
    g.votes = {};

    const roleDesc = {
      Werewolf: "🐺 Kamu adalah *Werewolf*! Menyamarlah dan singkirkan warga.",
      Seer: "🔮 Kamu adalah *Seer*! Bantu warga menebak siapa Werewolf.",
      Guardian: "🛡️ Kamu adalah *Guardian*! Lindungi warga dari tuduhan salah.",
      Villager: "👤 Kamu adalah *Villager*! Diskusikan & vote siapa Werewolf-nya.",
    };
    for (const p of g.players) {
      sock.sendMessage(p.jid, { text: `*[Werewolf 2]*\n${roleDesc[p.role]}` }).catch(() => {});
    }
    const list = g.players.map((p, i) => `${i + 1}. @${p.phone}`).join("\n");
    return sock.sendMessage(jid, {
      text: `🌙 *Werewolf 2 Dimulai!*\nRole sudah dikirim ke chat pribadi masing-masing.\n\nPemain:\n${list}\n\nDiskusikan dan vote tersangka dengan *${prefix}werewolf2 vote @user*!`,
      mentions: g.players.map((p) => p.jid),
    });
  }

  if (sub === "vote") {
    if (!g || g.phase !== "day") return say("Tidak ada sesi voting Werewolf yang aktif.");
    const voter = g.players.find((p) => p.phone === sender && p.alive);
    if (!voter) return say("Kamu bukan pemain aktif di game ini.");
    const rawTarget = String(args[1] || "").replace(/[^0-9]/g, "");
    const target = g.players.find((p) => p.alive && (p.phone === rawTarget || p.phone.endsWith(rawTarget) && rawTarget.length >= 6));
    if (!target) return say(`Tag/tulis nomor pemain yang masih hidup. Contoh: ${prefix}werewolf2 vote @user`);
    g.votes[sender] = target.phone;
    const alive = g.players.filter((p) => p.alive);
    const needed = Math.ceil(alive.length / 2);
    const counts = {};
    for (const v of Object.values(g.votes)) counts[v] = (counts[v] || 0) + 1;
    const count = counts[target.phone] || 0;

    if (count >= needed) {
      target.alive = false;
      g.votes = {};
      const wolvesLeft = g.players.filter((p) => p.alive && p.role === "Werewolf").length;
      const villLeft = g.players.filter((p) => p.alive && p.role !== "Werewolf").length;
      if (wolvesLeft === 0) {
        wwGames.delete(key);
        return say(`⚖️ @${target.phone} dieliminasi (Role: *${target.role}*).\n\n🎉 *WARGA MENANG!* Semua Werewolf berhasil ditangkap!`);
      }
      if (wolvesLeft >= villLeft) {
        const wolves = g.players.filter((p) => p.role === "Werewolf").map((p) => "@" + p.phone).join(", ");
        wwGames.delete(key);
        return say(`⚖️ @${target.phone} dieliminasi (Role: *${target.role}*).\n\n🐺 *WEREWOLF MENANG!* Werewolf: ${wolves}`);
      }
      return say(`⚖️ @${target.phone} dieliminasi (Role: *${target.role}*).\nGame berlanjut! Sisa pemain hidup: ${alive.length - 1}.`);
    }
    return say(`🗳️ @${sender} memilih @${target.phone} (${count}/${needed} suara untuk eliminasi).`);
  }

  if (sub === "status") {
    if (!g) return say("Tidak ada game Werewolf yang sedang berjalan.");
    const list = g.players.map((p, i) => `${i + 1}. @${p.phone} ${p.alive ? "🟢" : "💀"}`).join("\n");
    return sock.sendMessage(jid, {
      text: `*Status Werewolf 2* (${g.phase})\n\n${list}`,
      mentions: g.players.map((p) => p.jid),
    });
  }

  if (sub === "stop") {
    if (!g) return say("Tidak ada game Werewolf yang berjalan.");
    wwGames.delete(key);
    return say("🛑 Game Werewolf 2 dihentikan.");
  }

  return say(`Sub-perintah tidak dikenal. Ketik ${prefix}werewolf2 help`);
}

// ---------- Eksekusi command ----------
async function run({ sock, jid, m, uid, name, args, sender, senderJid, isGroup, isOwner, say, prefix }) {
  // 1. Toggle proteksi grup
  if (PROTECT_FLAGS.includes(name)) {
    if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
    const d = load(uid);
    d.protect[jid] = d.protect[jid] || {};
    const arg = String(args[0] || "").toLowerCase();
    if (arg === "on" || arg === "1" || arg === "aktif") {
      d.protect[jid][name] = true;
      save(uid);
      return say(`✅ *${name}* diaktifkan di grup ini.`);
    }
    if (arg === "off" || arg === "0" || arg === "mati") {
      d.protect[jid][name] = false;
      save(uid);
      return say(`❌ *${name}* dimatikan di grup ini.`);
    }
    const cur = !!d.protect[jid][name];
    return say(`Status *${name}* di grup ini: *${cur ? "AKTIF" : "NONAKTIF"}*.\nGunakan: ${prefix}${name} on / off`);
  }

  // 2. Game Werewolf2
  if (name === "werewolf2") {
    if (!isGroup) return say("Werewolf2 hanya bisa dimainkan di dalam grup.");
    return runWerewolf2({ sock, jid, uid, sender, senderJid, args, prefix, say });
  }

  // 3. General: resend (kirim ulang pesan/media yang di-reply)
  if (name === "resend") {
    const q = quotedFrom(m);
    if (!q) return say(`Reply pesan atau media yang ingin dikirim ulang dengan ${prefix}resend.`);
    const inner = unwrapMsg(q);
    const dl = await downloadMediaBuffer(inner).catch(() => null);
    if (dl) {
      const caption = inner[dl.type + "Message"]?.caption || "";
      const payload = { [dl.type]: dl.buffer };
      if (caption && (dl.type === "image" || dl.type === "video" || dl.type === "document")) payload.caption = caption;
      if (dl.type === "document") {
        payload.mimetype = dl.media.mimetype || "application/octet-stream";
        payload.fileName = dl.media.fileName || "file";
      }
      return sock.sendMessage(jid, payload, { quoted: m });
    }
    const txt = inner.conversation || inner.extendedTextMessage?.text || "";
    if (txt) return sock.sendMessage(jid, { text: txt }, { quoted: m });
    return say("Jenis pesan yang di-reply tidak bisa dikirim ulang.");
  }

  // 4. General: streak
  if (name === "streak") {
    const d = load(uid);
    const s = d.streaks[sender] || { current: 1, best: 1, total: 1, last: todayKey() };
    return say(
      `🔥 *Streak Harian Kamu*\n\n` +
      `• Streak saat ini: *${s.current} hari*\n` +
      `• Rekor tertinggi: *${s.best} hari*\n` +
      `• Total hari aktif: *${s.total} hari*`
    );
  }

  // 5. Group: streakgrup
  if (name === "streakgrup") {
    if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
    const d = load(uid);
    const gm = d.groupStreaks[jid] || {};
    const list = Object.entries(gm)
      .sort((a, b) => (b[1].current || 0) - (a[1].current || 0) || (b[1].best || 0) - (a[1].best || 0))
      .slice(0, 10);
    if (!list.length) return say("Belum ada data streak di grup ini.");
    const lines = list.map(([ph, s], i) => `${i + 1}. @${ph} — 🔥 ${s.current} hari (rekor ${s.best})`);
    return sock.sendMessage(jid, {
      text: `🔥 *Top Streak Grup*\n\n${lines.join("\n")}`,
      mentions: list.map(([ph]) => ph + "@s.whatsapp.net"),
    }, { quoted: m });
  }

  // ---------- Group Management ----------
  if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");

  if (name === "descgc") {
    const meta = await sock.groupMetadata(jid);
    return say(meta.desc ? `*Deskripsi Grup ${meta.subject}:*\n\n${meta.desc}` : `Grup *${meta.subject}* belum memiliki deskripsi.`);
  }

  if (name === "groupsetting") {
    const mode = String(args[0] || "").toLowerCase();
    if (mode === "open" || mode === "buka") {
      await sock.groupSettingUpdate(jid, "not_announcement");
      return say("🔓 Grup dibuka — semua anggota bisa mengirim pesan.");
    }
    if (mode === "close" || mode === "tutup") {
      await sock.groupSettingUpdate(jid, "announcement");
      return say("🔒 Grup ditutup — hanya admin yang bisa mengirim pesan.");
    }
    return say(`Gunakan: ${prefix}groupsetting open / close`);
  }

  if (name === "kickme") {
    await say("👋 Selamat tinggal!");
    await sock.groupParticipantsUpdate(jid, [senderJid], "remove").catch(() => say("Gagal mengeluarkanmu (pastikan bot adalah admin grup)."));
    return;
  }

  if (name === "leavegc") {
    await say("👋 Bot keluar dari grup ini. Sampai jumpa!");
    await sock.groupLeave(jid);
    return;
  }

  if (name === "linkgc") {
    const code = await sock.groupInviteCode(jid);
    return say(`🔗 *Link Grup:*\nhttps://chat.whatsapp.com/${code}`);
  }

  if (name === "revokelink") {
    const code = await sock.groupRevokeInvite(jid);
    return say(`♻️ Link grup berhasil direset!\nLink baru: https://chat.whatsapp.com/${code}`);
  }

  if (name === "listonline") {
    const k = `${uid}|${jid}`;
    const map = onlineMap.get(k);
    const now = Date.now();
    const active = [];
    if (map) {
      for (const [id, v] of map) {
        if (now - v.ts <= ONLINE_TTL) active.push({ id, phone: v.phone, mins: Math.max(0, Math.floor((now - v.ts) / 60000)) });
      }
    }
    if (!active.length) return say("Belum ada anggota yang terdeteksi aktif dalam 15 menit terakhir.");
    active.sort((a, b) => a.mins - b.mins);
    const lines = active.slice(0, 30).map((x, i) => `${i + 1}. @${x.phone} (${x.mins === 0 ? "baru saja" : x.mins + "m lalu"})`);
    return sock.sendMessage(jid, {
      text: `🟢 *Anggota Aktif (${active.length})*\n\n${lines.join("\n")}`,
      mentions: active.slice(0, 30).map((x) => x.id),
    }, { quoted: m });
  }

  if (name === "refreshgroup") {
    const meta = await sock.groupMetadata(jid);
    const admins = (meta.participants || []).filter((p) => p.admin).length;
    return say(`🔄 Metadata grup *${meta.subject}* berhasil diperbarui.\n• Anggota: ${meta.participants?.length || 0}\n• Admin: ${admins}`);
  }

  if (name === "reqjoin") {
    const sub = String(args[0] || "").toLowerCase();
    const pending = await sock.groupRequestParticipantsList(jid).catch(() => []);
    if (!pending.length) return say("Tidak ada permintaan bergabung yang menunggu persetujuan.");
    if (sub === "acc" || sub === "approve" || sub === "reject" || sub === "tolak") {
      const action = (sub === "acc" || sub === "approve") ? "approve" : "reject";
      const target = String(args[1] || "").toLowerCase();
      const jids = target === "all" || !target
        ? pending.map((p) => p.jid)
        : pending.filter((p) => p.jid.includes(target.replace(/\D/g, ""))).map((p) => p.jid);
      if (!jids.length) return say("Nomor tidak ditemukan di daftar permintaan bergabung.");
      await sock.groupRequestParticipantsUpdate(jid, jids, action);
      return say(`${action === "approve" ? "✅ Disetujui" : "❌ Ditolak"}: ${jids.length} permintaan bergabung.`);
    }
    const list = pending.map((p, i) => `${i + 1}. +${String(p.jid).split("@")[0]}`).join("\n");
    return say(`📋 *Permintaan Bergabung (${pending.length})*\n\n${list}\n\nGunakan:\n• ${prefix}reqjoin acc all\n• ${prefix}reqjoin reject all`);
  }

  if (name === "setdescgc") {
    const desc = args.join(" ").trim();
    if (!desc) return say(`Tulis deskripsi baru. Contoh: ${prefix}setdescgc Grup resmi komunitas.`);
    await sock.groupUpdateDescription(jid, desc);
    return say("✅ Deskripsi grup berhasil diperbarui.");
  }

  if (name === "setnamegc") {
    const title = args.join(" ").trim();
    if (!title) return say(`Tulis nama grup baru. Contoh: ${prefix}setnamegc Komunitas AyaSoft`);
    await sock.groupUpdateSubject(jid, title);
    return say(`✅ Nama grup diubah menjadi *${title}*.`);
  }

  if (name === "setppgc" || name === "setppgcpanjang") {
    const src = quotedFrom(m) || m.message;
    const dl = await downloadMediaBuffer(src).catch(() => null);
    if (!dl || dl.type !== "image") return say(`Kirim atau reply gambar dengan perintah ${prefix}${name}.`);
    let buf = dl.buffer;
    if (name === "setppgcpanjang" && sharp) {
      buf = await sharp(buf)
        .resize(640, 640, { fit: "contain", background: { r: 15, g: 18, b: 36, alpha: 1 } })
        .jpeg({ quality: 90 })
        .toBuffer();
    }
    await sock.updateProfilePicture(jid, buf);
    return say(`✅ Foto profil grup berhasil diperbarui${name === "setppgcpanjang" ? " (rasio penuh)" : ""}.`);
  }
}

module.exports = { ACTIONS, onMessage, run };
