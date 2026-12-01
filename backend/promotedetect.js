// Deteksi promote / demote admin grup.
//  - `promotedetect [on|off]`: kirim pesan di grup saat ada anggota dijadikan admin.
//  - `demotedetect [on|off]`: kirim pesan di grup saat ada admin diturunkan.
// Default nonaktif: promote/demote tetap terjadi tanpa pesan apa pun.
// Pengaturan per grup. Data: DATA_DIR/users/<uid>/promotedetect.json => { "<jid grup>": { promote, demote } }
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");

const ACTIONS = new Set(["promotedetect", "demotedetect", "promotedetector", "demotedetector"]);
const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const fileOf = (uid) => path.join(DATA_DIR, "users", uid, "promotedetect.json");

const cache = new Map();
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

const KEY = { promotedetect: "promote", demotedetect: "demote", promotedetector: "promote", demotedetector: "demote" };
const isOn = (uid, jid, key) => !!(load(uid)[jid] || {})[key];

async function run({ uid, name, args, jid, say, isGroup }) {
  if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
  const key = KEY[name];
  const on = isOn(uid, jid, key);
  const arg = args[0] === undefined ? undefined : String(args[0]).toLowerCase();
  let want;
  if (arg === undefined) want = !on;
  else if (["on", "aktif", "1", "true"].includes(arg)) want = true;
  else if (["off", "nonaktif", "0", "false"].includes(arg)) want = false;
  else return say(`Tulis on atau off.\nContoh: ${name} on`);
  const d = load(uid);
  d[jid] = { ...(d[jid] || {}), [key]: want };
  save(uid);
  const what = key === "promote" ? "promote (dijadikan admin)" : "demote (diturunkan dari admin)";
  return say(want
    ? `Pemberitahuan ${what} diaktifkan di grup ini.`
    : `Pemberitahuan ${what} dinonaktifkan di grup ini.`);
}

// Dipanggil dari event group-participants.update saat action promote atau demote.
async function onParticipants({ sock, uid, update, bot }) {
  const { id: jid, action, author } = update;
  const key = action === "promote" ? "promote" : action === "demote" ? "demote" : null;
  if (!key || !isOn(uid, jid, key)) return;
  const botPhone = phoneOf(sock.user?.id);
  const targets = (update.participants || [])
    .map((p) => (typeof p === "string" ? p : p.id))
    .filter((id) => id && phoneOf(id) !== botPhone);
  if (!targets.length) return;
  const by = author && phoneOf(author) !== botPhone ? author : null;
  for (const t of targets) {
    const mentions = by ? [t, by] : [t];
    const body = key === "promote"
      ? `@${phoneOf(t)} sekarang admin grup ini.`
      : `@${phoneOf(t)} sudah bukan admin grup ini.`;
    const byLine = by ? `\nDiubah oleh @${phoneOf(by)}.` : "";
    try {
      await sock.sendMessage(jid, { text: body + byLine, mentions });
    } catch (err) {
      bot?.log?.(`${key} detect gagal dikirim: ${err.message}`, "warn");
    }
  }
}

module.exports = { ACTIONS, run, onParticipants };
