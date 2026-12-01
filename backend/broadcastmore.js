// Broadcast lanjutan, dengan tahap konfirmasi supaya tidak terkirim tidak sengaja:
//   bcgroup <teks>       : siapkan broadcast ke semua grup
//   bcgchidetag <teks>   : sama seperti bcgroup, tapi tiap pesan mem-ping semua anggota grup itu diam-diam (hidetag)
//   bchidetag <teks>     : hidetag ke SATU grup ini saja (tempat command dijalankan), langsung terkirim tanpa konfirmasi
//   bcpc <teks>          : siapkan broadcast ke semua kontak pribadi yang pernah chat bot
//   bcconfirm            : kirim broadcast yang sedang menunggu konfirmasi (bcgroup/bcgchidetag/bcpc)
//   bccancel             : batalkan broadcast yang menunggu konfirmasi atau yang sedang berjalan
//   bcstat               : lihat progres broadcast yang sedang berjalan atau menunggu konfirmasi
//   mutebc on/off        : saklar darurat, saat AKTIF semua command bc* di atas (kecuali bchidetag) diblokir
// Job disimpan di memori (hilang kalau bot restart), karena broadcast tidak perlu bertahan lama.
const U = require("./userdata");

const ACTIONS = new Set(["bcgroup", "bcgchidetag", "bchidetag", "bcpc", "bcconfirm", "bccancel", "bcstat", "mutebc"]);
const DELAY_MS = 2000;
const MAX_TARGETS = 500;
const CONFIRM_TTL_MS = 120_000;
const LABEL = { bcgroup: "grup (teks biasa)", bcgchidetag: "grup (hidetag)", bcpc: "chat pribadi" };

const jobs = new Map(); // uid -> { pending?: {...}, running?: {...} }
const jobOf = (uid) => jobs.get(uid) || {};
const setJob = (uid, patch) => jobs.set(uid, { ...jobOf(uid), ...patch });

async function resolveTargets(kind, sock, uid, settings) {
  if (kind === "bcpc") {
    const E = require("./economy");
    return E.listAll(uid, settings).map((u) => `${u.phone}@s.whatsapp.net`).slice(0, MAX_TARGETS);
  }
  const groups = Object.keys(await sock.groupFetchAllParticipating());
  return groups.slice(0, MAX_TARGETS);
}

async function sendOne(sock, kind, jid, text) {
  if (kind === "bcgchidetag" || kind === "bchidetag") {
    const meta = await sock.groupMetadata(jid);
    const botPhone = String(sock.user?.id || "").split(":")[0];
    const mentions = meta.participants.map((p) => p.id).filter((id) => !id.startsWith(botPhone));
    return sock.sendMessage(jid, { text, mentions });
  }
  return sock.sendMessage(jid, { text });
}

function startRunning(uid, sock, kind, text, targets, bot) {
  const job = { kind, text, total: targets.length, done: 0, ok: 0, fail: 0, startedAt: Date.now(), cancel: false };
  setJob(uid, { pending: undefined, running: job });
  (async () => {
    for (const t of targets) {
      if (job.cancel) break;
      try { await sendOne(sock, kind, t, `*[ Pengumuman ]*\n\n${text}`); job.ok++; } catch (err) { job.fail++; bot?.log?.(`Broadcast gagal ke ${t}: ${err.message}`, "warn"); }
      job.done++;
      await new Promise((r) => setTimeout(r, DELAY_MS));
    }
    setJob(uid, { running: undefined });
    bot?.log?.(`Broadcast ${kind} selesai: ${job.ok}/${job.total} terkirim${job.cancel ? " (dibatalkan)" : ""}.`);
  })();
}

async function run({ sock, jid, uid, name, args, isGroup, settings, say, bot }) {
  const p = "!"; // hanya untuk contoh di pesan bantuan

  if (name === "mutebc") {
    const v = (args[0] || "").toLowerCase();
    if (!["on", "off"].includes(v)) return say(`Saklar darurat broadcast: ${settings.broadcastMuted ? "AKTIF (bc* diblokir)" : "mati"}.\nPakai: mutebc on  atau  mutebc off`);
    U.setSettings(uid, { broadcastMuted: v === "on" });
    return say(`Saklar darurat broadcast sekarang: *${v === "on" ? "AKTIF, semua bc* diblokir" : "mati"}*.`);
  }

  if (name === "bcstat") {
    const { pending, running } = jobOf(uid);
    if (running) return say(`*STATUS BROADCAST*\n\nJenis  : ${LABEL[running.kind] || running.kind}\nProgres: ${running.done}/${running.total}\nSukses : ${running.ok}\nGagal  : ${running.fail}\nBerjalan sejak: ${Math.round((Date.now() - running.startedAt) / 1000)} detik lalu\n\nBatalkan dengan: bccancel`);
    if (pending) return say(`*MENUNGGU KONFIRMASI*\n\nJenis  : ${LABEL[pending.kind] || pending.kind}\nTarget : ${pending.targets.length}\nPesan  : ${pending.text.slice(0, 200)}\n\nKirim dengan: bcconfirm\nBatalkan dengan: bccancel`);
    return say("Tidak ada broadcast yang sedang berjalan atau menunggu konfirmasi.");
  }

  if (name === "bccancel") {
    const { pending, running } = jobOf(uid);
    if (running) { running.cancel = true; return say(`Broadcast dihentikan setelah pesan ke-${running.done} dari ${running.total}. Sisanya tidak dikirim.`); }
    if (pending) { setJob(uid, { pending: undefined }); return say("Broadcast yang menunggu konfirmasi dibatalkan."); }
    return say("Tidak ada broadcast untuk dibatalkan.");
  }

  if (name === "bcconfirm") {
    const { pending, running } = jobOf(uid);
    if (running) return say("Sudah ada broadcast yang sedang berjalan. Tunggu sampai selesai atau pakai bccancel.");
    if (!pending) return say("Tidak ada broadcast yang menunggu konfirmasi. Mulai dulu dengan bcgroup, bcgchidetag, atau bcpc.");
    if (Date.now() > pending.expiresAt) { setJob(uid, { pending: undefined }); return say("Broadcast ini sudah kedaluwarsa (lebih dari 2 menit). Mulai ulang."); }
    say(`Mengirim ke ${pending.targets.length} ${LABEL[pending.kind] || ""}. Pakai bcstat untuk cek progres, bccancel untuk menghentikan.`);
    return startRunning(uid, sock, pending.kind, pending.text, pending.targets, bot);
  }

  // bcgroup, bcgchidetag, bcpc: siapkan broadcast, tunggu bcconfirm.
  if (name === "bcgroup" || name === "bcgchidetag" || name === "bcpc") {
    if (settings.broadcastMuted) return say("Saklar darurat broadcast sedang AKTIF. Matikan dulu dengan: mutebc off");
    const text = args.join(" ").trim();
    if (!text) return say(`Tulis pesannya.\nContoh: ${name} Bot akan maintenance malam ini`);
    const { pending, running } = jobOf(uid);
    if (running) return say("Masih ada broadcast yang sedang berjalan. Tunggu selesai atau pakai bccancel.");
    if (pending) return say(`Masih ada broadcast lain menunggu konfirmasi (${LABEL[pending.kind]}). Kirim dengan bcconfirm, atau batalkan dengan bccancel dulu.`);
    let targets;
    try { targets = await resolveTargets(name, sock, uid, settings); } catch (err) { return say(`Gagal mengambil daftar target: ${err.message}`); }
    if (!targets.length) return say(name === "bcpc" ? "Belum ada kontak pribadi yang tercatat." : "Bot belum berada di grup mana pun.");
    setJob(uid, { pending: { kind: name, text, targets, expiresAt: Date.now() + CONFIRM_TTL_MS } });
    return say(`*KONFIRMASI BROADCAST*\n\nJenis  : ${LABEL[name]}\nTarget : ${targets.length}\nPesan  :\n${text}\n\nKetik *bcconfirm* untuk mengirim, atau *bccancel* untuk membatalkan.\nKedaluwarsa dalam 2 menit.`);
  }

  // bchidetag: langsung ke grup aktif, tanpa konfirmasi (hanya satu grup, risikonya kecil).
  if (name === "bchidetag") {
    if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
    if (settings.broadcastMuted) return say("Saklar darurat broadcast sedang AKTIF. Matikan dulu dengan: mutebc off");
    const text = args.join(" ").trim();
    if (!text) return say(`Tulis pesannya.\nContoh: ${p}bchidetag Perhatian semua!`);
    try { await sendOne(sock, "bchidetag", jid, text); } catch (err) { return say(`Gagal mengirim: ${err.message}`); }
    return say("Pesan terkirim ke grup ini (semua anggota ikut di-ping diam-diam).");
  }
}

module.exports = { ACTIONS, run };
