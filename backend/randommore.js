// Command RANDOM tambahan: alay, faktaunik, jadian, puisi, randomanime, randomtag, siapakah.
//  alay                    : ubah teks jadi gaya alay (huruf campur dan angka)
//  faktaunik               : fakta unik acak
//  puisi                   : puisi pendek acak (buatan sendiri)
//  randomanime             : rekomendasi anime acak (judul, tahun, studio, genre)
//  jadian                  : pasangkan dua anggota grup secara acak, lengkap dengan persentase kecocokan
//  randomtag [jumlah 1-5]  : tag anggota grup secara acak
//  siapakah <pertanyaan>   : pilih anggota grup secara acak sebagai jawaban
// Bank di bawah bebas ditambah atau diubah.
const ACTIONS = new Set(["alay", "faktaunik", "jadian", "puisi", "randomanime", "randomtag", "siapakah"]);

const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pickOne = (arr) => arr[rand(0, arr.length - 1)];
const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const ctxOf = (m) => m.message?.extendedTextMessage?.contextInfo || m.message?.contextInfo || {};

const FAKTA = [
  "Madu hampir tidak pernah basi. Madu berusia ribuan tahun yang ditemukan di makam Mesir kuno diketahui masih layak dimakan.",
  "Gurita punya tiga jantung: dua memompa darah ke insang, satu ke seluruh tubuh.",
  "Secara botani, pisang termasuk buah beri (berry), sedangkan stroberi bukan.",
  "Satu hari di Venus (waktu satu kali berputar) lebih lama daripada satu tahunnya mengelilingi Matahari.",
  "Wombat menghasilkan kotoran berbentuk kubus.",
  "Menara Eiffel bisa menjadi sekitar 15 cm lebih tinggi saat musim panas karena besinya memuai.",
  "Sidik jari koala sangat mirip dengan sidik jari manusia.",
  "Jantung udang terletak di bagian kepalanya.",
  "Cahaya Matahari butuh sekitar 8 menit 20 detik untuk sampai ke Bumi.",
  "Indonesia adalah negara kepulauan dengan sekitar 17 ribu pulau.",
  "Lidah beberapa jenis bunglon bisa lebih panjang dari tubuhnya sendiri.",
  "Jerapah dan manusia sama-sama punya tujuh tulang leher.",
  "Hiu sudah ada di Bumi lebih lama daripada pohon.",
  "Biji kopi sebenarnya adalah biji dari buah yang disebut cherry kopi.",
  "Kupu-kupu merasakan rasa lewat kakinya.",
];

const PUISI = [
  "Hujan turun pelan di jendela,\nmenulis rindu tanpa suara.\nAku menunggu di ujung senja,\nberharap kau pulang membawa cerita.",
  "Pagi adalah janji yang sederhana:\nsecangkir hangat dan harapan baru.\nSemua luka boleh tertinggal semalam,\nhari ini kita mulai dari awal.",
  "Bulan menggantung sendirian,\nbintang-bintang jadi temannya.\nAku pun begitu, diam-diam,\nmenyimpan namamu di dalam doa.",
  "Jalan panjang tak pernah mengeluh\npada kaki yang lelah melangkah.\nIa hanya setia mengantar kita\nke tempat yang entah di mana.",
  "Kita adalah ombak dan pantai,\nsaling datang lalu pergi.\nTapi laut tahu, setiap pertemuan\nmeninggalkan jejak di pasir.",
  "Secangkir kopi dan satu kursi kosong,\nsenja mengerti apa yang tak terucap.\nDi antara uap dan sunyi,\nkenangan duduk menemaniku.",
  "Mimpi tidak perlu terburu-buru,\nia tumbuh bersama sabar.\nSiram dengan usaha setiap hari,\nsuatu pagi ia akan berbunga.",
  "Angin membawa kabar dari jauh,\ndaun-daun mencatatnya satu per satu.\nAku membaca di bawah pohon tua,\nbahwa rindu pun pandai menunggu.",
];

const ANIME = [
  { t: "Naruto", y: "2002", s: "Studio Pierrot", g: "Aksi, petualangan, shounen" },
  { t: "One Piece", y: "1999", s: "Toei Animation", g: "Petualangan, aksi, komedi" },
  { t: "Death Note", y: "2006", s: "Madhouse", g: "Thriller psikologis, misteri" },
  { t: "Fullmetal Alchemist: Brotherhood", y: "2009", s: "Bones", g: "Fantasi, aksi, petualangan" },
  { t: "Attack on Titan", y: "2013", s: "Wit Studio dan MAPPA", g: "Aksi, drama, fantasi gelap" },
  { t: "Cowboy Bebop", y: "1998", s: "Sunrise", g: "Fiksi ilmiah, aksi, noir" },
  { t: "Steins;Gate", y: "2011", s: "White Fox", g: "Fiksi ilmiah, thriller" },
  { t: "Haikyuu!!", y: "2014", s: "Production I.G", g: "Olahraga (voli), drama" },
  { t: "One Punch Man", y: "2015", s: "Madhouse", g: "Aksi, komedi, superhero" },
  { t: "Demon Slayer", y: "2019", s: "ufotable", g: "Aksi, fantasi, sejarah" },
  { t: "Jujutsu Kaisen", y: "2020", s: "MAPPA", g: "Aksi, supernatural, shounen" },
  { t: "Spy x Family", y: "2022", s: "Wit Studio dan CloverWorks", g: "Komedi, aksi, keluarga" },
  { t: "Spirited Away (film)", y: "2001", s: "Studio Ghibli", g: "Fantasi, petualangan" },
  { t: "Your Name (film)", y: "2016", s: "CoMix Wave Films", g: "Romantis, drama, fantasi" },
];

const LEET = { a: "4", i: "1", e: "3", o: "0", s: "5", t: "7", g: "9", b: "8" };
function alay(text) {
  return [...text].map((c) => {
    const lo = c.toLowerCase();
    if (LEET[lo] && Math.random() < 0.6) return LEET[lo];
    if (!/\p{L}/u.test(c)) return c;
    return Math.random() < 0.5 ? c.toUpperCase() : lo;
  }).join("");
}

async function membersOf(sock, jid) {
  const meta = await sock.groupMetadata(jid);
  const bot = phoneOf(sock.user?.id);
  return meta.participants.map((p) => p.id).filter((id) => phoneOf(id) !== bot);
}

async function run({ sock, jid, m, name, args, sender, say, prefix }) {
  const p = prefix || "!";
  const isGroup = jid.endsWith("@g.us");
  const senderJid = m.key.participant || m.key.remoteJid;

  if (name === "faktaunik") return say(`🔎 *FAKTA UNIK*\n\n${pickOne(FAKTA)}`);
  if (name === "puisi") return say(`📜 *PUISI*\n\n${pickOne(PUISI)}`);
  if (name === "randomanime") {
    const a = pickOne(ANIME);
    return say(`🎌 *REKOMENDASI ANIME*\n\n• Judul : ${a.t}\n• Tahun : ${a.y}\n• Studio: ${a.s}\n• Genre : ${a.g}`);
  }
  if (name === "alay") {
    const direct = args.join(" ").trim();
    const q = ctxOf(m).quotedMessage || {};
    const text = direct || q.conversation || q.extendedTextMessage?.text || "";
    if (!text) return say(`Tulis teks atau reply pesan.\nContoh: ${p}alay selamat pagi semua`);
    if (text.length > 1000) return say("Teks terlalu panjang (maksimal 1000 karakter).");
    return say(alay(text));
  }

  // sisanya khusus grup
  if (!isGroup) return say("Perintah ini hanya bisa dipakai di dalam grup.");
  const ids = await membersOf(sock, jid);
  if (ids.length < 1) return say("Tidak ada anggota yang bisa dipilih.");

  if (name === "siapakah") {
    const q = args.join(" ").trim();
    if (!q) return say(`Tulis pertanyaannya.\nContoh: ${p}siapakah yang paling rajin di grup ini`);
    const w = pickOne(ids);
    return sock.sendMessage(jid, { text: `🎯 *Siapakah ${q.replace(/\?+$/, "")}?*\n\nJawabannya: @${phoneOf(w)}`, mentions: [w] }, { quoted: m });
  }
  if (name === "randomtag") {
    const n = Math.min(5, Math.max(1, parseInt(args[0], 10) || 1));
    const chosen = [...ids].sort(() => Math.random() - 0.5).slice(0, n);
    return sock.sendMessage(jid, { text: `🎲 Terpilih:\n${chosen.map((c) => `@${phoneOf(c)}`).join("\n")}`, mentions: chosen }, { quoted: m });
  }
  if (name === "jadian") {
    if (ids.length < 2) return say("Anggota grup kurang dari dua orang.");
    const [a, b] = [...ids].sort(() => Math.random() - 0.5);
    const pct = rand(1, 100);
    const bar = "█".repeat(Math.round(pct / 10)) + "░".repeat(10 - Math.round(pct / 10));
    const verdict = pct >= 80 ? "Cocok banget! 💞" : pct >= 50 ? "Lumayan cocok 😊" : pct >= 25 ? "Hmm, perlu usaha lebih 😅" : "Mungkin lebih baik berteman 😂";
    return sock.sendMessage(jid, { text: `💘 *JADIAN*\n\n@${phoneOf(a)} ❤️ @${phoneOf(b)}\n\nKecocokan: ${pct}%\n${bar}\n${verdict}`, mentions: [a, b] }, { quoted: m });
  }
}

module.exports = { ACTIONS, run };
