// Fitur grup tambahan: cekabsen, belumabsen, deleteabsen, cekwarn, listwarn, delwarn, resetwarn, setwarn,
// vote, pinmsg, unpinmsg, totag, cekidgroup, grouponlypremium.
// Data memakai berkas yang sama dengan groupfeatures (DATA_DIR/users/<uid>/groups.json):
//   absen: { startedAt, list: [nomor] }   warns: { nomor: n }   maxWarn: n
//   vote:  { topic, by, at, ya: [nomor], tidak: [nomor] }
// Pembatasan admin diatur lewat "cons" di defaults.json (lihat add-group-commands.js).
const gf = require("./groupfeatures");
const groupadmin = require("./groupadmin");

const ACTIONS = new Set([
  "cekabsen", "belumabsen", "deleteabsen",
  "cekwarn", "listwarn", "delwarn", "resetwarn", "setwarn",
  "vote", "pinmsg", "unpinmsg", "totag", "cekidgroup", "grouponlypremium",
]);

const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const wibTime = (ts) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ts));
const ctxOf = (m) => m.message?.extendedTextMessage?.contextInfo || m.message?.contextInfo || {};

// Semua anggota (kecuali bot): { jid untuk mention, ids: semua bentuk nomor milik anggota itu }.
async function membersOf(sock, jid) {
  const meta = await sock.groupMetadata(jid);
  const botPhone = phoneOf(sock.user?.id);
  const out = [];
  for (const p of meta.participants) {
    const ids = [phoneOf(p.id), phoneOf(p.phoneNumber)].filter(Boolean);
    if (ids.includes(botPhone)) continue;
    out.push({ jid: p.id, ids, admin: !!p.admin });
  }
  return { meta, members: out };
}

async function run({ sock, jid, m, uid, name, args, sender, owner, say, prefix }) {
  const p = prefix || "!";
  const g = gf.group(uid, jid);
  const send = (text, mentions = []) => sock.sendMessage(jid, { text, mentions }, { quoted: m });

  // ---------- absen ----------
  if (name === "cekabsen" || name === "belumabsen") {
    if (!g.absen) return say(`*ABSEN BELUM DIMULAI*\n\nBelum ada sesi absen. Admin bisa mulai dengan *${p}mulaiabsen*.`);
    const { members } = await membersOf(sock, jid);
    const present = new Set(g.absen.list || []);
    const hadir = members.filter((x) => x.ids.some((i) => present.has(i)));
    const belum = members.filter((x) => !x.ids.some((i) => present.has(i)));
    const rows = name === "cekabsen" ? hadir : belum;
    const title = name === "cekabsen" ? "SUDAH ABSEN" : "BELUM ABSEN";
    const lines = rows.map((x, i) => `${i + 1}. @${x.ids[0]}`);
    const text = [
      `*${title} (${rows.length}/${members.length})*`,
      `Sesi dimulai: ${wibTime(g.absen.startedAt)} WIB`,
      "",
      ...(lines.length ? lines : [name === "cekabsen" ? "Belum ada yang absen." : "Semua anggota sudah absen. 🎉"]),
    ].join("\n");
    return send(text, rows.map((x) => x.jid));
  }
  if (name === "deleteabsen") {
    if (!g.absen) return say("Tidak ada sesi absen yang aktif di grup ini.");
    const n = (g.absen.list || []).length;
    delete g.absen;
    gf.save(uid);
    return say(`Sesi absen dihapus (${n} kehadiran tercatat dibuang).\nMulai lagi dengan ${p}mulaiabsen.`);
  }

  // ---------- warn ----------
  if (["cekwarn", "listwarn", "delwarn", "resetwarn", "setwarn"].includes(name)) {
    g.warns ??= {};
    const max = gf.maxWarnOf(g);
    const botPhone = phoneOf(sock.user?.id);

    if (name === "setwarn") {
      const n = parseInt(args[0], 10);
      if (!n) return say(`Batas warn saat ini: *${max}* (otomatis dikeluarkan saat mencapainya).\n\nPakai: ${p}setwarn <1-10>\nContoh: ${p}setwarn 5`);
      if (n < 1 || n > 10) return say("Batas warn harus antara 1 sampai 10.");
      g.maxWarn = n;
      gf.save(uid);
      return say(`Batas warn grup diatur ke *${n}*.`);
    }

    if (name === "listwarn") {
      const rows = Object.entries(g.warns).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
      if (!rows.length) return say("Belum ada member yang kena warn.");
      return send(`*DAFTAR WARN (batas ${max})*\n\n${rows.map(([ph, n], i) => `${i + 1}. @${ph}: ${n}/${max}`).join("\n")}`, rows.map(([ph]) => `${ph}@s.whatsapp.net`));
    }

    if (name === "cekwarn") {
      const t = groupadmin.targetsOf(m, args).filter((x) => phoneOf(x) !== botPhone)[0];
      const tp = t ? phoneOf(t) : sender;
      const who = t || `${sender}@s.whatsapp.net`;
      const n = g.warns[tp] || 0;
      return send(`@${tp} punya *${n}/${max}* warn.`, [who]);
    }

    // delwarn / resetwarn butuh sasaran (admin lewat cons)
    const all = (args[0] || "").toLowerCase() === "all" || (args[0] || "").toLowerCase() === "semua";
    if (name === "resetwarn" && all) {
      const n = Object.keys(g.warns).length;
      g.warns = {};
      gf.save(uid);
      return say(`Semua warn di grup ini dihapus (${n} member).`);
    }
    const t = groupadmin.targetsOf(m, args).filter((x) => phoneOf(x) !== botPhone)[0];
    if (!t) return say(`Tag, reply, atau tulis nomor member.\nContoh: ${p}${name} @user${name === "resetwarn" ? `\nHapus semuanya: ${p}resetwarn all` : ""}`);
    const tp = phoneOf(t);
    const cur = g.warns[tp] || 0;
    if (!cur) return send(`@${tp} tidak punya warn.`, [t]);
    if (name === "resetwarn") {
      delete g.warns[tp];
      gf.save(uid);
      return send(`Warn @${tp} direset (sebelumnya ${cur}).`, [t]);
    }
    // delwarn: kurangi satu
    if (cur - 1 <= 0) delete g.warns[tp]; else g.warns[tp] = cur - 1;
    gf.save(uid);
    return send(`Warn @${tp} dikurangi satu: *${Math.max(0, cur - 1)}/${max}*.`, [t]);
  }

  // ---------- vote ----------
  if (name === "vote") {
    const sub = (args[0] || "").toLowerCase();
    const v = g.vote;
    const tally = () => {
      const ya = v.ya.length, tidak = v.tidak.length;
      return `*VOTE*\n${v.topic}\n\n👍 Setuju : ${ya}\n👎 Tidak  : ${tidak}\nTotal   : ${ya + tidak}\n\nDimulai ${wibTime(v.at)} WIB oleh @${v.by}`;
    };
    const isYa = ["ya", "setuju", "yes", "y", "up", "upvote"].includes(sub);
    const isNo = ["tidak", "no", "n", "down", "devote", "downvote"].includes(sub);
    if (v && (isYa || isNo)) {
      v.ya = v.ya.filter((x) => x !== sender);
      v.tidak = v.tidak.filter((x) => x !== sender);
      (isYa ? v.ya : v.tidak).push(sender);
      gf.save(uid);
      return send(`Suara @${sender} tercatat: ${isYa ? "👍 setuju" : "👎 tidak"}.\n\n${tally()}`, [`${sender}@s.whatsapp.net`, `${v.by}@s.whatsapp.net`]);
    }
    if (v && (sub === "cek" || sub === "hasil" || sub === "status")) return send(tally(), [`${v.by}@s.whatsapp.net`]);
    if (sub === "stop" || sub === "selesai" || sub === "hapus" || sub === "end") {
      if (!v) return say("Tidak ada vote yang sedang berjalan.");
      const isStarter = v.by === sender;
      const info = await gf.adminsOf(sock, jid).catch(() => null);
      if (!owner && !isStarter && !(info && info.admins.has(sender))) return say("Hanya admin atau pembuat vote yang bisa menghentikannya.");
      const text = `*VOTE SELESAI*\n\n${tally().replace("*VOTE*\n", "")}`;
      delete g.vote;
      gf.save(uid);
      return send(text, [`${v.by}@s.whatsapp.net`]);
    }
    // vote <topik> -> mulai vote baru
    const topic = args.join(" ").trim();
    if (!topic) {
      return say(v
        ? `${tally()}\n\nSuara: ${p}vote ya  atau  ${p}vote tidak\nHasil : ${p}vote cek\nSelesai: ${p}vote stop`
        : `Tulis topik vote.\nContoh: ${p}vote Mabar malam ini jam 8?\n\nSuara: ${p}vote ya / ${p}vote tidak\nHasil : ${p}vote cek\nSelesai: ${p}vote stop`);
    }
    if (v) return say(`Masih ada vote yang berjalan. Hentikan dulu dengan ${p}vote stop.\n\n${v.topic}`);
    g.vote = { topic: topic.slice(0, 300), by: sender, at: Date.now(), ya: [], tidak: [] };
    gf.save(uid);
    return send(`*VOTE DIMULAI*\n${g.vote.topic}\n\nKetik *${p}vote ya* atau *${p}vote tidak*.\nLihat hasil: ${p}vote cek`, [`${sender}@s.whatsapp.net`]);
  }

  // ---------- pin / unpin pesan ----------
  if (name === "pinmsg" || name === "unpinmsg") {
    const c = ctxOf(m);
    if (!c.stanzaId) return say(`Reply pesan yang mau ${name === "pinmsg" ? "disematkan" : "dilepas"}.\nContoh: reply pesan lalu ketik ${p}${name}${name === "pinmsg" ? " 7d" : ""}`);
    const key = { remoteJid: jid, fromMe: false, id: c.stanzaId, participant: c.participant };
    const DUR = { "24h": 86400, "1d": 86400, "7d": 604800, "30d": 2592000 };
    const dur = DUR[(args[0] || "7d").toLowerCase()];
    if (name === "pinmsg" && !dur) return say(`Durasi tidak dikenal. Pilih: 24h, 7d, atau 30d.\nContoh: ${p}pinmsg 7d`);
    try {
      await sock.sendMessage(jid, name === "pinmsg" ? { pin: key, type: 1, time: dur } : { pin: key, type: 2 });
      return say(name === "pinmsg" ? `Pesan disematkan (${(args[0] || "7d").toLowerCase()}).` : "Sematan pesan dilepas.");
    } catch (err) {
      return say(`Gagal ${name === "pinmsg" ? "menyematkan" : "melepas sematan"} pesan: ${err.message}\nPastikan bot admin grup dan versi Baileys mendukung pin pesan.`);
    }
  }

  // ---------- totag ----------
  if (name === "totag") {
    const c = ctxOf(m);
    const q = c.quotedMessage || {};
    const quotedText = q.conversation || q.extendedTextMessage?.text || q.imageMessage?.caption || q.videoMessage?.caption || "";
    const text = quotedText || args.join(" ").trim();
    if (!text) return say(`Reply pesan teks lalu ketik ${p}totag, atau tulis teks: ${p}totag <teks>.\nSemua anggota akan di-tag tanpa daftar nama.`);
    const { members } = await membersOf(sock, jid);
    return sock.sendMessage(jid, { text, mentions: members.map((x) => x.jid) }, { quoted: m });
  }

  // ---------- grouponlypremium ----------
  if (name === "grouponlypremium") {
    const v = (args[0] || "").toLowerCase();
    if (!["on", "off"].includes(v)) return say(`Hanya-premium di grup ini: ${g.onlyPremium ? "AKTIF" : "mati"}.\nPakai: ${p}grouponlypremium on  atau  ${p}grouponlypremium off`);
    g.onlyPremium = v === "on";
    gf.save(uid);
    return say(`Hanya anggota premium yang bisa memakai command grup di sini sekarang: *${g.onlyPremium ? "AKTIF" : "mati"}*.`);
  }

  // ---------- cekidgroup ----------
  if (name === "cekidgroup") {
    const meta = await sock.groupMetadata(jid);
    return say(`*INFO ID GRUP*\n\n• Nama   : ${meta.subject}\n• ID     : ${jid}\n• Anggota: ${meta.participants.length}`);
  }
}

module.exports = { ACTIONS, run };
