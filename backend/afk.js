// Fitur AFK per grup.
//  - `afk <alasan>`: tandai diri AFK. Bot membalas "<nama> Afk" beserta alasan.
//  - Pesan berikutnya dari orang itu di grup yang sama: AFK dicabut, bot memberi tahu lama AFK-nya.
//  - Orang yang di-mention atau di-reply saat sedang AFK: bot memberi tahu sejak kapan dan alasannya.
// Data: DATA_DIR/users/<uid>/afk.json  =>  { "<jid grup>": { "<nomor>": { since, reason, msgId, alt, name } } }
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");

const ACTIONS = new Set(["afk"]);
const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const fileOf = (uid) => path.join(DATA_DIR, "users", uid, "afk.json");

const cache = new Map(); // uid -> data
function load(uid) {
  if (!cache.has(uid)) {
    let d = {};
    try { d = JSON.parse(fs.readFileSync(fileOf(uid), "utf8")); } catch (_) {}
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

// Cari entri AFK di satu grup berdasarkan nomor (atau nomor alternatif LID/PN).
function find(uid, jid, phone) {
  const g = load(uid)[jid];
  if (!g || !phone) return null;
  if (g[phone]) return { key: phone, ...g[phone] };
  for (const [k, v] of Object.entries(g)) if (v.alt && v.alt === phone) return { key: k, ...v };
  return null;
}
const hasAny = (uid, jid) => !!load(uid)[jid] && Object.keys(load(uid)[jid]).length > 0;

// Format lama waktu, contoh: "1 Hour 5 Minutes", "1 Second".
function duration(ms) {
  let s = Math.max(1, Math.round(ms / 1000));
  const parts = [];
  for (const [n, unit] of [[86400, "Day"], [3600, "Hour"], [60, "Minute"], [1, "Second"]]) {
    const v = Math.floor(s / n);
    if (v > 0) { parts.push(`${v} ${unit}${v > 1 ? "s" : ""}`); s -= v * n; }
  }
  return parts.join(" ");
}

const SEWA_SKIP = /^[^\w\s]?\s*afk(\s|$)/i; // pesan yang memang command afk

async function run({ sock, jid, m, uid, args, sender, say }) {
  const reason = args.join(" ").trim().slice(0, 200);
  const name = m.pushName || sender;
  const data = load(uid);
  data[jid] ??= {};
  const alt = phoneOf(m.key.participantAlt || m.key.remoteJidAlt) || "";
  data[jid][sender] = { since: Date.now(), reason, msgId: m.key.id, alt: alt !== sender ? alt : "", name };
  save(uid);
  return say(`${name} Afk\n\nReason : ${reason || "-"}`);
}

const notified = new Map(); // `${jid}|${target}` -> waktu pemberitahuan terakhir (anti spam)

// Dipanggil untuk setiap pesan grup (sebelum command diproses).
// Mengembalikan true jika pesan ini adalah command afk (supaya tidak dianggap "kembali").
async function onGroupMessage({ sock, uid, jid, m, senderJid, sender, text }) {
  if (!hasAny(uid, jid)) return;
  const isAfkCmd = SEWA_SKIP.test(text || "");

  // 1) Pengirim sedang AFK dan kirim pesan lain: AFK dicabut.
  const alt = phoneOf(m.key.participantAlt);
  const mine = find(uid, jid, sender) || (alt ? find(uid, jid, alt) : null);
  if (mine && !isAfkCmd && mine.msgId !== m.key.id) {
    const data = load(uid);
    delete data[jid][mine.key];
    if (!Object.keys(data[jid]).length) delete data[jid];
    save(uid);
    await sock.sendMessage(jid, {
      text: `@${phoneOf(senderJid)} telah kembali dari afk selama\n\n${duration(Date.now() - mine.since)}\n\nReason : ${mine.reason || "-"}`,
      mentions: [senderJid],
    }, { quoted: m });
  }

  // 2) Ada yang mention atau reply orang yang sedang AFK.
  if (isAfkCmd || !hasAny(uid, jid)) return;
  const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || {};
  const targets = new Set([...(ctx.mentionedJid || []), ...(ctx.participant ? [ctx.participant] : [])]);
  const lines = [];
  const mentions = [];
  for (const t of targets) {
    const p = phoneOf(t);
    if (!p || p === sender) continue;
    const e = find(uid, jid, p);
    if (!e) continue;
    const nk = `${jid}|${e.key}`;
    if (Date.now() - (notified.get(nk) || 0) < 20000) continue;
    notified.set(nk, Date.now());
    if (notified.size > 500) notified.delete(notified.keys().next().value);
    mentions.push(t);
    lines.push(`@${p} sedang AFK sejak ${duration(Date.now() - e.since)} yang lalu\nReason : ${e.reason || "-"}`);
  }
  if (lines.length) await sock.sendMessage(jid, { text: lines.join("\n\n"), mentions }, { quoted: m });
}

module.exports = { ACTIONS, run, onGroupMessage, duration, hasAny };
