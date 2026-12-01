// Bank soal untuk game tambahan (soal buatan sendiri, bebas diubah).
// Tambah soal tanpa mengubah kode: buat berkas soal-game.json di folder ini, contoh:
//   { "tebakkata": [ { "q": "Hewan berbelalai", "a": ["gajah"] } ], "truth": ["Pertanyaan truth baru"] }
// Setiap soal: q = pertanyaan, a = daftar jawaban yang diterima (huruf besar/kecil dan tanda baca tidak dipermasalahkan).
const fs = require("fs");
const path = require("path");

const BANKS = {
  tebakkata: [
    { q: "Hewan berkaki empat yang suka mengeong dan memburu tikus", a: ["kucing"] },
    { q: "Alat tulis yang diisi tinta", a: ["pulpen", "bolpoin", "bolpen"] },
    { q: "Benda langit yang bersinar di malam hari dan bentuknya berubah-ubah", a: ["bulan"] },
    { q: "Kendaraan roda dua yang digerakkan dengan dikayuh", a: ["sepeda"] },
    { q: "Buah kuning melengkung yang disukai monyet", a: ["pisang"] },
    { q: "Makanan khas Padang dari daging sapi, dimasak lama dengan santan dan rempah", a: ["rendang"] },
    { q: "Alat musik petik berdawai enam", a: ["gitar"] },
    { q: "Minuman hangat dari daun yang diseduh", a: ["teh"] },
    { q: "Tempat orang belajar dan menimba ilmu", a: ["sekolah"] },
    { q: "Alat dua bilah untuk memotong kertas", a: ["gunting"] },
    { q: "Hewan raksasa berbelalai panjang", a: ["gajah"] },
    { q: "Alat penunjuk waktu yang dipakai di pergelangan tangan", a: ["jam tangan", "jam"] },
    { q: "Hewan bertanduk satu di moncongnya, hidup di Ujung Kulon", a: ["badak", "badak jawa"] },
    { q: "Benda untuk melindungi diri dari hujan, dibuka dengan tangan", a: ["payung"] },
  ],
  tebakbendera: [
    { q: "🇮🇩", a: ["indonesia"] }, { q: "🇯🇵", a: ["jepang"] }, { q: "🇧🇷", a: ["brasil", "brazil"] },
    { q: "🇫🇷", a: ["prancis", "perancis"] }, { q: "🇩🇪", a: ["jerman"] }, { q: "🇰🇷", a: ["korea selatan", "korea"] },
    { q: "🇲🇾", a: ["malaysia"] }, { q: "🇸🇬", a: ["singapura"] }, { q: "🇺🇸", a: ["amerika serikat", "amerika", "usa", "as"] },
    { q: "🇮🇳", a: ["india"] }, { q: "🇨🇳", a: ["tiongkok", "china", "cina"] }, { q: "🇦🇺", a: ["australia"] },
    { q: "🇪🇬", a: ["mesir"] }, { q: "🇹🇭", a: ["thailand"] }, { q: "🇮🇹", a: ["italia"] },
    { q: "🇪🇸", a: ["spanyol"] }, { q: "🇬🇧", a: ["inggris"] }, { q: "🇷🇺", a: ["rusia"] },
    { q: "🇦🇷", a: ["argentina"] }, { q: "🇳🇱", a: ["belanda"] }, { q: "🇹🇷", a: ["turki"] }, { q: "🇸🇦", a: ["arab saudi"] },
  ],
  tebakemoji: [
    { q: "🍚🍳", a: ["nasi goreng"] }, { q: "🍜🐔", a: ["mie ayam"] }, { q: "🍌🔥", a: ["pisang goreng"] },
    { q: "☕🥛", a: ["kopi susu"] }, { q: "🥜🧈", a: ["selai kacang"] }, { q: "🍉🧊", a: ["es semangka"] },
    { q: "🚿🧼", a: ["mandi"] }, { q: "📚🏫", a: ["sekolah"] }, { q: "💤🛏️", a: ["tidur"] },
    { q: "🎂🎉", a: ["ulang tahun"] }, { q: "🚗⛽", a: ["bensin", "pom bensin", "spbu"] }, { q: "🌧️☂️", a: ["payung", "hujan"] },
  ],
  tekateki: [
    { q: "Apa yang makin diambil makin besar?", a: ["lubang"] },
    { q: "Punya kaki tapi tidak bisa berjalan. Apakah itu?", a: ["meja", "kursi"] },
    { q: "Makin dicuci makin kotor. Apakah itu?", a: ["air"] },
    { q: "Aku punya tuts tapi tidak punya pintu. Apakah aku?", a: ["piano", "keyboard"] },
    { q: "Selalu ada di depan kita tapi tidak bisa dilihat. Apakah itu?", a: ["masa depan"] },
    { q: "Makin lama menyala makin pendek. Apakah itu?", a: ["lilin"] },
    { q: "Punya banyak gigi tapi tidak bisa menggigit. Apakah itu?", a: ["sisir"] },
    { q: "Punya jarum tapi tidak bisa menjahit. Apakah itu?", a: ["jam", "jam dinding"] },
    { q: "Basah saat dipakai mengeringkan. Apakah itu?", a: ["handuk"] },
    { q: "Punya mata tapi tidak bisa melihat. Apakah itu?", a: ["jarum", "kentang"] },
  ],
  asahotak: [
    { q: "Ayah Budi punya 3 anak: Senin, Selasa, dan ...?", a: ["budi"] },
    { q: "Ada 5 burung di pohon, 1 ditembak. Berapa yang tersisa di pohon?", a: ["0", "nol", "tidak ada"] },
    { q: "Berapa bulan dalam setahun yang punya 28 hari?", a: ["12", "semua", "dua belas"] },
    { q: "Kamu menyalip pelari di posisi kedua. Sekarang kamu di posisi berapa?", a: ["2", "dua", "kedua"] },
    { q: "Satu lusin ditambah setengah lusin, berapa buah?", a: ["18", "delapan belas"] },
    { q: "Jika 3 kucing menangkap 3 tikus dalam 3 menit, berapa menit 100 kucing menangkap 100 tikus?", a: ["3", "tiga"] },
    { q: "Ibu Rina punya 4 anak perempuan, dan tiap anak punya satu saudara laki-laki. Berapa jumlah anak Ibu Rina?", a: ["5", "lima"] },
    { q: "Pak Tani punya 17 domba. Semua mati kecuali 9. Berapa yang hidup?", a: ["9", "sembilan"] },
    { q: "10 dibagi setengah, lalu ditambah 10. Berapa hasilnya?", a: ["30", "tiga puluh"] },
    { q: "Apa yang bisa kamu pecahkan tanpa menyentuhnya?", a: ["janji", "rahasia"] },
  ],
  caklontong: [
    { q: "Kenapa ayam menyeberang jalan?", a: ["ingin sampai ke seberang", "ke seberang", "seberang"], note: "Karena ingin sampai ke seberang. 🐔" },
    { q: "Apa yang naik terus tapi tidak pernah turun?", a: ["umur", "usia"], note: "Umur. Makin lama makin bertambah." },
    { q: "Apa yang punya leher tapi tidak punya kepala?", a: ["botol"], note: "Botol." },
    { q: "Kenapa komputer tidak pernah kedinginan?", a: ["banyak windows", "windows", "ada windows"], note: "Karena punya banyak Windows. 🪟" },
    { q: "Apa yang selalu datang tapi tidak pernah sampai?", a: ["besok", "hari esok"], note: "Besok." },
    { q: "Kenapa kalender sering gugup?", a: ["harinya dihitung", "hari harinya dihitung", "tanggal"], note: "Karena hari-harinya selalu dihitung." },
  ],
  siapakahaku: [
    { q: "Aku punya belalai panjang dan telinga lebar. Siapakah aku?", a: ["gajah"] },
    { q: "Aku punya banyak halaman dan isinya bisa dibaca. Siapakah aku?", a: ["buku"] },
    { q: "Aku terbit di timur dan terbenam di barat, memberi cahaya di siang hari. Siapakah aku?", a: ["matahari"] },
    { q: "Aku hewan berbelang hitam putih yang hidup di savana Afrika. Siapakah aku?", a: ["zebra"] },
    { q: "Aku dipakai untuk menghapus tulisan pensil. Siapakah aku?", a: ["penghapus", "karet penghapus"] },
    { q: "Aku burung yang tidak bisa terbang dan hidup di daerah dingin. Siapakah aku?", a: ["penguin", "pinguin"] },
    { q: "Aku proklamator kemerdekaan Indonesia bersama Bung Hatta. Siapakah aku?", a: ["soekarno", "sukarno", "bung karno"] },
    { q: "Aku kota di Jawa Barat yang dijuluki Kota Kembang. Siapakah aku?", a: ["bandung"] },
    { q: "Aku sungai terpanjang di dunia yang mengalir di Mesir. Siapakah aku?", a: ["sungai nil", "nil"] },
  ],
  // susunkata: kata yang acak hurufnya.
  susunkata: ["komputer", "sekolah", "bendera", "pelangi", "gunung", "jendela", "kacamata", "layangan", "telepon", "payung", "burung", "petani", "kereta", "jembatan", "semangka", "perpustakaan", "kupu kupu", "matahari"]
    .map((w) => ({ w, a: [w] })),
  // susunkalimat: peribahasa, kata-katanya diacak.
  susunkalimat: [
    "Air beriak tanda tak dalam", "Berakit rakit ke hulu berenang renang ke tepian", "Sedikit demi sedikit lama lama menjadi bukit",
    "Rajin pangkal pandai hemat pangkal kaya", "Ada gula ada semut", "Tong kosong nyaring bunyinya", "Bagai kucing dengan anjing",
    "Di mana bumi dipijak di situ langit dijunjung", "Buah jatuh tidak jauh dari pohonnya", "Sambil menyelam minum air",
  ].map((s) => ({ s, a: [s] })),
  // susunlirik: baris lagu daerah tradisional (domain publik), kata-katanya diacak.
  susunlirik: [
    "Ampar ampar pisang pisangku balum masak", "Cublak cublak suweng suwenge ting gelenter",
    "Lir ilir lir ilir tandure wis sumilir", "Gundul gundul pacul cul gembelengan",
  ].map((s) => ({ s, a: [s] })),
  truth: [
    "Apa hal paling memalukan yang pernah terjadi padamu di sekolah?", "Siapa orang terakhir yang kamu stalking di media sosial?",
    "Apa kebohongan terbesar yang pernah kamu ceritakan ke orang tuamu?", "Makanan apa yang diam-diam kamu suka tapi malu mengakuinya?",
    "Apa kebiasaan anehmu yang tidak banyak orang tahu?", "Kapan terakhir kali kamu menangis dan kenapa?",
    "Apa lagu yang diam-diam kamu suka tapi tidak mau orang lain tahu?", "Kalau bisa bertukar hidup dengan satu orang di grup ini, siapa dan kenapa?",
    "Apa ketakutan terbesarmu?", "Apa janji yang pernah kamu ingkari dan masih kamu sesali?",
    "Siapa teman di grup ini yang menurutmu paling lucu?", "Apa hal pertama yang kamu lakukan saat bangun tidur?",
    "Pernahkah kamu pura-pura sakit supaya tidak masuk sekolah atau kerja?", "Apa cita-cita masa kecilmu yang sekarang terasa lucu?",
  ],
  dare: [
    "Kirim voice note menyanyikan lagu anak-anak.", "Ganti foto profilmu dengan foto hewan pilihan grup selama 1 jam.",
    "Tulis status 'Aku suka pisang goreng' lalu biarkan 30 menit.", "Kirim emoji 😎 sebanyak 20 kali di grup ini.",
    "Ceritakan lelucon terlucu yang kamu tahu.", "Kirim voice note berbicara dengan aksen daerah lain.",
    "Sebutkan 5 nama buah tanpa jeda dalam 5 detik.", "Kirim foto benda ketiga terdekat darimu.",
    "Tirukan suara hewan pilihan grup lewat voice note.", "Ketik seluruh kalimat berikutnya tanpa huruf 'a'.",
    "Puji tiga orang di grup ini dengan tulus.", "Kirim voice note membaca paragraf apa saja dengan nada dramatis.",
    "Kirim selfie dengan ekspresi paling lucu (boleh wajah ditutup emoji).", "Pilih satu member, lalu berterima kasih padanya atas sesuatu.",
  ],
};

// Gabungkan soal tambahan dari soal-game.json (kalau ada).
try {
  const extra = JSON.parse(fs.readFileSync(path.join(__dirname, "soal-game.json"), "utf8"));
  for (const [k, list] of Object.entries(extra)) {
    if (!Array.isArray(list) || !BANKS[k]) continue;
    for (const it of list) {
      if (typeof it === "string") BANKS[k].push(it);
      else if (it && it.q && Array.isArray(it.a)) {
        if (k === "susunkata") BANKS[k].push({ w: it.q, a: it.a });
        else if (k === "susunkalimat" || k === "susunlirik") BANKS[k].push({ s: it.q, a: it.a });
        else BANKS[k].push(it);
      }
    }
  }
} catch (_) { /* tidak ada soal-game.json, pakai bank bawaan */ }

module.exports = BANKS;
