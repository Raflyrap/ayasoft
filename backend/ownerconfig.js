// Pengaturan akun dan command bot (owner saja):
//   setnamebot <nama>     : ganti nama tampilan akun WhatsApp bot, juga dipakai sebagai {namebot} di pesan
//   setbio <teks>         : ganti status/bio akun WhatsApp bot
//   setpp                 : ganti foto profil bot (dipotong persegi). Reply gambar, atau kirim gambar dengan caption setpp
//   setpppanjang          : sama seperti setpp, tapi gambar dikirim apa adanya tanpa dipotong persegi
//   setcommand <nama> ... : atur satu command: on/off/limit <n>/cd <n>/level <n>/reset (kembali ke bawaan)
//   setopenaikey <key>    : simpan API key OpenAI untuk fitur AI. Hanya lewat chat pribadi demi keamanan.
// Catatan: "setname" sudah dipakai untuk ganti nama GRUP (lihat groupadmin.js), jadi dipisah jadi "setnamebot".
const U = require("./userdata");

const ACTIONS = new Set(["setnamebot", "setbio", "setpp", "setpppanjang", "setcommand", "setopenaikey"]);
const MAX_IMG = 5 * 1024 * 1024;

function unwrap(msg) { return msg?.ephemeralMessage?.message || msg?.viewOnceMessage?.message || msg?.viewOnceMessageV2?.message || msg || {}; }
function imageOf(m, jid) {
  const own = unwrap(m.message);
  if (own.imageMessage) return { key: m.key, message: own };
  const ctx = own.extendedTextMessage?.contextInfo || own.contextInfo;
  const quoted = ctx?.quotedMessage ? unwrap(ctx.quotedMessage) : null;
  if (quoted?.imageMessage) {
    return { key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: quoted };
  }
  return null;
}
async function downloadImage(src, sock) {
  const { downloadMediaMessage } = require("@whiskeysockets/baileys");
  return downloadMediaMessage({ key: src.key, message: src.message }, "buffer", {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage });
}
async function squareCrop(buf) {
  const sharp = require("sharp");
  return sharp(buf).rotate().resize(640, 640, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer();
}

async function run({ sock, jid, m, uid, name, args, isGroup, say, prefix }) {
  const p = prefix || "!";

  if (name === "setopenaikey" && isGroup) return say("Demi keamanan, kirim command ini lewat chat pribadi ke bot, bukan di grup.");

  if (name === "setnamebot") {
    const text = args.join(" ").trim();
    if (!text) return say(`Tulis nama baru untuk bot.\nContoh: ${p}setnamebot Aya Assistant`);
    if (text.length > 25) return say("Nama maksimal 25 karakter (batas WhatsApp).");
    try {
      await sock.updateProfileName(text);
      U.setSettings(uid, { botName: text });
      return say(`Nama bot diganti menjadi *${text}*.`);
    } catch (err) {
      return say(`Gagal mengganti nama: ${err.message}`);
    }
  }

  if (name === "setbio") {
    const text = args.join(" ").trim();
    if (!text) return say(`Tulis bio/status baru.\nContoh: ${p}setbio Powered by AyaSoft 🤖`);
    if (text.length > 139) return say("Bio maksimal 139 karakter (batas WhatsApp).");
    try {
      await sock.updateProfileStatus(text);
      return say("Bio bot diperbarui.");
    } catch (err) {
      return say(`Gagal mengganti bio: ${err.message}`);
    }
  }

  if (name === "setpp" || name === "setpppanjang") {
    const src = imageOf(m, jid);
    if (!src) return say(`Kirim gambar dengan caption ${p}${name}, atau reply gambar dengan command ini.`);
    try {
      let buf = await downloadImage(src, sock);
      if (buf.length > MAX_IMG) return say("Gambar terlalu besar (maksimal 5 MB).");
      if (name === "setpp") buf = await squareCrop(buf);
      await sock.updateProfilePicture(sock.user.id, buf);
      return say(name === "setpp" ? "Foto profil bot diperbarui (dipotong persegi)." : "Foto profil bot diperbarui (ukuran asli, tanpa dipotong).");
    } catch (err) {
      return say(`Gagal mengganti foto profil: ${err.message}`);
    }
  }

  if (name === "setcommand") {
    const cname = (args[0] || "").toLowerCase();
    const sub = (args[1] || "").toLowerCase();
    const val = args[2];
    if (!cname) return say(`Tulis nama command.\nContoh:\n${p}setcommand sticker off\n${p}setcommand sticker cd 10\n${p}setcommand sticker reset`);
    const current = U.getCommands(uid).find((c) => c.name === cname);
    if (!current) return say(`Command "${cname}" tidak ditemukan.`);
    if (!sub) return say(`*${cname}*\n• Aktif: ${current.active ? "ya" : "tidak"}\n• Cooldown: ${current.cd || 0} detik\n• Limit: ${current.limit || 0}\n• Level minimal: ${current.level || 0}\n\nUbah: ${p}setcommand ${cname} on/off/cd/limit/level/reset`);
    if (sub === "reset") {
      // Reset satu command saja tidak tersedia di userdata.js (hanya resetCommandOverrides untuk semua command).
      return say(`Reset per-command belum didukung lewat chat (hanya reset semua command lewat dashboard). Kembalikan manual: ${p}setcommand ${cname} on, lalu atur ulang cd/limit/level ke bawaan.`);
    }
    if (sub === "on" || sub === "off") {
      U.setCommandOverride(uid, cname, { active: sub === "on" });
      return say(`Command *${cname}* sekarang: *${sub === "on" ? "AKTIF" : "NONAKTIF"}*.`);
    }
    if (["cd", "limit", "level"].includes(sub)) {
      const n = parseInt(val, 10);
      if (!(n >= 0)) return say(`Tulis angka 0 atau lebih.\nContoh: ${p}setcommand ${cname} ${sub} 5`);
      U.setCommandOverride(uid, cname, { [sub]: n });
      return say(`${sub === "cd" ? "Cooldown" : sub === "limit" ? "Limit" : "Level minimal"} command *${cname}* diatur ke *${n}*.`);
    }
    return say(`Pilihan tidak dikenal. Pakai: on, off, cd <n>, limit <n>, atau level <n>.`);
  }

  if (name === "setopenaikey") {
    const key = args[0];
    if (!key) {
      const cur = U.getSettings(uid).openaiKey;
      return say(cur ? `API key OpenAI tersimpan (${cur.slice(0, 6)}...${cur.slice(-4)}).\nGanti: ${p}setopenaikey <key baru>\nHapus: ${p}setopenaikey off` : `Belum ada API key OpenAI.\nPakai: ${p}setopenaikey sk-...`);
    }
    if (key.toLowerCase() === "off") { U.setSettings(uid, { openaiKey: "" }); return say("API key OpenAI dihapus."); }
    if (!/^sk-[A-Za-z0-9_-]{10,}$/.test(key)) return say("Format API key tidak biasa untuk OpenAI (harus diawali \"sk-\"). Tetap disimpan, tapi periksa lagi kalau fitur AI gagal.");
    U.setSettings(uid, { openaiKey: key });
    return say(`API key OpenAI disimpan (${key.slice(0, 6)}...${key.slice(-4)}).`);
  }
}

module.exports = { ACTIONS, run };
