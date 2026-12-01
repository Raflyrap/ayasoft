// Command owner: membalas dengan kartu kontak WhatsApp untuk setiap owner bot.
// Owner diambil dari settings.owners, dibatasi sesuai paket (trial 1, paket aktif 5).
const ACTIONS = new Set(["owner"]);

const digitsOf = (v) => String(v || "").replace(/\D/g, "");

function vcardOf(name, phone) {
  const n = String(name || "Owner").replace(/[\r\n;,]/g, " ").trim() || "Owner";
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${n}`,
    `TEL;type=CELL;type=VOICE;waid=${phone}:+${phone}`,
    "END:VCARD",
  ].join("\n");
}

async function run({ sock, jid, m, uid, say, settings, maxOwners, U }) {
  const list = (settings.owners || [])
    .slice(0, maxOwners)
    .map((o) => ({ name: o.name, phone: digitsOf(o.phone) }))
    .filter((o) => o.phone.length >= 8);

  if (!list.length) return say("Belum ada owner yang diatur untuk bot ini.");

  const contacts = list.map((o) => ({
    displayName: o.name || `+${o.phone}`,
    vcard: vcardOf(o.name, o.phone),
  }));

  // Satu kartu tampil langsung; banyak kartu digabung menjadi satu pesan kontak.
  return sock.sendMessage(jid, {
    contacts: {
      displayName: list.length === 1 ? (list[0].name || "Owner") : "Owner Bot",
      contacts,
    },
  }, { quoted: m });
}

module.exports = { ACTIONS, run };
