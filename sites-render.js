// Renderer template AyaSoft Sites. Dipakai bersama oleh backend (menerbitkan situs)
// dan halaman sites.html (pratinjau langsung), supaya hasilnya selalu identik.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SitesRender = factory();
})(typeof self !== "undefined" ? self : this, function () {
  // Skema blok: dipakai untuk membuat form di sites.html sekaligus membersihkan data di server.
  const BLOCKS = {
    hero: { label: "Hero", fields: [["title", "Judul", { req: 1 }], ["subtitle", "Subjudul", { area: 1 }], ["buttonLabel", "Teks Tombol"], ["buttonUrl", "URL Tombol"]] },
    status: { label: "Status Bot", fields: [["title", "Judul", { req: 1 }], ["subtitle", "Keterangan"]] },
    stats: { label: "Statistik", fields: [["title", "Judul"]], items: { label: "Item", fields: [["value", "Nilai", { req: 1 }], ["label", "Label"]] } },
    features: { label: "Fitur", fields: [["title", "Judul"]], items: { label: "Item", fields: [["title", "Judul", { req: 1 }], ["text", "Deskripsi", { area: 1 }]] } },
    steps: { label: "Cara Pakai", fields: [["title", "Judul"]], items: { label: "Langkah", fields: [["title", "Judul", { req: 1 }], ["text", "Deskripsi", { area: 1 }]] } },
    pricing: { label: "Pricing", fields: [["title", "Judul"]], items: { label: "Paket", fields: [["name", "Nama paket", { req: 1 }], ["price", "Harga"], ["text", "Fitur (satu per baris)", { area: 1 }], ["buttonLabel", "Teks Tombol"], ["buttonUrl", "URL Tombol"]] } },
    testimonials: { label: "Testimoni", fields: [["title", "Judul"]], items: { label: "Item", fields: [["name", "Nama", { req: 1 }], ["role", "Peran"], ["text", "Isi", { area: 1, req: 1 }]] } },
    faq: { label: "FAQ", fields: [["title", "Judul"]], items: { label: "Item", fields: [["q", "Pertanyaan", { req: 1 }], ["a", "Jawaban", { area: 1, req: 1 }]] } },
    cta: { label: "CTA", fields: [["title", "Judul", { req: 1 }], ["text", "Teks", { area: 1 }], ["buttonLabel", "Teks Tombol"], ["buttonUrl", "URL Tombol"]] },
    text: { label: "Teks Bebas", fields: [["title", "Judul"], ["text", "Isi", { area: 1, req: 1 }]] },
  };
  const MAX_BLOCKS = 30, MAX_ITEMS = 12;
  const LEN = { title: 120, subtitle: 500, text: 4000, name: 80, price: 60, value: 40, label: 80, role: 80, q: 200, a: 1500, buttonLabel: 40, buttonUrl: 300 };

  const str = (v, max) => String(v == null ? "" : v).replace(/\r/g, "").slice(0, max);
  const color = (c) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? String(c).toLowerCase() : "#6366f1");
  const link = (u) => { u = String(u || "").trim().slice(0, 300); return /^(https?:\/\/|\/|#|mailto:|tel:)/i.test(u) ? u : ""; };
  // Palet mode tampilan. Tambah mode baru di sini (dan opsinya di sites.html).
  const PALETTES = {
    dark:     { label: "Gelap Modern",  bg: "#090b14", card: "#121626", bd: "rgba(255,255,255,.09)", tx: "#f1f4ff", mu: "#949bb8", dark: 1 },
    light:    { label: "Terang Bersih", bg: "#f6f8fc", card: "#ffffff", bd: "rgba(15,23,42,.09)",    tx: "#0f172a", mu: "#5b647e", dark: 0 },
    midnight: { label: "Biru Malam",    bg: "#061326", card: "#0c203d", bd: "rgba(148,197,255,.14)", tx: "#eaf3ff", mu: "#8ca8cc", dark: 1 },
    black:    { label: "Hitam OLED",    bg: "#030305", card: "#0c0d12", bd: "rgba(255,255,255,.11)", tx: "#ffffff", mu: "#8e92a4", dark: 1 },
    sand:     { label: "Krem Hangat",   bg: "#f8f3ea", card: "#fffdf9", bd: "rgba(90,60,20,.12)",    tx: "#261d13", mu: "#786854", dark: 0 },
    ungu:     { label: "Ungu Kosmik",   bg: "#100821", card: "#190f33", bd: "rgba(200,170,255,.14)", tx: "#f5eeff", mu: "#a894cc", dark: 1 },
    hutan:    { label: "Hijau Emerald", bg: "#071712", card: "#0e261e", bd: "rgba(150,255,205,.12)", tx: "#eafff5", mu: "#8ab8a1", dark: 1 },
    marun:    { label: "Merah Crimson", bg: "#18090d", card: "#271017", bd: "rgba(255,175,190,.13)", tx: "#fff0f3", mu: "#c797a2", dark: 1 },
    slate:    { label: "Slate Pro",     bg: "#0b1120", card: "#162033", bd: "rgba(148,163,184,.15)", tx: "#f1f5f9", mu: "#94a3b8", dark: 1 },
    pastel:   { label: "Pastel Lembut", bg: "#fdf6ff", card: "#ffffff", bd: "rgba(120,60,160,.11)",  tx: "#351e4a", mu: "#7b688f", dark: 0 },
    laut:     { label: "Biru Samudra",  bg: "#edf7ff", card: "#ffffff", bd: "rgba(0,90,140,.11)",    tx: "#0a2738", mu: "#4d7086", dark: 0 },
    senja:    { label: "Oranye Senja",  bg: "#fff5ed", card: "#ffffff", bd: "rgba(160,70,20,.12)",   tx: "#361c0e", mu: "#87604e", dark: 0 },
  };
  const img = (u) => { u = String(u || "").trim().slice(0, 300); return /^(https:\/\/|http:\/\/|\/assets\/[a-z0-9._-]+$)/i.test(u) ? u : ""; };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const emptyTemplate = () => ({ botName: "", mode: "dark", accent: "#6366f1", logo: "", seo: { title: "", description: "", ogImage: "", favicon: "" }, blocks: [] });

  function cleanFields(src, fields) {
    const o = {};
    for (const [k, , opt] of fields) o[k] = str(src && src[k], k === "buttonUrl" ? 300 : (opt && opt.area ? (LEN[k] || 1000) : (LEN[k] || 120)));
    if ("buttonUrl" in o) o.buttonUrl = link(o.buttonUrl);
    return o;
  }

  function sanitize(t) {
    t = t && typeof t === "object" ? t : {};
    const seo = t.seo && typeof t.seo === "object" ? t.seo : {};
    const out = {
      botName: str(t.botName, 60).trim(), mode: PALETTES[t.mode] ? t.mode : "dark", accent: color(t.accent), logo: img(t.logo),
      seo: { title: str(seo.title, 70), description: str(seo.description, 300), ogImage: img(seo.ogImage), favicon: img(seo.favicon) },
      blocks: [],
    };
    for (const b of (Array.isArray(t.blocks) ? t.blocks : []).slice(0, MAX_BLOCKS)) {
      const def = b && BLOCKS[b.type]; if (!def) continue;
      const nb = Object.assign({ type: b.type }, cleanFields(b, def.fields));
      if (def.items) nb.items = (Array.isArray(b.items) ? b.items : []).slice(0, MAX_ITEMS).map((it) => cleanFields(it, def.items.fields));
      out.blocks.push(nb);
    }
    return out;
  }

  // Mengembalikan pesan galat pertama, atau "" jika valid.
  function validate(t) {
    if (!t.botName) return "Nama bot wajib diisi.";
    for (let i = 0; i < t.blocks.length; i++) {
      const b = t.blocks[i], def = BLOCKS[b.type];
      for (const [k, l, o] of def.fields) if (o && o.req && !String(b[k] || "").trim()) return `Blok ${i + 1} (${def.label}): ${l} wajib diisi.`;
      if (def.items) for (let j = 0; j < (b.items || []).length; j++) for (const [k, l, o] of def.items.fields) if (o && o.req && !String(b.items[j][k] || "").trim()) return `Blok ${i + 1} (${def.label}), ${def.items.label.toLowerCase()} ${j + 1}: ${l} wajib diisi.`;
    }
    return "";
  }

  // Preset contoh siap pakai dengan copywriting & struktur blok yang kaya.
  const PRESETS = {
    komunitas: {
      label: "Bot Komunitas & Grup",
      desc: "Landing page lengkap untuk bot penjaga grup, game RPG/ekonomi, sticker, & downloader.",
      mode: "dark",
      accent: "#6366f1",
      defaultName: "AyaBot Assistant",
      blocks: (n) => [
        { type: "hero", title: `${n} — Asisten Cerdas untuk Komunitas WhatsApp, Telegram & Discord`, subtitle: "Jaga grup tetap bersih dari spam & link terlarang, hidupkan suasana dengan mini-game RPG, buat stiker instan, dan unduh media favorit dalam hitungan detik.", buttonLabel: "Mulai Gunakan Sekarang", buttonUrl: "#harga" },
        { type: "status", title: `${n} Server Utama`, subtitle: "Online 24/7 · Multi-Platform Cloud Engine · Latensi < 0.4 dtk" },
        { type: "stats", title: "", items: [
          { value: "99.9%", label: "Uptime Server" },
          { value: "150+", label: "Command Aktif" },
          { value: "< 0.5s", label: "Kecepatan Respon" },
          { value: "24/7", label: "Nonstop Otomatis" },
        ] },
        { type: "features", title: "Semua yang Dibutuhkan Komunitasmu", items: [
          { title: "Moderasi & Keamanan Grup", text: "Dilengkapi Antilink, Antispam, Antikudeta, Antitoxic, serta sambutan member baru (Welcome/Goodbye) otomatis." },
          { title: "Ekonomi, Leveling & Game", text: "Sistem saldo virtual, daily claim, transfer antar member, tebak gambar, kuis, dan papan peringkat global." },
          { title: "Sticker & Media Creator", text: "Ubah foto/video jadi stiker WhatsApp, Brat generator, meme text, hingga konversi stiker ke gambar secara instan." },
          { title: "AI Chat & Voice Assistant", text: "Tanya jawab pintar, ringkas teks panjang, hingga balasan voice note otomatis berbasis AI." },
          { title: "Multi-Platform Terintegrasi", text: "Satu ekosistem yang siap melayani komunitas kamu di WhatsApp, Telegram, maupun server Discord." },
          { title: "Custom Command & Menu", text: "Atur tampilan menu, prefix, batas limit harian, dan aktifkan hanya fitur yang kamu perlukan." },
        ] },
        { type: "steps", title: "Cara Menggunakan dalam 3 Langkah", items: [
          { title: "Undang Bot ke Grup", text: "Pilih paket atau mulai dari akses gratis, lalu masukkan nomor/link bot ke grup komunitasmu." },
          { title: "Ketik !menu untuk Memulai", text: "Bot akan langsung menampilkan daftar kategori command interaktif yang siap dijalankan." },
          { title: "Atur Sesuai Kebutuhan", text: "Nyalakan fitur penjaga grup, atur pesan sambutan, dan biarkan bot bekerja otomatis 24 jam." },
        ] },
        { type: "pricing", title: "Pilihan Paket Fleksibel", items: [
          { name: "Starter Free", price: "Rp 0", text: "Akses command dasar & hiburan\nLimit harian 25.000 pesan\nPembuat stiker & mini-game\nSupport komunitas", buttonLabel: "Coba Gratis", buttonUrl: "#" },
          { name: "Nitro 30 Hari", price: "Rp 30.000", text: "Membuka seluruh 150+ command premium\nLimit harian ekstra besar 100.000\nHingga 5 nomor Owner Bot\nFitur Antikudeta & AI Voice aktif\nPrioritas server & garansi penuh", buttonLabel: "Pilih Paket Nitro", buttonUrl: "#" },
          { name: "Sewa Grup VIP", price: "Rp 15.000", text: "Bot masuk ke 1 grup pilihanmu\nAktif penuh selama 30 hari\nBebas atur welcome & antilink\nBantuan setup langsung dari admin", buttonLabel: "Sewa untuk Grup", buttonUrl: "#" },
        ] },
        { type: "testimonials", title: "Dipercaya Ratusan Admin Komunitas", items: [
          { name: "Rizky Pratama", role: "Founder Komunitas Gaming (800+ Member)", text: "Sejak pasang bot ini di grup, link phising dan spam langsung bersih otomatis. Member juga makin ramai karena rebutan leaderboard game tiap malam!" },
          { name: "Nadya Putri", role: "Owner Olshop & Reseller", text: "Responnya super cepat dan jarang banget down. Fitur broadcast dan pencatatannya sangat membantu urus ratusan pelanggan setiap hari." },
          { name: "Dimas Arya", role: "Admin Server Discord & WA", text: "Paling suka karena bisa jalan di WhatsApp sekaligus Discord. Pengaturan menunya rapi dan gampang dikustomisasi." },
        ] },
        { type: "faq", title: "Pertanyaan yang Sering Diajukan", items: [
          { q: "Apakah bot tetap aktif meskipun HP saya mati?", a: "Ya! Bot berjalan di atas cloud server 24 jam nonstop, sehingga tetap merespons pesan walaupun HP kamu sedang mati atau tanpa kuota." },
          { q: "Bagaimana cara memperpanjang masa aktif paket?", a: "Cukup pilih paket di bagian Harga lalu bayar menggunakan QRIS otomatis. Masa aktif akan langsung bertambah dalam hitungan detik." },
          { q: "Apakah aman untuk grup komunitas besar?", a: "Sangat aman. Tersedia fitur anti-spam, cooldown per command, serta proteksi antikudeta untuk menjaga keamanan admin grup." },
        ] },
        { type: "cta", title: "Siap Membuat Komunitasmu Lebih Hidup?", text: "Bergabung sekarang dan rasakan kemudahan mengelola grup secara otomatis tanpa ribet.", buttonLabel: "Hubungi Admin / Mulai", buttonUrl: "#" },
      ],
    },
    store: {
      label: "Sewa Bot & Toko Digital",
      desc: "Cocok untuk jasa sewa bot grup, katalog produk digital, dan layanan top-up otomatis.",
      mode: "ungu",
      accent: "#a855f7",
      defaultName: "Nara Bot Store",
      blocks: (n) => [
        { type: "hero", title: `Sewa Bot & Layanan Digital Cepat bersama ${n}`, subtitle: "Solusi praktis untuk manajemen grup WhatsApp, layanan produk digital, dan transaksi otomatis 24 jam dengan harga paling terjangkau.", buttonLabel: "Lihat Katalog Harga", buttonUrl: "#harga" },
        { type: "status", title: `Layanan ${n}`, subtitle: "Buka 24 Jam · Proses Otomatis & Bergaransi" },
        { type: "stats", title: "", items: [
          { value: "1.200+", label: "Grup Terlayani" },
          { value: "1 Menit", label: "Proses Aktivasi" },
          { value: "100%", label: "Garansi Uptime" },
        ] },
        { type: "features", title: "Kenapa Memilih Layanan Kami?", items: [
          { title: "Aktivasi Instan via QRIS", text: "Tidak perlu menunggu admin online. Begitu pembayaran terkonfirmasi, layanan langsung aktif otomatis." },
          { title: "Server Stabil & Anti-Delay", text: "Menggunakan infrastruktur cloud berkinerja tinggi agar bot selalu merespons di bawah 1 detik." },
          { title: "Full Garansi & Support", text: "Tim support siap membantu kendala setup grup dan penggantian masa aktif bila terjadi gangguan." },
        ] },
        { type: "pricing", title: "Daftar Paket Sewa Bot", items: [
          { name: "Sewa 15 Hari", price: "Rp 10.000", text: "Aktif di 1 Grup WhatsApp\nSemua fitur penjaga grup & game\nBebas custom pesan welcome\nGaransi penuh 15 hari", buttonLabel: "Order 15 Hari", buttonUrl: "#" },
          { name: "Sewa 30 Hari (Best Seller)", price: "Rp 18.000", text: "Aktif di 1 Grup WhatsApp (Hemat!)\nSemua fitur premium & AI terbuka\nPrioritas antrian respon cepat\nGaransi penuh 30 hari", buttonLabel: "Order 30 Hari", buttonUrl: "#" },
          { name: "Paket Partner / VIP", price: "Rp 45.000", text: "Aktif untuk 3 Grup sekaligus\nAkses command khusus VIP\nBantuan konfigurasi penuh\nSupport prioritas via WhatsApp", buttonLabel: "Ambil Paket VIP", buttonUrl: "#" },
        ] },
        { type: "faq", title: "Info Pemesanan", items: [
          { q: "Bagaimana cara memasukkan bot ke grup setelah bayar?", a: "Setelah pembayaran berhasil, cukup kirimkan link undangan grup kamu ke nomor bot atau admin, maka bot akan otomatis bergabung." },
          { q: "Apakah bisa pindah grup di tengah masa sewa?", a: "Bisa! Kamu dapat meminta pindah grup maksimal 2 kali selama masa aktif sewa masih berjalan." },
        ] },
        { type: "cta", title: "Punya Pertanyaan Sebelum Order?", text: "Konsultasikan kebutuhan grup atau komunitasmu langsung dengan admin kami.", buttonLabel: "Chat WhatsApp Admin", buttonUrl: "#" },
      ],
    },
    ai: {
      label: "AI Assistant & Otomasi",
      desc: "Tampilan futuristik untuk bot AI customer service, produktivitas, dan utilitas pintar.",
      mode: "midnight",
      accent: "#22d3ee",
      defaultName: "AyaAI SmartBot",
      blocks: (n) => [
        { type: "hero", title: `${n} — Asisten AI Pintar di Dalam Chat Kamu`, subtitle: "Jawab pertanyaan pelanggan, buat rangkuman instan, olah gambar, dan jalankan otomasi harian langsung dari WhatsApp & Telegram tanpa instal aplikasi tambahan.", buttonLabel: "Coba Kecerdasan AI", buttonUrl: "#fitur" },
        { type: "status", title: "AI Engine & Voice Node", subtitle: "Semua sistem berjalan optimal · Model generasi terbaru aktif" },
        { type: "stats", title: "", items: [
          { value: "24/7", label: "Siaga Menjawab" },
          { value: "Multi-Modal", label: "Teks, Suara & Gambar" },
          { value: "0.3 dtk", label: "Respon Rata-rata" },
        ] },
        { type: "features", title: "Kemampuan Pintar", items: [
          { title: "Natural AI Conversation", text: "Memahami konteks percakapan bahasa Indonesia & Inggris dengan jawaban natural dan akurat." },
          { title: "Voice Note Intelligence", text: "Kirim pesan suara (VN) dan biarkan bot memahami serta membalasnya secara otomatis." },
          { title: "Automasi & Custom Script", text: "Integrasikan dengan API eksternal, webhook, dan perintah kustom untuk alur kerja bisnismu." },
        ] },
        { type: "steps", title: "Mulai dalam Hitungan Detik", items: [
          { title: "Buka Chat Bot", text: "Simpan nomor atau klik tombol mulai untuk membuka ruang obrolan." },
          { title: "Kirim Pertanyaan atau Perintah", text: "Tanyakan apa saja atau ketik !menu untuk melihat seluruh tools yang tersedia." },
          { title: "Dapatkan Hasil Instan", text: "AI memproses permintaanmu secara real-time langsung di ruang chat." },
        ] },
        { type: "cta", title: "Tingkatkan Produktivitas dengan AI", text: "Mulai gunakan asisten pintar sekarang juga, gratis untuk dicoba.", buttonLabel: "Mulai Chat Sekarang", buttonUrl: "#" },
      ],
    },
    game: {
      label: "Game RPG & Ekonomi Bot",
      desc: "Tema hijau emerald untuk bot mini-game, ekonomi virtual, leaderboard, dan hiburan grup.",
      mode: "hutan",
      accent: "#10b981",
      defaultName: "AyaRPG Arena",
      blocks: (n) => [
        { type: "hero", title: `Mainkan Puluhan Mini-Game Seru Bareng ${n}`, subtitle: "Kumpulkan koin, naikkan level XP, adu skor di papan peringkat global, dan menangkan hadiah harian bersama teman-teman satu grup!", buttonLabel: "Main Sekarang", buttonUrl: "#fitur" },
        { type: "status", title: `Arena Server ${n}`, subtitle: "Season Aktif · Leaderboard & Daily Quest Reset Tiap Hari" },
        { type: "stats", title: "", items: [
          { value: "40+", label: "Mini-Game Seru" },
          { value: "10.000+", label: "Pemain Aktif" },
          { value: "Real-Time", label: "Global Leaderboard" },
        ] },
        { type: "features", title: "Fitur Hiburan & Ekonomi", items: [
          { title: "Kuis & Tebak Cepat", text: "Tebak gambar, tebak kata, asah otak, family 100, dan susun kata dengan hadiah balance & XP." },
          { title: "Sistem Ekonomi & Transfer", text: "Klaim bonus harian (!daily), kirim saldo ke teman (!transfer), dan tukarkan balance dengan limit." },
          { title: "Leveling & Rank Tier", text: "Semakin aktif bermain di grup, semakin tinggi level dan gelar rank profil kamu di leaderboard." },
        ] },
        { type: "pricing", title: "Upgrade Pengalaman Bermain", items: [
          { name: "Player Free", price: "Rp 0", text: "Akses semua game dasar\nDaily claim setiap hari\nIkut papan peringkat grup", buttonLabel: "Main Gratis", buttonUrl: "#" },
          { name: "VIP Pass 30 Hari", price: "Rp 20.000", text: "Bonus 2x lipat XP & Balance\nLimit harian tanpa batas\nAkses command khusus VIP & Redeem\nBadge eksklusif di profil bot", buttonLabel: "Beli VIP Pass", buttonUrl: "#" },
        ] },
        { type: "faq", title: "Seputar Arena Game", items: [
          { q: "Apakah data level dan saldo saya aman?", a: "Semua progres level, XP, dan balance tersimpan otomatis di database server dan tidak akan hilang." },
          { q: "Bagaimana cara klaim kode redeem?", a: "Ketik perintah !redeem <KODE> di ruang chat bot untuk langsung menerima hadiah saldo, XP, atau VIP." },
        ] },
        { type: "cta", title: "Siap Jadi Juara #1 di Leaderboard?", text: "Ajak teman satu grupmu dan mulai petualangan seru hari ini!", buttonLabel: "Mulai Main", buttonUrl: "#" },
      ],
    },
  };

  function sampleBlocks(name, presetKey) {
    const key = PRESETS[presetKey] ? presetKey : "komunitas";
    const p = PRESETS[key];
    const n = String(name || "").trim() || p.defaultName;
    return sanitize({ blocks: p.blocks(n) }).blocks;
  }

  // Ikon SVG dekoratif untuk kartu fitur supaya tampilan selalu hidup.
  const FEAT_ICONS = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  ];

  function initials(name) {
    const p = String(name || "B").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "B";
    return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase();
  }

  function render(t, opt) {
    t = sanitize(t); opt = opt || {};
    const P = PALETTES[t.mode] || PALETTES.dark, c = t.accent, base = opt.assetBase;
    const asset = (u) => (base && /^\/assets\//.test(u) ? base + u.slice(8) : u);
    const arrowSvg = '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>';
    const btn = (l, u, cls) => (l && link(u) ? `<a class="btn ${cls || ""}" href="${esc(link(u))}"><span>${esc(l)}</span>${arrowSvg}</a>` : "");
    const h2 = (s, tag) => (s ? `<div class="sec-head">${tag ? `<span class="sec-tag">${esc(tag)}</span>` : ""}<h2>${esc(s)}</h2></div>` : "");
    const paras = (s) => String(s || "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

    // Navigasi otomatis berdasarkan blok yang tersedia
    const navItems = [];
    if (t.blocks.some((b) => b.type === "features")) navItems.push(["#fitur", "Fitur"]);
    if (t.blocks.some((b) => b.type === "steps")) navItems.push(["#langkah", "Cara Pakai"]);
    if (t.blocks.some((b) => b.type === "pricing")) navItems.push(["#harga", "Harga"]);
    if (t.blocks.some((b) => b.type === "testimonials")) navItems.push(["#testimoni", "Ulasan"]);
    if (t.blocks.some((b) => b.type === "faq")) navItems.push(["#faq", "FAQ"]);

    const sections = t.blocks.map((b) => {
      const it = b.items || [];
      switch (b.type) {
        case "hero":
          return `<section class="hero">
            <div class="eyebrow"><span class="dot"></span><span>${esc(t.botName || "Official Bot")} · Otomasi 24/7</span></div>
            <h1>${esc(b.title)}</h1>
            ${b.subtitle ? `<p class="lead">${esc(b.subtitle)}</p>` : ""}
            ${b.buttonLabel && link(b.buttonUrl) ? `<div class="hero-act">${btn(b.buttonLabel, b.buttonUrl, "lg")}</div>` : ""}
          </section>`;
        case "status":
          return `<section class="status-sec"><div class="status"><div class="st-left"><span class="pulse"></span><div><b>${esc(b.title)}</b>${b.subtitle ? `<small>${esc(b.subtitle)}</small>` : ""}</div></div><span class="st-pill">OPERATIONAL</span></div></section>`;
        case "stats":
          return `<section>${h2(b.title, "Performa")}<div class="grid stats">${it.map((i) => `<div class="card stat-card"><b class="big">${esc(i.value)}</b><span>${esc(i.label)}</span></div>`).join("")}</div></section>`;
        case "features":
          return `<section id="fitur">${h2(b.title, "Keunggulan")}<div class="grid feat-grid">${it.map((i, idx) => `<div class="card feat-card"><div class="f-ic">${FEAT_ICONS[idx % FEAT_ICONS.length]}</div><h3>${esc(i.title)}</h3><p>${esc(i.text)}</p></div>`).join("")}</div></section>`;
        case "steps":
          return `<section id="langkah">${h2(b.title, "Panduan")}<div class="grid step-grid">${it.map((i, n) => `<div class="card step-card"><div class="step-top"><span class="num">${String(n + 1).padStart(2, "0")}</span><span class="step-line"></span></div><h3>${esc(i.title)}</h3><p>${esc(i.text)}</p></div>`).join("")}</div></section>`;
        case "pricing":
          return `<section id="harga">${h2(b.title, "Investasi")}<div class="grid price-grid">${it.map((i, idx) => {
            const hot = (it.length >= 2 && idx === 1) || /populer|best|nitro|vip|pro/i.test(i.name);
            return `<div class="card price${hot ? " hot" : ""}">
              ${hot ? '<span class="pop-badge">✦ Paling Populer</span>' : ""}
              <h3>${esc(i.name)}</h3>
              <div class="pr-val"><b class="big">${esc(i.price)}</b></div>
              <ul>${String(i.text).split("\n").map((l) => l.trim()).filter(Boolean).map((l) => `<li><span class="ck">✓</span><span>${esc(l)}</span></li>`).join("")}</ul>
              ${btn(i.buttonLabel, i.buttonUrl, "full" + (hot ? "" : " ghost"))}
            </div>`;
          }).join("")}</div></section>`;
        case "testimonials":
          return `<section id="testimoni">${h2(b.title, "Testimoni")}<div class="grid test-grid">${it.map((i) => `<figure class="card test-card"><div class="stars">★★★★★</div><blockquote>“${esc(i.text)}”</blockquote><figcaption><span class="t-av">${esc(initials(i.name))}</span><div><b>${esc(i.name)}</b>${i.role ? `<small>${esc(i.role)}</small>` : ""}</div></figcaption></figure>`).join("")}</div></section>`;
        case "faq":
          return `<section id="faq">${h2(b.title, "Bantuan")}<div class="faq">${it.map((i, idx) => `<details${idx === 0 ? " open" : ""}><summary><span>${esc(i.q)}</span><i class="fq-ic"></i></summary><p>${esc(i.a)}</p></details>`).join("")}</div></section>`;
        case "cta":
          return `<section><div class="cta"><div class="cta-in"><h2>${esc(b.title)}</h2>${b.text ? `<p>${esc(b.text)}</p>` : ""}${btn(b.buttonLabel, b.buttonUrl, "inv lg")}</div></div></section>`;
        case "text":
          return `<section class="prose"><div class="card">${h2(b.title)}${paras(b.text)}</div></section>`;
      }
      return "";
    }).join("\n");

    const title = t.seo.title || t.botName || "Situs";
    const displayBotName = t.botName || "Bot Saya";
    const logo = t.logo
      ? `<img src="${esc(asset(t.logo))}" alt="" />`
      : `<span class="brand-mark">${esc(initials(displayBotName))}</span>`;

    return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(t.seo.description)}" />
<meta name="theme-color" content="${P.bg}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(t.seo.description)}" />
${t.seo.ogImage ? `<meta property="og:image" content="${esc(asset(t.seo.ogImage))}" />\n` : ""}${t.seo.favicon ? `<link rel="icon" href="${esc(asset(t.seo.favicon))}" />\n` : ""}<style>
:root{--c:${c};--bg:${P.bg};--card:${P.card};--bd:${P.bd};--tx:${P.tx};--mu:${P.mu};}
*{box-sizing:border-box}html{scroll-behavior:smooth}
html,body,*{scrollbar-width:none !important;-ms-overflow-style:none !important}
html::-webkit-scrollbar,body::-webkit-scrollbar,*::-webkit-scrollbar{display:none !important;width:0 !important;height:0 !important}
body{margin:0;background:var(--bg);color:var(--tx);font:15.5px/1.65 "Plus Jakarta Sans","Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden;position:relative}
.bg-glow{position:fixed;inset:0;pointer-events:none;z-index:0;background:radial-gradient(650px circle at 15% 0%,color-mix(in srgb,var(--c) 18%,transparent),transparent 70%),radial-gradient(550px circle at 88% 18%,color-mix(in srgb,var(--c) 12%,transparent),transparent 70%)}
.top{position:sticky;top:0;z-index:30;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);background:color-mix(in srgb,var(--bg) 84%,transparent);border-bottom:1px solid var(--bd)}
.top-in{max-width:1100px;margin:0 auto;padding:13px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;position:relative}
.brand{display:flex;align-items:center;gap:11px;font-weight:800;font-size:16.5px;letter-spacing:-.02em;color:var(--tx);text-decoration:none;min-width:0}
.brand span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.brand img{width:34px;height:34px;border-radius:10px;object-fit:cover;box-shadow:0 4px 12px rgba(0,0,0,.25);flex-shrink:0}
.brand-mark{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 55%,#7c3aed));color:#fff;font-size:13px;font-weight:800;box-shadow:0 6px 16px -4px color-mix(in srgb,var(--c) 65%,transparent);flex-shrink:0}
.nav-links{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.nav-links a{color:var(--mu);text-decoration:none;font-size:13.5px;font-weight:600;padding:6px 12px;border-radius:99px;transition:color .18s,background .18s}
.nav-links a:hover{color:var(--tx);background:color-mix(in srgb,var(--tx) 6%,transparent)}
.top-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.nav-live{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:5px 11px;border-radius:99px;background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.28);color:#22c55e}
.nav-live i{width:6px;height:6px;border-radius:50%;background:#22c55e}
.nav-chk{position:absolute;opacity:0;pointer-events:none}
.nav-burger{display:none;width:38px;height:38px;border-radius:11px;background:var(--card);border:1px solid var(--bd);cursor:pointer;align-items:center;justify-content:center;flex-direction:column;gap:4.5px;padding:0;transition:border-color .18s,background .18s}
.nav-burger:hover{border-color:color-mix(in srgb,var(--c) 50%,var(--bd))}
.nav-burger span{display:block;width:17px;height:2px;border-radius:2px;background:var(--tx);transition:transform .22s,opacity .2s}
.nav-chk:checked ~ .top-in .nav-burger span:nth-child(1){transform:translateY(6.5px) rotate(45deg)}
.nav-chk:checked ~ .top-in .nav-burger span:nth-child(2){opacity:0}
.nav-chk:checked ~ .top-in .nav-burger span:nth-child(3){transform:translateY(-6.5px) rotate(-45deg)}
.mob-menu{display:none;border-top:1px solid var(--bd);background:color-mix(in srgb,var(--card) 96%,transparent);padding:10px 16px 14px}
.mob-menu a{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:11px;color:var(--tx);text-decoration:none;font-size:14px;font-weight:600;transition:background .15s,color .15s}
.mob-menu a:hover{background:color-mix(in srgb,var(--c) 12%,transparent);color:var(--c)}
.mob-menu a::after{content:"→";font-size:13px;color:var(--mu)}
main{position:relative;z-index:1;max-width:1100px;margin:0 auto;padding:0 20px 72px}
section{padding:48px 0 8px}
.sec-head{text-align:center;max-width:640px;margin:0 auto 28px}
.sec-tag{display:inline-block;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent);border:1px solid color-mix(in srgb,var(--c) 28%,transparent);padding:4px 12px;border-radius:99px;margin-bottom:10px}
h1{font-size:clamp(30px,5.6vw,54px);line-height:1.1;letter-spacing:-.035em;font-weight:850;margin:0 0 18px}
h2{font-size:clamp(22px,3.6vw,34px);line-height:1.2;letter-spacing:-.025em;font-weight:800;margin:0}
h3{font-size:17.5px;font-weight:750;letter-spacing:-.01em;margin:0 0 8px;color:var(--tx)}
p{margin:0 0 12px;color:var(--mu)}
.hero{text-align:center;padding:64px 0 24px;max-width:820px;margin:0 auto}
.eyebrow{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:var(--card);border:1px solid var(--bd);font-size:12.5px;font-weight:600;color:var(--mu);margin-bottom:22px;box-shadow:0 8px 24px -12px rgba(0,0,0,.35)}
.eyebrow .dot{width:7px;height:7px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.hero h1{background:linear-gradient(135deg,var(--tx) 35%,var(--c));-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{font-size:clamp(15.5px,2.1vw,18.5px);line-height:1.65;max-width:650px;margin:0 auto 30px;color:var(--mu)}
.hero-act{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 24px;border-radius:14px;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 72%,#4f46e5));color:#fff;font-weight:700;font-size:14.5px;text-decoration:none;box-shadow:0 12px 28px -10px color-mix(in srgb,var(--c) 75%,transparent),inset 0 1px 0 rgba(255,255,255,.28);transition:transform .18s,box-shadow .18s,filter .18s;border:1px solid transparent}
.btn:hover{transform:translateY(-2px);filter:brightness(1.06)}
.btn .arr{width:16px;height:16px;transition:transform .18s}
.btn:hover .arr{transform:translateX(3px)}
.btn.lg{padding:14px 28px;font-size:15px;border-radius:15px}
.btn.full{display:flex;width:100%;margin-top:auto}
.btn.ghost{background:color-mix(in srgb,var(--c) 12%,var(--card));color:var(--tx);border-color:color-mix(in srgb,var(--c) 35%,var(--bd));box-shadow:none}
.btn.ghost:hover{background:color-mix(in srgb,var(--c) 20%,var(--card))}
.btn.inv{background:#fff;color:#0f172a;box-shadow:0 14px 30px -10px rgba(0,0,0,.35)}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.grid.stats{grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}
.card{position:relative;background:var(--card);border:1px solid var(--bd);border-radius:22px;padding:24px;box-shadow:0 16px 36px -22px rgba(0,0,0,.45);transition:transform .2s,border-color .2s}
.card:hover{transform:translateY(-3px);border-color:color-mix(in srgb,var(--c) 42%,var(--bd))}
.card p{margin:0;font-size:14px;line-height:1.6}
.stat-card{text-align:center;padding:22px 16px;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 7%,var(--card)),var(--card))}
.big{display:block;font-size:clamp(26px,3.5vw,34px);font-weight:850;letter-spacing:-.03em;color:var(--c);line-height:1.15;margin-bottom:4px}
.stats span:not(.big){color:var(--mu);font-size:13px;font-weight:600}
.f-ic{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;margin-bottom:16px;background:color-mix(in srgb,var(--c) 14%,transparent);border:1px solid color-mix(in srgb,var(--c) 28%,transparent);color:var(--c)}
.f-ic svg{width:20px;height:20px}
.step-top{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.num{display:grid;place-items:center;width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 65%,#6366f1));color:#fff;font-weight:800;font-size:13px;flex-shrink:0;box-shadow:0 8px 18px -6px color-mix(in srgb,var(--c) 70%,transparent)}
.step-line{height:1px;flex:1;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 40%,transparent),transparent)}
.price{display:flex;flex-direction:column;padding:28px 24px}
.price.hot{border-color:color-mix(in srgb,var(--c) 65%,var(--bd));background:linear-gradient(180deg,color-mix(in srgb,var(--c) 10%,var(--card)),var(--card));box-shadow:0 20px 44px -20px color-mix(in srgb,var(--c) 35%,rgba(0,0,0,.6))}
.pop-badge{align-self:flex-start;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:4px 11px;border-radius:99px;background:var(--c);color:#fff;margin-bottom:12px}
.pr-val{margin:6px 0 16px;padding-bottom:16px;border-bottom:1px solid var(--bd)}
.price ul{list-style:none;margin:0 0 22px;padding:0;color:var(--mu);display:grid;gap:10px}
.price li{display:flex;align-items:flex-start;gap:10px;font-size:14px;line-height:1.45;color:var(--tx)}
.price .ck{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c);font-size:11px;font-weight:900;margin-top:1px}
.status-sec{padding-top:14px}
.status{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;max-width:560px;margin:0 auto;background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:15px 20px;box-shadow:0 12px 30px -18px rgba(0,0,0,.45)}
.st-left{display:flex;align-items:center;gap:13px}
.status b{font-size:14.5px;display:block}
.status small{display:block;color:var(--mu);font-size:12.5px}
.st-pill{font-size:10.5px;font-weight:800;letter-spacing:.06em;padding:4px 10px;border-radius:99px;background:rgba(34,197,94,.14);color:#22c55e;border:1px solid rgba(34,197,94,.3)}
.pulse{width:11px;height:11px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 0 rgba(34,197,94,.6);animation:p 1.8s infinite;flex-shrink:0}
@keyframes p{70%{box-shadow:0 0 0 10px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
.test-card{display:flex;flex-direction:column;justify-content:space-between}
.stars{color:#fbbf24;font-size:14px;letter-spacing:2px;margin-bottom:10px}
blockquote{margin:0 0 18px;color:var(--tx);font-size:14.5px;line-height:1.65;font-style:normal}
figure{margin:0}
figcaption{display:flex;align-items:center;gap:11px;padding-top:14px;border-top:1px solid var(--bd)}
.t-av{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 20%,var(--bg));color:var(--c);font-weight:800;font-size:12.5px;flex-shrink:0}
figcaption b{display:block;font-size:13.5px;color:var(--tx)}
figcaption small{display:block;font-size:12px;color:var(--mu)}
.faq{max-width:760px;margin:0 auto;display:grid;gap:12px}
details{background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:18px 22px;transition:border-color .2s}
details[open]{border-color:color-mix(in srgb,var(--c) 45%,var(--bd))}
summary{cursor:pointer;font-weight:700;font-size:15px;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:14px}
summary::-webkit-details-marker{display:none}
.fq-ic{width:24px;height:24px;border-radius:50%;background:color-mix(in srgb,var(--c) 14%,transparent);position:relative;flex-shrink:0}
.fq-ic::before,.fq-ic::after{content:"";position:absolute;background:var(--c);top:50%;left:50%;transform:translate(-50%,-50%);border-radius:2px}
.fq-ic::before{width:10px;height:2px}
.fq-ic::after{width:2px;height:10px;transition:transform .2s}
details[open] .fq-ic::after{transform:translate(-50%,-50%) scaleY(0)}
details p{margin:12px 0 0;font-size:14px;line-height:1.65;color:var(--mu)}
.cta{position:relative;overflow:hidden;text-align:center;border-radius:28px;padding:52px 26px;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 45%,#4f46e5));color:#fff;box-shadow:0 24px 48px -18px color-mix(in srgb,var(--c) 65%,transparent)}
.cta::before{content:"";position:absolute;inset:0;background:radial-gradient(400px circle at 85% 15%,rgba(255,255,255,.22),transparent 60%);pointer-events:none}
.cta-in{position:relative;z-index:1;max-width:580px;margin:0 auto}
.cta h2{color:#fff;margin-bottom:12px}
.cta p{color:rgba(255,255,255,.88);margin-bottom:26px;font-size:15.5px}
.prose{max-width:760px;margin:0 auto}
.prose .sec-head{text-align:left;margin-bottom:14px}
footer{position:relative;z-index:1;text-align:center;color:var(--mu);font-size:13px;padding:32px 20px;border-top:1px solid var(--bd)}
@media (max-width:640px){
  .nav-links{display:none}
  .nav-burger{display:inline-flex}
  .nav-chk:checked ~ .mob-menu{display:grid;gap:4px}
  .hero{padding:42px 0 18px}
  section{padding:34px 0 6px}
  .cta{padding:38px 20px;border-radius:22px}
}
</style>
</head>
<body>
<div class="bg-glow"></div>
<header class="top">
  <input type="checkbox" id="navToggle" class="nav-chk" />
  <div class="top-in">
    <a class="brand" href="#">${logo}<span>${esc(displayBotName)}</span></a>
    ${navItems.length ? `<nav class="nav-links">${navItems.map(([h, l]) => `<a href="${h}">${l}</a>`).join("")}</nav>` : ""}
    <div class="top-right">
      <span class="nav-live"><i></i>Online</span>
      ${navItems.length ? `<label for="navToggle" class="nav-burger" aria-label="Menu"><span></span><span></span><span></span></label>` : ""}
    </div>
  </div>
  ${navItems.length ? `<nav class="mob-menu">${navItems.map(([h, l]) => `<a href="${h}" onclick="var c=document.getElementById('navToggle');if(c)c.checked=false">${l}</a>`).join("")}</nav>` : ""}
</header>
<main>
${sections}
</main>
<footer>© ${new Date().getFullYear()} ${esc(displayBotName)} · Ditenagai oleh AyaSoft Sites</footer>
</body>
</html>
`;
  }

  return { PALETTES, BLOCKS, PRESETS, MAX_BLOCKS, MAX_ITEMS, emptyTemplate, sanitize, validate, sampleBlocks, render };
});
