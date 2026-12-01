// Fitur fun dan tools lokal: getpp (foto profil), cekkhodam (khodam acak),
// dan animequote (kalimat buatan sendiri, bukan kutipan dari anime yang ada).
// Tidak menyimpan data. cekkhodam deterministik: nama yang sama selalu dapat khodam yang sama.
const groupadmin = require("./groupadmin");

const ACTIONS = new Set(["getpp", "cekkhodam", "animequote"]);

const KHODAM = [
  "Kucing oren yang suka tidur di pangkuan",
  "Penyu tua yang sabar menunggu pagi",
  "Kopi hitam tanpa gula",
  "Burung hantu yang begadang sendirian",
  "Kipas angin di kamar kos",
  "Singa kecil yang suka ngambek",
  "Ikan koi yang tidak pernah keluar kolam",
  "Lampu tidur berbentuk bulan",
  "Rubah yang selalu dapat ide di jam dua pagi",
  "Gajah yang lupa tapi tetap setia",
  "Sepatu butut yang kuat jalan jauh",
  "Panda yang malas tapi lucu",
  "Gunung kecil yang tenang tapi tegas",
  "Radio tua yang masih setia memutar lagu",
  "Kura-kura yang santai menuju garis finish",
];

const ANIME_QUOTES = [
  "Yang penting bukan seberapa sering kamu jatuh, tapi seberapa cepat kamu bangkit lagi.",
  "Kalau kamu takut kalah, kamu sudah kalah sebelum mulai.",
  "Jangan menyerah pada mimpimu hanya karena jalannya terlihat panjang.",
  "Aku tidak butuh kekuatan untuk melindungi, aku butuh alasan untuk terus berdiri.",
  "Sahabat sejati itu yang tetap di sampingmu saat semua orang sudah pergi.",
  "Hari ini mungkin berat, tapi besok kamu akan lebih kuat dari kemarin.",
  "Orang yang tidak pernah gagal tidak akan pernah benar-benar belajar.",
  "Kadang kamu harus berhenti sebentar, tapi jangan pernah berhenti untuk selamanya.",
  "Keberanian bukan berarti tidak takut, tapi tetap melangkah walau takut.",
  "Pilihlah jalanmu sendiri, dan tanggung jawab atas setiap langkahnya.",
  "Kemenangan terbesar adalah mengalahkan keraguan dalam dirimu sendiri.",
  "Senyum kecil di saat sulit bisa menyelamatkan hari seseorang.",
];

// Hash sederhana untuk memilih khodam dari nama: nama yang sama selalu menghasilkan pilihan sama.
function hashOf(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}
const pickBy = (list, seed) => list[seed % list.length];
const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

async function run({ sock, jid, m, uid, name, args, sender, say }) {
  if (name === "animequote") return say(`_"${pickRandom(ANIME_QUOTES)}"_`);

  if (name === "cekkhodam") {
    const target = args.join(" ").trim() || "kamu";
    const khodam = pickBy(KHODAM, hashOf(target.toLowerCase()));
    return say(`👻 Khodam *${target}* adalah:\n*${khodam}*`);
  }

  if (name === "getpp") {
    const targets = groupadmin.targetsOf(m, args);
    const who = targets[0] || m.key.participant || m.key.remoteJid;
    const url = await sock.profilePictureUrl(who, "image").catch(() => null);
    if (!url) return say("Foto profil tidak tersedia. Mungkin diprivasi atau belum diatur.");
    const num = String(who).split("@")[0].split(":")[0];
    return sock.sendMessage(jid, { image: { url }, caption: `Foto profil @${num}`, mentions: [who] }, { quoted: m });
  }
}

module.exports = { ACTIONS, run };
