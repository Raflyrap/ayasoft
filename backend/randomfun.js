// Command umum WhatsApp: info, apakah, kapankah, rate, katabijak, pantun, randomnumber.
// Logika sama dengan versi Telegram/Discord di core.js.
const ACTIONS = new Set(["info", "apakah", "kapankah", "rate", "katabijak", "pantun", "randomnumber"]);

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const KATA_BIJAK = [
  "Hari ini kerja keras, besok hasilnya.",
  "Sabar itu bukan diam, tapi tetap melangkah.",
  "Ilmu yang dibagi tidak akan berkurang.",
  "Yang tenang sering lebih kuat dari yang ribut.",
  "Jangan menunggu sempurna untuk mulai.",
];
const PANTUN = [
  "Buah mangga buah rambutan,\nDimakan enak di waktu pagi.\nKalau kamu suka sama saya,\nJangan lupa bilang pagi-pagi.",
  "Pergi ke pasar membeli ikan,\nIkannya segar dibawa pulang.\nBelajar rajin supaya pintar,\nBiar hidup tidak kebingungan.",
  "Naik sepeda ke kota Bandung,\nJalannya lurus berbatu-batu.\nJangan pernah cepat menyerah,\nTetap semangat, kamu pasti tahu.",
];
const JAWAB_APAKAH = ["Ya", "Tidak", "Mungkin", "Bisa jadi", "Tentu saja", "Jangan harap", "Coba tanya lagi nanti"];
const JAWAB_KAPAN = ["Hari ini", "Besok", "Minggu depan", "Bulan depan", "Tahun depan", "Entah kapan", "Sebentar lagi"];

// opts: { name, rest, args, settings, prefix, say }
async function run({ name, rest, args, settings, prefix, say }) {
  const need = (ex) => say(`Tulis pertanyaannya. Contoh: ${prefix}${ex}`);
  switch (name) {
    case "info": {
      const mode = settings.prefixMode === "none" ? "tanpa prefix" : `prefix ${settings.prefixChars || "!"}`;
      return say(`*${settings.botName || "Aya Bot"}*\nPlatform: WhatsApp\nPrefix: ${mode}\n\nKetik ${prefix}menu untuk daftar command.`);
    }
    case "apakah":
      if (!rest) return need("apakah besok hujan");
      return say(`❓ ${rest}\n👉 ${pick(JAWAB_APAKAH)}`);
    case "kapankah":
      if (!rest) return need("kapankah aku kaya");
      return say(`⏳ ${rest}\n👉 ${pick(JAWAB_KAPAN)}`);
    case "rate":
      if (!rest) return need("rate ganteng");
      return say(`⭐ Rate ${rest}: ${Math.floor(Math.random() * 101)}%`);
    case "katabijak":
      return say(`💬 ${pick(KATA_BIJAK)}`);
    case "pantun":
      return say(`📜 ${pick(PANTUN)}`);
    case "randomnumber": {
      let a = parseInt(args[0], 10), b = parseInt(args[1], 10);
      if (!Number.isFinite(a) || !Number.isFinite(b)) { a = 1; b = 100; }
      if (a > b) [a, b] = [b, a];
      if (b - a > 1e9) return say("Rentang terlalu besar.");
      return say(`🎲 Angka acak (${a}-${b}): ${Math.floor(Math.random() * (b - a + 1)) + a}`);
    }
  }
}

module.exports = { ACTIONS, run };
