// Bantuan per command: dipanggil dengan menambahkan --help setelah command, contoh: .toimg --help
// Format balasan seragam untuk seluruh command. Alias dan deskripsi diambil dari pengaturan command
// (sehingga ikut berubah bila diubah di halaman Command), sedangkan penggunaan dan contoh ada di HELP.
//
// Penanda di dalam teks:  {c} = prefix + nama command (contoh ".toimg"),  {p} = prefix saja.
// Tambah command baru: cukup tambahkan satu baris di HELP. Bila belum ada, dipakai bantuan standar.
// Flags: isi `flags` di entri HELP bila command punya flag, formatnya ["--nama: keterangan"].

const OFF = (what) => [`{c} on|off`, [`{c} on`, `{c} off`], what];
const TARGET = (verb, ex) => [`{c} <@user | reply | nomor>`, ex || [`{c} @user`, `Reply pesan member lalu kirim {c}`], verb];
const AMOUNT = [`{c} <@user | reply | nomor> <jumlah>`, [`{c} @user 100`, `{c} 6281234567890 100`]];
const TEXT = (label, ex) => [`{c} <${label}>`, [`{c} ${ex}`]];
const URL = (ex) => [`{c} <url>`, [`{c} ${ex}`]];
const REPLY = (what, to) => [`Reply ${what} dengan {c}`, [`Reply ${what} lalu kirim {c}`]];
const PLAIN = [`{c}`, [`{c}`]];

const HELP = {
  // ----- General -----
  balance: PLAIN, bug: TEXT("deskripsi bug", "Tombol menu tidak merespons"), buy: TEXT("nama produk", "nama_produk"),
  buylimit: TEXT("jumlah limit", "10"), catalog: PLAIN, cekprem: PLAIN, cekserver: PLAIN, donasi: PLAIN,
  infobot: PLAIN, runtime: PLAIN, limit: PLAIN, menu: PLAIN, owner: PLAIN, ping: PLAIN, premium: PLAIN,
  profile: [`{c} [@user | reply | nomor]`, [`{c}`, `{c} @user`]],
  purchase: PLAIN, rentbot: PLAIN, report: TEXT("laporan", "Bot tidak membalas di grup kami"), sc: PLAIN,
  sewa: PLAIN, shop: PLAIN, stats: PLAIN, upgrade: PLAIN,
  ceksewa: [`{c} (di dalam grup)`, [`{c}`]],

  // ----- Group -----
  absen: [`Kirim {c} setelah admin menjalankan {p}mulaiabsen`, [`Admin mengirim {p}mulaiabsen`, `Anggota mengirim {c} untuk mencatat kehadiran`]],
  mulaiabsen: [`Kirim {c} di grup (khusus admin) untuk men-tag seluruh anggota dan membuka absen`, [`{c}`, `Kirim {c} lagi untuk men-tag seluruh anggota kembali`]],
  add: [`{c} <nomor>`, [`{c} 6281234567890`, `Reply pesan orangnya lalu kirim {c}`]],
  addalarm: [`{c} <jam> <pesan>`, [`{c} 05:30 Waktunya sahur`]],
  addbadword: TEXT("kata", "kata_terlarang"),
  addreminder: [`{c} <jam|durasi> <pesan>`, [`{c} 18:00 Rapat mingguan`, `{c} 10m Minum obat`, `{c} list`]],
  afk: [`{c} [alasan]`, [`{c}`, `{c} Makan siang`]],
  antibadword: OFF(), antibot: OFF(), antidelete: OFF(),
  antiswgroup: [`{c} enable|disable [mode] [type]`, [`{c} enable`, `{c} enable 2 1`, `{c} disable`]],
  antimentionsw: [`{c} enable|disable [mode] [type]`, [`{c} enable`, `{c} enable 2 1`, `{c} disable`]],
  antilink: OFF(), antilinkch: OFF(), antitoxic: OFF(), antiviewonce: OFF(),
  autosticker: [`{c} [on|off]`, [`{c} on`, `{c} off`, `{c} (tanpa pilihan: beralih aktif/nonaktif)`]],
  totalpesan: [`{c} [on|off]`, [`{c} on`, `{c} off`, `{c} (tanpa pilihan: beralih aktif/nonaktif)`]],
  listtotalpesan: [`{c} (di dalam grup)`, [`{c}`]],
  antikudeta: [`{c} enable|disable`, [`{c} enable`, `{c} disable`]],
  addwhitelist: [`{c} <number/@mention>\nReply pesan member dengan {c}`, [`{c} 628123456789`, `{c} @mention`, `Reply pesan member lalu kirim {c}`], undefined, `_Whitelist hanya membebaskan pelakunya. Member di whitelist tetap bisa diturunkan atau dikeluarkan oleh orang lain._`],
  promotedetect: [`{c} [on|off]`, [`{c} on`, `{c} off`, `{c} (tanpa pilihan: beralih aktif/nonaktif)`]],
  demotedetect: [`{c} [on|off]`, [`{c} on`, `{c} off`, `{c} (tanpa pilihan: beralih aktif/nonaktif)`]],
  close: PLAIN, closetime: [`{c} <durasi>`, [`{c} 30m`, `{c} 2h`]],
  delete: REPLY("pesan yang mau dihapus"),
  demote: TARGET(), promote: TARGET(),
  groupinfo: PLAIN,
  grup: [`{c} open|close`, [`{c} open`, `{c} close`, `{c} (tanpa isi untuk lihat status)`]],
  hidetag: [`{c} <teks>`, [`{c} Pengumuman penting`]],
  tagall: [`{c} [pesan]`, [`{c}`, `{c} Mohon hadir semua`]],
  kick: TARGET(), linkgroup: PLAIN,
  mute: PLAIN, unmute: PLAIN, open: PLAIN, opentime: [`{c} <durasi>`, [`{c} 30m`, `{c} 2h`]],
  poll: [`{c} <pertanyaan> | <opsi 1> | <opsi 2>`, [`{c} Makan apa? | Nasi | Mie`]],
  reminder: [`{c} <jam|durasi> <pesan>`, [`{c} 18:00 Rapat mingguan`, `{c} 10m Minum obat`, `{c} list`]],
  setdesc: TEXT("deskripsi baru", "Grup diskusi santai"), setname: TEXT("nama baru", "Grup Keren"),
  setwelcome: [`{c} <teks | reset>`, [`{c} Halo @{user}, selamat datang di {group}!`, `{c} reset`]],
  warn: [`{c} <@user | reply | nomor> [alasan]`, [`{c} @user spam`, `{c} list`, `{c} reset @user`]],
  welcome: OFF(),

  // ----- Owner -----
  accadmininvitechannel: PLAIN,
  addbalance: AMOUNT, addlevel: AMOUNT, addlimit: AMOUNT, addxp: AMOUNT,
  addpremium: [`{c} <@user | reply | nomor> <hari>`, [`{c} @user 30`]],
  addpremiumgroup: [`{c} <hari>`, [`{c} 30`]],
  anticall: OFF(), autoread: OFF(), autotyping: OFF(),
  autoai: OFF(),
  backup: PLAIN, ban: TARGET(), unban: TARGET(),
  broadcast: TEXT("pesan", "Pengumuman dari owner"),
  clearchat: PLAIN, delpremium: TARGET(),
  join: [`{c} <link grup>`, [`{c} https://chat.whatsapp.com/xxxx`]],
  leave: [`{c} (di dalam grup yang mau ditinggalkan)`, [`{c}`]],
  listgroup: PLAIN, listprem: PLAIN,
  refreshgrup: PLAIN,
  pairing: [`{c} <nomor>`, [`{c} 6281234567890`]],
  resetlimit: TARGET(), restart: PLAIN,
  setbot: [`{c} <name|prefix|packname|author> <nilai>`, [`{c} name Aya Bot`, `{c} prefix .!`]],
  setppbot: [`Kirim foto dengan caption {c}, atau reply foto dengan {c}`, [`Reply foto lalu kirim {c}`]],
  addsewa: [`{c} [link grup | ID grup] <durasi>`, [`{c} 30d (di dalam grup)`, `{c} https://chat.whatsapp.com/xxxx 30d`]],
  delsewa: [`{c} <id grup | link grup>`, [`{c} 120363423010237103@g.us`, `{c} https://chat.whatsapp.com/xxxx`]],

  // ----- AI -----
  ai: TEXT("pertanyaan", "Apa itu fotosintesis?"),
  aiedit: [`Reply gambar dengan {c} <instruksi>`, [`Reply gambar lalu kirim {c} ubah latar menjadi pantai`]],
  aiimage: TEXT("deskripsi gambar", "kucing astronot di bulan"),
  aivoice: TEXT("teks", "Selamat pagi semuanya"),
  ghibli: REPLY("foto"), gpt4: TEXT("pertanyaan", "Jelaskan cara kerja blockchain"),

  // ----- Game -----
  daily: PLAIN, family100: PLAIN, kuis: PLAIN, leaderboard: PLAIN, level: PLAIN, rank: PLAIN,
  suit: [`{c} <batu|gunting|kertas>`, [`{c} batu`]],
  tebakgambar: PLAIN, transfer: [`{c} <@user | reply | nomor> <jumlah>`, [`{c} @user 1000`]],

  // ----- Tools -----
  bass: REPLY("audio"), videosuara: REPLY("video"), smeme: TEXT("teks atas|bawah", "halo|dunia"), blur: REPLY("gambar"), calc: TEXT("ekspresi", "12*(3+4)"), hitung: TEXT("ekspresi", "12*(3+4)"),
  carbon: [`{c} <kode>`, [`{c} console.log("halo")`]],
  doc2pdf: REPLY("dokumen"), enhance: REPLY("gambar"),
  fakeff: TEXT("nama", "Aya"), fakeml: TEXT("nama", "Aya"),
  getpp: [`{c} [@user | reply | nomor]`, [`{c} @user`]],
  nsfwcheck: REPLY("gambar"), removebg: REPLY("gambar"),
  tourl: REPLY("gambar atau file"),
  translate: [`{c} <kode bahasa> <teks>`, [`{c} en Selamat pagi`]],
  tts: TEXT("teks", "Selamat pagi"),

  // ----- Downloader -----
  download: URL("https://contoh.com/berkas.zip"),
  fb: URL("https://www.facebook.com/watch?v=xxxx"), ig: URL("https://www.instagram.com/p/xxxx"),
  tiktok: URL("https://vt.tiktok.com/xxxx"), youtube: URL("https://youtu.be/xxxx"),
  pinterest: TEXT("kata kunci", "wallpaper alam"), play: TEXT("judul lagu", "judul lagu"),
  playvid: TEXT("judul video", "judul video"), spotify: TEXT("judul lagu atau link", "judul lagu"),

  // ----- Sticker -----
  brat: TEXT("teks", "halo dunia"), bratgif: TEXT("teks", "halo dunia"),
  emojimix: [`{c} <emoji>+<emoji>`, [`{c} 😀+😍`]],
  quote: REPLY("pesan"),
  sticker: [`Kirim gambar/video dengan caption {c}, atau reply gambar/video dengan {c}`, [`Kirim gambar dengan caption {c}`, `Reply gambar atau video (maks. 10 detik) lalu kirim {c}`]],
  stickertele: URL("https://t.me/addstickers/nama_paket"),
  toimg: [`Reply sticker dengan {c}`, [`Reply sticker lalu kirim {c}`, `Reply sticker animasi lalu kirim {c} (hasilnya video)`]],

  // ----- Fun -----
  animequote: PLAIN, cekkhodam: [`{c} [nama]`, [`{c}`, `{c} Budi`]],
  joinmenfess: PLAIN, meme: PLAIN, menfess: [`{c} <nomor> | <pesan>`, [`{c} 6281234567890 | Semangat ya!`]],
  simi: TEXT("pesan", "Halo Simi"),

  // ----- Info -----
  gempa: PLAIN, infogempa: PLAIN, githubstalk: TEXT("username", "torvalds"), google: TEXT("kata kunci", "resep nasi goreng"),
  igstalk: TEXT("username", "instagram"), stalkff: TEXT("ID Free Fire", "123456789"),
};

const HEAD = (s) => String(s || "");
const fill = (t, c, p) => HEAD(t).split("{c}").join(c).split("{p}").join(p);
const list = (items) => items.map((x) => `- ${x}`).join("\n");

// Bangun teks bantuan satu command. `implemented` false = command belum punya logika di bot ini.
function build(cmd, prefix, implemented = true) {
  const p = prefix || "";
  const c = `${p}${cmd.name}`;
  const [usage, examples, flags, note] = HELP[cmd.name] || PLAIN;
  const aliases = (cmd.aliases || []).map(String).filter((a) => a.toLowerCase() !== cmd.name.toLowerCase());
  const flagList = Array.isArray(flags) && flags.length ? flags : null;
  const parts = [
    `📋 *${cmd.name.toUpperCase()}*\n${cmd.desc || "-"}`,
    `📌 *Penggunaan:*\n${fill(usage, c, p)}`,
    `📝 *Contoh:*\n${list((examples || [`{c}`]).map((e) => fill(e, c, p)))}`,
    `🏷️ *Aliases:*\n${aliases.length ? list(aliases) : "Tidak ada"}`,
    `🚩 *Flags:*\n${flagList ? list(flagList) : "Tidak ada"}`,
  ];
  if (note) parts.push(`⚠️ *NOTE:*\n${note}`);
  if (!implemented) parts.push("⚠️ *Catatan:*\nCommand ini belum tersedia di bot ini.");
  return parts.join("\n\n");
}

// True bila pesan meminta bantuan: ada kata --help setelah command.
const wantsHelp = (args) => (args || []).some((a) => String(a).toLowerCase() === "--help");

module.exports = { build, wantsHelp, HELP };
