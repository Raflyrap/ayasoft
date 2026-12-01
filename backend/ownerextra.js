// Command owner tambahan: ban, unban, broadcast, restart, dan addpremiumgroup.
// Data per bot di DATA_DIR/users/<uid>/ownerextra.json:
//   { bans: { "<nomor>": { reason, at } },
//     premGroups: { "<jid grup>": <waktu berakhir ms, 0 = permanen> } }
// Ban di sini hanya berlaku untuk bot milik owner ini, bukan ban global admin (moderation.js).
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");
const U = require("./userdata");
const { targetsOf } = require("./groupadmin");

const ACTIONS = new Set(["ban", "unban", "broadcast", "restart", "addpremiumgroup", "listpremiumgroup"]);
const DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS = 3650;
const BROADCAST_DELAY = 2000;
const MAX_BROADCAST_GROUPS = 300;

const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const fileOf = (uid) => path.join(DATA_DIR, "users", uid, "ownerextra.json");

const cache = new Map();
function load(uid) {
  if (!cache.has(uid)) {
    let d = {};
    try { d = JSON.parse(fs.readFileSync(fileOf(uid), "utf8")); } catch (_) {}
    d.bans ??= {};
    d.premGroups ??= {};
    cache.set(uid, d);
  }
  return cache.get(uid);
}
function save(uid) {
  const f = fileOf(uid);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(load(uid)));
  fs.renameSync(tmp, f);
}

// ---------- pengecekan dari handler ----------
function isBanned(uid, phone) {
  return !!load(uid).bans[phone];
}
// Daftar nomor yang di-ban di bot ini (untuk command listban).
function listBans(uid) {
  return Object.entries(load(uid).bans).map(([phone, b]) => ({ phone, reason: b.reason || "", at: b.at || 0 }));
}
function isPremGroup(uid, jid) {
  const until = load(uid).premGroups[jid];
  return until !== undefined && (until === 0 || until > Date.now());
}
// Daftar grup premium aktif (untuk command listpremiumgroup).
function listPremGroups(uid) {
  const now = Date.now();
  return Object.entries(load(uid).premGroups)
    .filter(([, until]) => until === 0 || until > now)
    .map(([jid, until]) => ({ jid, until }));
}

// ---------- command ----------
async function run({ sock, uid, jid, m, name, args, settings, say, bot }) {
  const isGroup = jid.endsWith("@g.us");
  const d = load(uid);
  const ownerPhones = (settings.owners || []).map((o) => phoneOf(o.phone));

  switch (name) {
    case "ban":
    case "unban": {
      const targets = targetsOf(m, args).map(phoneOf).filter(Boolean);
      if (!targets.length) return say(`Tag, reply, atau tulis nomor sasaran.\nContoh: !${name} @user`);
      const phone = targets[0];
      if (name === "unban") {
        if (!d.bans[phone]) return say(`${phone} tidak sedang di-ban di bot ini.`);
        delete d.bans[phone];
        save(uid);
        return say(`${phone} di-unban.`);
      }
      if (ownerPhones.includes(phone)) return say("Owner bot tidak bisa di-ban.");
      const reason = args.filter((a) => !/^@?\+?\d{5,}$/.test(a)).join(" ").trim().slice(0, 200);
      d.bans[phone] = { reason, at: Date.now() };
      save(uid);
      return say(`${phone} di-ban dari bot ini. Pesannya tidak akan diproses lagi.${reason ? `\nAlasan: ${reason}` : ""}`);
    }

    case "broadcast": {
      const text = args.join(" ").trim();
      if (!text) return say("Tulis pesannya.\nContoh: !broadcast Bot akan maintenance malam ini");
      const groups = Object.keys(await sock.groupFetchAllParticipating()).slice(0, MAX_BROADCAST_GROUPS);
      if (!groups.length) return say("Bot belum berada di grup mana pun.");
      say(`Broadcast dimulai ke ${groups.length} grup. Pengiriman berjalan pelan-pelan supaya tidak terkena limit WhatsApp.`);
      // Dikirim di latar belakang supaya pesan lain tidak tertahan selama broadcast.
      (async () => {
        let ok = 0;
        for (const gid of groups) {
          try {
            await sock.sendMessage(gid, { text: `*[ Pengumuman ]*\n\n${text}` });
            ok++;
          } catch (err) {
            bot?.log?.(`Broadcast gagal ke ${gid}: ${err.message}`, "warn");
          }
          await new Promise((r) => setTimeout(r, BROADCAST_DELAY));
        }
        bot?.log?.(`Broadcast selesai: ${ok}/${groups.length} grup.`);
      })();
      return;
    }

    case "restart": {
      await say("Bot akan dimulai ulang dalam beberapa detik.");
      setTimeout(() => {
        try { bot.stop(); } catch (_) {}
        setTimeout(() => bot.start().catch((e) => bot.fail?.(e)), 2000);
      }, 1500);
      return;
    }

    // premiumgroup dan delpremiumgroup adalah bentuk lain dari addpremiumgroup (lihat alias di defaults.json).
    case "addpremiumgroup": {
      if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
      const sub = (args[0] || "").toLowerCase();
      if (sub === "off") {
        if (d.premGroups[jid] === undefined) return say("Grup ini tidak termasuk grup premium.");
        delete d.premGroups[jid];
        save(uid);
        return say("Status premium grup ini dicabut.");
      }
      const days = sub ? Math.floor(Number(sub)) : 30;
      if (!(days >= 1 && days <= MAX_DAYS)) return say(`Tulis jumlah hari (1-${MAX_DAYS}) atau off.\nContoh: !addpremiumgroup 30`);
      d.premGroups[jid] = Date.now() + days * DAY;
      save(uid);
      return say(`Grup ini sekarang premium selama ${days} hari. Command khusus grup premium bisa dipakai di sini.`);
    }

    case "listpremiumgroup": {
      const list = listPremGroups(uid);
      if (!list.length) return say("Belum ada grup premium.");
      let names = {};
      try { names = await sock.groupFetchAllParticipating(); } catch (_) { /* nama tidak wajib */ }
      const fmt = (u) => (u === 0 ? "permanen" : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(u)));
      return say(`*DAFTAR GRUP PREMIUM (${list.length})*\n\n${list.map((g, i) => `${i + 1}. ${names[g.jid]?.subject || g.jid} — sampai ${fmt(g.until)}`).join("\n")}`);
    }

    default:
      return;
  }
}

module.exports = { ACTIONS, run, isBanned, isPremGroup, listBans, listPremGroups };
