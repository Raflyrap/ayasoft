# AyaSoft Web

Panel manajemen WhatsApp Bot berbasis HTML statis. Dokumen ini merangkum struktur proyek, komponen bersama, dan rencana pengembangan berikutnya.

## Daftar Halaman

| Berkas | Fungsi |
|---|---|
| `login.html`, `register.html` | Masuk dan pendaftaran akun |
| `dashboard.html` | Ringkasan dan kontrol bot |
| `config.html` | Pengaturan konfigurasi bot |
| `mess.html` | Editor pesan otomatis |
| `command.html` | Pengaturan per-command |
| `menu.html` | Pengaturan menu bot |
| `statistik.html` | Statistik penggunaan |
| `setting.html` | Pengaturan akun dan perangkat login |
| `pricing.html` | Daftar paket dan pemesanan |
| `faq.html` | Pertanyaan yang sering diajukan |
| `changelog.html` | Riwayat pembaruan untuk pengguna |

## Komponen Bersama

### Notifikasi

Notifikasi tampil di bagian atas layar pada semua halaman sebagai kartu timbul dengan ikon **✓ hijau** untuk berhasil dan **! merah** untuk gagal. Gayanya ada di `soft-ui.css` (bagian `.aya-notif`), jangan ditulis ulang per halaman. Setiap halaman memuat komponen yang sama dan menyediakan fungsi `toast(pesan, "ok" | "err")`, yang meneruskan ke `window.ayaNotify(pesan, jenis)`.

### Navigasi

Seluruh halaman saling terhubung melalui menu samping (drawer), menu profil, dan tombol di halaman.

| Elemen | Tujuan |
|---|---|
| Menu samping | Dashboard, Pricing, FAQ's, Changelog, Config, Mess, Command, Menu, Statistik, Setting ke halaman masing-masing |
| Logo di menu samping | `dashboard.html` |
| Menu profil: Profile | `setting.html` |
| Menu profil: Pricing | `pricing.html` |
| Menu profil: FAQ | `faq.html` |
| Menu profil: Keluar | `login.html` |
| Login berhasil | `dashboard.html` (setelah notifikasi tampil) |
| Pendaftaran berhasil | `login.html` (setelah notifikasi tampil) |
| Login dan Daftar | Saling terhubung melalui tautan "Daftar gratis" dan "Masuk" |

Item menu yang halamannya belum dibuat ditandai **Segera** dan tidak berpindah halaman: Filter Command, Script, Galeri Script, Catalog, Sites, Ticket, dan Affiliate. Saat halamannya selesai, ubah item tersebut menjadi tautan biasa dan hapus kelas `soon` serta atribut `aria-disabled` pada elemen `<a>`-nya.

Logika navigasi bersama berada pada blok `ayaNavScript` di setiap halaman dalam aplikasi (bukan login dan register).

### Belum Terhubung

- Tautan WhatsApp Channel, WhatsApp Group, dan Telegram di halaman FAQ serta Changelog masih berisi `#`. Isi dengan tautan asli.
- Tautan "Lupa kata sandi?", "Syarat & Ketentuan", dan "Kebijakan Privasi" di halaman login dan register belum memiliki halaman tujuan.
- Login dan pendaftaran tersambung ke `backend/` (`/api/auth/*`), dengan sesi cookie (`aya_sid`, HttpOnly). Keluar menghapus sesi di server lalu mengarahkan ke `login.html`. `dashboard.html` hanya bisa dibuka setelah login. Setiap user memiliki sesi bot sendiri.

## Pricing

### Status Pemesanan

- **Saat ini:** pemesanan hanya melalui **WhatsApp** admin. Tombol "Order via WhatsApp" membuka percakapan dengan pesan yang sudah terisi nama dan harga paket.
- **Belum tersedia:** pemesanan otomatis. Tombol "Order Now" disembunyikan sampai fitur tersebut selesai dibuat.

### Pengaturan

Seluruh pengaturan berada di bagian atas skrip `pricing.html`:

| Pengaturan | Keterangan |
|---|---|
| `WA_NUMBER` | Nomor WhatsApp admin, format internasional tanpa tanda `+` (contoh `6281234567890`). **Wajib diisi**; selama kosong, tombol menampilkan notifikasi merah "Nomor WhatsApp admin belum diatur." |
| `AUTO_ORDER` | `false` selama pemesanan otomatis belum ada. Ubah menjadi `true` agar tombol "Order Now" muncul |
| `startAutoOrder(plan)` | Fungsi kosong yang disiapkan untuk alur pembayaran otomatis. Isi saat fitur tersebut dikerjakan |
| `PLANS` | Daftar paket: `id`, `name`, `desc`, `price`, `unit`, `days`, `popular` |
| `FEATURES`, `FAQ` | Daftar fitur per paket dan pertanyaan di bagian FAQ |

### Catatan Data Awal

Nama paket, harga (Nitro 30 hari Rp 85.000 dan Nitro 15 hari Rp 50.000), serta isi fitur diadaptasi dari rekaman layar referensi. Sesuaikan dengan paket dan harga AyaSoft yang sebenarnya sebelum rilis.

## Changelog

### Status

- **Sisi pengguna:** selesai (`changelog.html`).
- **Web admin changelog:** **belum dibuat**. Akan dikerjakan pada tahap berikutnya.

### Sumber Data

Seluruh entri berada pada konstanta `CHANGELOG` di dalam `changelog.html`. Tampilan halaman memakai gaya Soft Surface yang didefinisikan pada bagian "Halaman Changelog" di `soft-ui.css`. Halaman mengurutkan entri dari versi terbaru dan menandai versi tertinggi dengan label **Terbaru**.

Skema satu entri:

```json
{
  "version": "4.14.1",
  "type": "fix",
  "date": "2026-07-28",
  "title": "Perbaikan upload file besar",
  "description": "Ringkasan singkat pembaruan.",
  "items": ["Poin perubahan pertama", "Poin perubahan kedua"]
}
```

| Kolom | Keterangan |
|---|---|
| `version` | Format `mayor.minor.patch`, tanpa awalan "v" |
| `type` | `fitur`, `improvement`, atau `fix` |
| `date` | Format `YYYY-MM-DD` |
| `title` | Judul pembaruan |
| `description` | Penjelasan singkat |
| `items` | Daftar poin perubahan (boleh kosong) |

### Menambah Entri Secara Manual

1. Buka `changelog.html`.
2. Tambahkan satu objek baru ke dalam array `CHANGELOG` sesuai skema di atas.
3. Simpan. Urutan di dalam array tidak berpengaruh.

### Catatan Data Awal

Entri versi 1.0.0 sampai 1.9.0 disusun dari fitur AyaSoft yang sudah ada di proyek ini (bukan lagi data referensi wibusoft). Nomor versi dan tanggal merupakan perkiraan; sesuaikan dengan tanggal rilis yang sebenarnya. Satu tanggal hanya memiliki satu entri; pembaruan di hari yang sama digabung.

## Rencana: Web Admin Changelog

Tahap ini belum dikerjakan. Tujuannya adalah mengelola entri changelog melalui web admin, bukan lagi dengan menyunting `changelog.html`.

Yang perlu ditentukan saat pengerjaan dimulai:

- Tempat penyimpanan data entri (backend atau berkas), karena halaman statis tidak dapat menyimpan perubahan sendiri.
- Fungsi minimum admin: menambah, mengubah, dan menghapus entri sesuai skema di atas.
- Cara `changelog.html` membaca data dari penyimpanan tersebut, menggantikan konstanta `CHANGELOG`.
- Mekanisme autentikasi admin.

## Bot Telegram dan Discord

Selain WhatsApp, tiap user bisa menjalankan bot Telegram dan Discord. Pengaturannya ada di halaman **Config**, kartu **Telegram & Discord**.

### Cara Menyalakan

1. Pastikan server memakai **Node.js 22 atau lebih baru** (Discord memakai WebSocket bawaan Node 22). Tidak ada dependency tambahan.
2. **Telegram:** buka @BotFather, kirim `/newbot`, salin token.
3. **Discord:** buka Discord Developer Portal, buat aplikasi, menu **Bot**, Reset Token, lalu salin token. Aktifkan **Message Content Intent** (wajib). Aktifkan **Server Members Intent** hanya jika ingin pesan welcome. Undang bot lewat OAuth2 URL Generator dengan izin Send Messages, Manage Messages, Kick Members, dan Ban Members.
4. Di Config, tempel token lalu klik **Simpan token**.
5. Klik **Nyalakan bot**. Kirim `!id` ke bot untuk melihat ID kamu, isi di kolom **ID owner**, lalu simpan.

### Paket Terpisah per Platform

Bot WhatsApp, Telegram, dan Discord **dibeli dan diperpanjang terpisah**. Paket Telegram tidak membuka bot Discord atau WhatsApp, dan sebaliknya.

- Trial 10 hari per platform. Trial WhatsApp (`trialEndsAt`) mulai saat akun dibuat. Trial Telegram dan Discord (`trialTelegramEndsAt`, `trialDiscordEndsAt`) mulai saat token platform itu disimpan; user lama mewarisi sisa trial lamanya. Setelah trial habis, tiap bot hanya bisa dinyalakan jika paket platform itu aktif.
- Masa aktif disimpan di user: `paidUntil` (WhatsApp, field lama), `paidUntilTelegram`, `paidUntilDiscord`. Akun lama otomatis tetap benar: paket lamanya dianggap paket WhatsApp.
- Setiap paket di `payments.json` punya field `platform`. Paket lama tanpa field itu dianggap WhatsApp. Jika sebuah platform belum punya paket, paket bawaan dibuat otomatis (ID `tg-nitro-30`, `tg-nitro-15`, `dc-nitro-30`, `dc-nitro-15`; harga awal sama dengan WhatsApp, ubah lewat panel admin).
- Pesanan menyimpan `platform`. Saat disetujui (otomatis lewat webhook atau manual oleh admin), hanya masa aktif platform itu yang bertambah.
- Bot Telegram/Discord yang paketnya habis dihentikan otomatis (dicek tiap 5 menit) dan tidak dinyalakan lagi saat server restart. `POST /api/platforms/:p/start` mengembalikan HTTP 402 bila paket platform itu tidak aktif.
- Halaman Harga: `pricing?platform=whatsapp|telegram|discord`. Halaman Config menampilkan sisa masa aktif tiap platform dan tombol **Beli paket** bila habis.
- Admin: `POST /api/admin/users/:id/extend` menerima `platform` (default `whatsapp`). CLI: `node admin.js activate <email> <hari> [whatsapp|telegram|discord]`. `expire` mengakhiri semua platform.
- Batas owner (5) dan limit harian (100.000) masih mengikuti paket WhatsApp.

### Command

Prefix, nama bot, dan pengaturan ekonomi mengikuti Config. Balance, level, dan XP memakai ekonomi yang sama dengan bot WhatsApp (kunci `tg:<id>` dan `dc:<id>`).

| Kategori | Command |
|---|---|
| Umum | `menu`, `ping`, `id`, `profile`, `calc`, `pilih`, `dice` |
| Ekonomi | `balance`, `daily`, `transfer`, `leaderboard` |
| Game | `slot`, `coinflip` |
| Grup (admin) | `antilink`, `antispam`, `welcome`, `setwelcome`, `kick`, `ban`, `unban`, `warn`, `warns`, `resetwarn`, `del` |
| Toko | `katalog`, `order`, `pesanan`, `batal` |
| Toko (owner) | `konfirmasi`, `tolak`, `addproduk`, `delproduk`, `setkirim`, `setpay` |
| Owner | `addsaldo` |

Catatan penting:

- Pembayaran toko masih **manual**: pembeli transfer, lalu owner mengetik `konfirmasi <id>`. Pembeli dan owner dikabari lewat DM, jadi mereka harus pernah mengirim pesan ke bot lebih dulu.
- Di Telegram, antilink dan antispam hanya berjalan jika bot dijadikan admin grup atau Group Privacy dimatikan di BotFather. Target `kick`/`ban` di Telegram memakai reply atau ID angka (mention `@username` tidak bisa diubah menjadi ID).
- Token disimpan terenkripsi (AES-256-GCM) di `ayasoft-data/users/<id>/multibot.json`, kuncinya di `ayasoft-data/multibot.key`. Jangan bagikan atau masukkan ke Git. Token tidak pernah dikirim balik ke browser.
- Bot berhenti otomatis saat paket user habis atau di-ban, dan menyala lagi setelah server restart jika sebelumnya aktif.
- Kode ada di `backend/multibot/`. Rincian endpoint ada di `backend/README.md`.

## SEO dan Google

- Domain: `ayasoft.my.id`. Alamat publik diatur lewat variabel `PUBLIC_URL` (bawaan sudah `https://ayasoft.my.id`).
- `robots.txt` dan `sitemap.xml` dibuat otomatis oleh `backend/server.js`. Sitemap hanya berisi URL bersih tanpa `.html`: `/`, `/pricing`, `/faq`, `/changelog`, `/login`, `/register`.
- Halaman publik mendapat `<link rel="canonical">` otomatis. Halaman landing tampil langsung di `/`, dan `/landing.html` dialihkan ke `/landing`.
- Halaman yang butuh login dan halaman admin diblokir di `robots.txt` (admin juga `noindex`).
- Cara mendaftar: tambahkan properti **Domain** di Google Search Console (verifikasi DNS lewat Cloudflare), kirim `https://ayasoft.my.id/sitemap.xml` di menu Peta Situs, lalu minta pengindeksan untuk `/`, `/pricing`, dan `/register` lewat Inspeksi URL.
- Saat menambah halaman publik baru, tambahkan ke `PUBLIC_PAGES` dan daftar route di `backend/server.js` supaya masuk sitemap dan mendapat canonical.

## Ketentuan Pengembangan

- Gunakan bahasa yang profesional pada teks antarmuka dan riwayat perubahan.
- Tampilan teks balasan perintah di script ditata rapi (bagian terpisah, bullet, dan spasi). Entri pembaruan dengan tanggal yang sama digabung menjadi satu.
- Halaman harus responsif untuk Android, iPhone, tablet, laptop, dan desktop tanpa overflow horizontal.
- Jangan mengubah endpoint API, backend, autentikasi, atau fungsi bot yang sudah ada.

## Catatan: Belum Ditambahkan

Daftar ini dipakai sebagai checklist. Hapus item yang sudah selesai.

### Backend dan akun

- [ ] Uji backend di komputer lokal (`npm install`, `node server.js`), karena belum pernah dijalankan.
- [ ] Uji alur login, register, trial, dan admin di browser.
- [ ] Fitur lupa kata sandi (butuh layanan kirim email, misalnya SMTP atau Resend).
- [ ] Verifikasi email saat daftar (opsional).
- [ ] Batas percobaan untuk register (saat ini baru untuk login).
- [ ] Pindahkan data dari file JSON (`data/users.json`, `data/sessions.json`) ke MySQL.
- [ ] Bot yang sedang berjalan tersambung lagi otomatis setelah restart. Belum diuji di server sungguhan.
- [ ] Deploy ke HTTPS, lalu set `COOKIE_SECURE=1` (dan `TRUST_PROXY=1` jika ada reverse proxy).

### Trial dan pembayaran

- [ ] Pembayaran otomatis lewat QRIS (Midtrans atau OrderKuota, sesuai changelog).
- [ ] Harga dan durasi paket diatur di sistem. Saat ini hanya lewat `admin.js` atau halaman admin.
- [ ] Halaman `pricing.html` masih mengarah ke WhatsApp admin, belum ke alur perpanjang di sistem.

### Profil

- [x] Command `profile` / `me` menampilkan kartu info pengguna. Format sudah sesuai contoh.
- [ ] Nama tier dan kurva XP. Sekarang Bronze, Silver, Gold, Platinum, Diamond, dengan XP 500 × (level + 1). Contoh di kartu memakai "Newbie" dan XP 300 untuk level 3. Perlu konfirmasi mana yang dipakai.
- [ ] Status "Developer" di contoh. Sekarang status yang ada hanya Owner, Premium, dan Free.

### Fitur owner

- [x] Ekonomi (addbalance, addlevel, addlimit, addxp, resetlimit) dan backup data bot. Belum diuji di WhatsApp sungguhan.
- [ ] Ban (ban, unban, banchat).
- [x] Premium (addpremium, delpremium, listprem). Premium memakai limit unlimited, dan command premium hanya bisa dipakai pengguna premium atau owner. Belum diuji di WhatsApp sungguhan.
- [ ] Command premium yang masih berupa daftar saja (aiedit, gpt4, youtube, dan sebagainya).
- [ ] Broadcast. Perlu daftar chat yang pernah dipakai bot.
- [x] Grup dan bot: join, leave, listgroup, setbot, setppbot, autoread, autotyping, anticall, clearchat. Belum diuji di WhatsApp sungguhan.
- [x] Pairing lewat command owner (`pairing <nomor>`) membuat sesi bot tambahan, maksimal 1 nomor. Belum diuji dengan WhatsApp sungguhan.
- [ ] Restart dari WhatsApp. Belum dibuat karena akan mematikan proses server.
- [ ] Backup cadangan server lewat WhatsApp. Sengaja tidak dibuat, karena cadangan itu berisi data semua user.

### Fitur grup

- [x] Stiker: sticker, toimg, dan autosticker. Belum diuji dengan WhatsApp sungguhan. Brat, quote, emojimix, bratgif, dan stickertele belum dibuat.

- [x] Admin grup: kick, add, promote, demote, open, close, hidetag, tagall, linkgroup, setname, setdesc, groupinfo. Belum diuji di grup WhatsApp sungguhan.
- [ ] Proteksi grup (antilink, antibadword, antitoxic, antibot, antidelete, warn, mute, unmute).
- [ ] Sambutan dan pengingat grup (welcome, setwelcome, pesan keluar grup, addreminder, reminder, alarm).
- [ ] Game dan hiburan (absen, kuis, tebak gambar, suit, dungeon).
- [x] Command grup tambahan: delete, grup, mute, unmute, antibadword, addbadword, antitoxic, antilinkch, poll, closetime, opentime, reminder, addreminder, addalarm. Belum diuji di WhatsApp sungguhan.
- [ ] Command grup yang belum ada logikanya: antibot, antidelete, antiviewonce.

### Sambungan halaman ke bot

- [ ] Command selain `menu` belum punya logikanya. Bot hanya mencatat pemakaiannya di statistik, lalu membalas bila ada aturan yang tidak terpenuhi.
- [ ] Saldo (balance) belum punya sumber masuk. Saat ini hanya bisa ditambah lewat halaman admin (tab Ekonomi bot) atau API.
- [ ] Sewa belum dicek. Command dengan syarat sewa selalu lolos.
- [ ] Tombol interaktif sudah dikirim sebagai tombol native (quick reply, URL, telepon, list). Belum diuji di WhatsApp sungguhan, dan tampilannya tergantung versi aplikasi WhatsApp. Jika gagal, otomatis dikirim sebagai teks.
- [ ] Pesan sambutan dan perpisahan grup (`welcomeText`, `leftText`) belum aktif.
- [ ] Config: opsi "Notifikasi" (nOnline, nPremium, nGroup, nOwner) disimpan, tapi belum dipakai bot.

### Dashboard dan halaman lain

- [ ] Tautan "Admin" di menu profil dashboard (saat ini admin membuka `/admin.html` langsung).
- [ ] Pairing lewat nomor HP: tombol hanya muncul saat QR sudah tampil. Alur ini belum diuji dengan WhatsApp sungguhan.
- [ ] Web admin untuk changelog (lihat bagian Rencana di atas). Admin saat ini hanya mengelola user.
- [ ] Tautan "Lupa kata sandi?", "Syarat & Ketentuan", dan "Kebijakan Privasi" belum punya halaman tujuan.
- [ ] Tautan WhatsApp Channel, WhatsApp Group, dan Telegram di FAQ serta Changelog masih `#`.

### Catatan

- Ketentuan pengembangan di atas meminta endpoint, backend, dan autentikasi yang sudah ada tidak diubah. Perubahan backend dan login sebelumnya dibuat atas permintaan untuk menambahkan fitur yang belum ada, jadi perlu ditinjau ulang sebelum dianggap sesuai ketentuan ini.

## Menjalankan di panel hosting

Panel (mis. KiosPanel) menjalankan `index.js` di root. File itu hanya meneruskan ke `backend/server.js`.

- Main file: `index.js`
- Startup: `npm install` (dijalankan dari root, memakai `package.json` di root)
- Node.js: 20 atau lebih baru
- Dependensi `sharp` butuh build native. Kalau gagal install, cek versi Node dan platform panel.


---

## Status project (update: 23 Nov 2026)

Domain: **ayasoft.my.id** · Hosting: panel Pterodactyl (`panel.warungerik.com`), port **2036**.

### Sudah selesai
- Paket siap Pterodactyl (`index.js` → `backend/server.js`).
- **Cloudflare Tunnel** otomatis (`backend/tunnel.js`). Token dibaca dari env `CF_TUNNEL_TOKEN` atau file `tunnel-token.txt` di root project. Tunnel `ayasoft` sudah Healthy.
- Nameserver domain di IDwebhost sudah diganti ke `damiete.ns.cloudflare.com` dan `olga.ns.cloudflare.com`.
- **Orders & plans** (menu admin): paket/harga bisa diedit, daftar pesanan, approve/reject, statistik pendapatan.
- Pembayaran: kode unik 1-999 per pesanan (berlaku 30 menit), QRIS statis (`qris.jpg`), info rekening, popup pembayaran di `pricing.html`.
- **Webhook auto-approve**: `POST /api/pay/webhook` (token di header `x-webhook-token` atau `?token=`; body `amount` atau `message` berisi teks notifikasi).
- Keamanan: folder/file sensitif (`ayasoft-data`, `backend`, `*.json`, `*.txt`, dll) tidak lagi disajikan lewat static.

### Belum selesai (to-do)
1. Tunggu Cloudflare berstatus **Active** untuk `ayasoft.my.id`, lalu di Zero Trust → Tunnels → ayasoft → Routes: hapus route lama dan **Add route** lagi (`ayasoft.my.id` → `http://localhost:2036`).
2. Upload zip terbaru ke Pterodactyl, **Unarchive** (timpa), restart. Jangan hapus folder `ayasoft-data`.
3. Cek `https://ayasoft.my.id/ayasoft-data/payments.json` harus **404**.
4. Admin → **Orders & plans**: isi nomor WhatsApp (`628xxx`), info rekening, cek gambar QRIS, lalu **Save plans**.
5. Pasang MacroDroid/Tasker di HP penerima QRIS: trigger notifikasi uang masuk → HTTP POST ke URL webhook (lihat kolom webhook di admin), body `{"message": "<teks notifikasi>"}`.
6. Tes dengan paket Rp 1.000 sebelum dipakai sungguhan.
7. Kalau token webhook sempat terbuka ke publik, reset token di admin dan perbarui di aplikasi forwarder.

### Catatan
- QRIS statis: user harus mengetik nominal persis (termasuk kode unik). Kalau forwarder/HP mati, pesanan tetap bisa di-approve manual di admin.
- Cookie login otomatis "Secure" bila diakses lewat HTTPS (domain/tunnel). Akses langsung `http://node.warungerik.com:2036` (tanpa HTTPS) tetap bisa login. Jangan pakai `https://` ke port 2036 langsung.


---

## Owner Admin Panel (`/admin.html`)

Halaman khusus role admin (dikunci di `server.js`: non-admin dialihkan). Satu file, gaya Soft Surface, dark mode, responsif (sidebar jadi drawer di HP). Semua data diambil dari endpoint `/api/admin/*` yang sudah ada. Tidak ada data dummy.

| Menu | Fungsi | Endpoint |
|---|---|---|
| Dashboard | Statistik user/bot/pendapatan, grafik CPU & memori, pendaftaran dan aktivitas admin terbaru | `/stats`, `/monitor`, `/overview`, `/orders`, `/audit`, `/users` |
| Users | Cari, filter, detail, perpanjang (7/15/30/60/90/180/365/custom + alasan), akhiri langganan, ubah role, ban/unban, stop bot, link reset sandi, hapus akun (konfirmasi email) | `/users`, `/users/:id/{extend,expire,role,ban,unban,stop-bot}`, `DELETE /users/:id`, `/resets/link` |
| Subscriptions | Daftar urut masa aktif, filter hampir habis, perpanjang cepat +30 hari | `/users`, `/users/:id/extend` |
| Payments | Pesanan per status, setujui (masa aktif otomatis bertambah) atau tolak | `/orders`, `/orders/:id/{approve,reject}` |
| Packages | Tambah/ubah/hapus paket, harga, durasi; WhatsApp, QRIS, info bayar, token webhook | `/plans` (GET/PUT) |
| Bots | Start/stop/restart/reset sesi, log bot, stop semua | `/bots`, `/bots/:id/*`, `/bots/stop-all` |
| Security Center | Ban user, blokir nomor, sesi login (cabut), permintaan reset sandi | `/bans`, `/bans/numbers`, `/sessions`, `/sessions/revoke`, `/resets` |
| Audit Logs | Riwayat tindakan admin (cari) | `/audit` |
| Monitoring | CPU, RAM, uptime, bot, grafik (auto-refresh 5 dtk) | `/monitor` |
| Server Logs | Live log, filter level, cari, jeda/lanjut | `/serverlog` |
| Backup | Backup manual dan daftar backup | `/system`, `/system/backup` |
| System Settings | Maintenance mode, SMTP + email tes, info server | `/maintenance`, `/smtp`, `/system` |

Perubahan backend: `POST /api/admin/users/:id/extend` menerima field opsional `reason` yang dicatat di audit log. Aksi tombol dikunci saat diproses agar tidak terkirim dua kali.

### Belum ada di panel ini
Broadcast/pengumuman, tiket support, role admin dengan permission terpisah (saat ini hanya `admin` dan `user`), restore backup lewat web (lakukan manual), dan halaman log aktivitas per user. Backend untuk fitur-fitur itu belum tersedia di project.

Halaman lama sempat dihapus lalu dibuat ulang; fitur reset sandi, SMTP, dan pesanan kini ada di menu Security Center, System Settings, dan Payments.

---

# Catatan Serah Terima (untuk AI atau developer lain)

Bagian ini merangkum apa yang sudah dikerjakan pada pembayaran otomatis, apa yang belum diverifikasi, dan apa yang perlu dilakukan berikutnya. Bagian ini melengkapi isi README di atas. Bagian "Ketentuan Pengembangan" di atas masih berlaku, dengan satu pengecualian: pada tahap ini backend `backend/payments.js` diubah untuk pembayaran otomatis.

## Ringkasan Alur Pembayaran

1. User klik **Order Now** di `pricing.html`.
2. Frontend memanggil `POST /api/pay/orders` dengan `{ planId }`.
3. Backend membuat pesanan dengan nominal unik (harga paket + kode 1 sampai 999).
4. Jika Poketo aktif, backend memanggil `POST https://poketo.id/api/v1/invoices` dengan `Authorization: Bearer <POKETO_SECRET_KEY>`, `referenceId` = ID pesanan, `amount`, dan `expiresInMinutes` (30 menit). Respons menyimpan `invoiceId`, `paymentUrl`, `totalPayment` (`totalAmount`), dan `expiresAt`. QR dibuat dari `paymentUrl` + `?method=qris` memakai paket `qrcode`.
5. Modal menampilkan QR dan total yang harus dibayar. Frontend memantau status pesanan lewat `GET /api/pay/orders` setiap 4 detik.
6. Setelah user membayar, Poketo mengirim webhook `invoice.paid` ke `POST /api/pay/poketo-webhook`. Backend memverifikasi tanda tangan `Poketo-Signature` (HMAC-SHA256 atas `t.body` mentah dengan `POKETO_WEBHOOK_SECRET`, tolak jika lebih tua dari 5 menit), lalu memastikan status ulang lewat `GET /v1/invoices/:id` (`status: paid`, `referenceId` dan `amount` cocok), lalu memanggil `approveOrder`, yang menambah `paidUntil` sesuai durasi paket.
7. Frontend melihat status `approved`, menampilkan notifikasi, lalu mengarahkan user ke `dashboard.html`.

Jika Poketo tidak dikonfigurasi, alur kembali ke QRIS statis (`qris.jpg`) dengan konfirmasi manual. Webhook mutasi lama `POST /api/pay/webhook` masih ada dan berfungsi sebagai jalur cadangan.

## Konfigurasi (Environment Variable)

| Variable | Keterangan |
|---|---|
| `POKETO_SECRET_KEY` | API key Poketo. `sk_test_...` untuk sandbox, `sk_live_...` untuk live. Jangan ditaruh di frontend atau di commit. |
| `POKETO_WEBHOOK_SECRET` | Rahasia webhook proyek (`whsec_...`) dari Dashboard → Merchant → Pengaturan API. Wajib untuk verifikasi tanda tangan. |

Di dashboard Poketo (Merchant → Pengaturan API), URL webhook diisi dengan `https://domain-anda/api/pay/poketo-webhook`, dengan event `invoice.paid`.

Jika `POKETO_SECRET_KEY` kosong, `poketoOn()` bernilai `false` dan seluruh jalur Poketo dilewati. Webhook Poketo juga tidak aktif tanpa `POKETO_WEBHOOK_SECRET`.

## Perubahan Kode

**`backend/payments.js`**
- Konstanta `PT` dan fungsi `poketoOn()` di bagian atas (base URL `https://poketo.id/api/v1`).
- `POST /api/pay/orders` sekarang `async`. Jika Poketo aktif, tagihan dibuat di Poketo dan menyimpan `gateway: "poketo"`, `invoiceId`, `paymentUrl`, `totalPayment`, dan `expiresAt`. Respons juga memuat `paymentUrl`. Jika gagal, respons `502`.
- Route `POST /api/pay/poketo-webhook` menggantikan webhook Pakasir. Hanya memproses event `invoice.paid`. Setelah verifikasi tanda tangan, status diambil ulang dari API Poketo. Jika belum `paid`, balas `502` supaya Poketo mencoba lagi (respons `4xx` dianggap gagal permanen).

**`backend/server.js`**
- `express.raw` dipasang khusus untuk `/api/pay/poketo-webhook` sebelum `express.json`, karena verifikasi tanda tangan butuh body mentah.

**`pricing.html`**
- `const AUTO_ORDER = true;` (sebelumnya `false`).
- Fungsi baru: `openAutoPay`, `setPayState`, `stopPayPoll`, `closePayModal`. `startAutoOrder` sekarang benar-benar membuat pesanan lalu membuka modal.
- Tombol "Order Now" memakai kelas `.pr-btn.auto`.
- Modal memakai `d.qrImage` jika ada, dan jika tidak ada memakai `d.qrisUrl`.

## Yang Sudah Diverifikasi

- Sintaks JavaScript pada `payments.js` dan semua `<script>` di `pricing.html` sudah dicek dengan parser Node.
- Endpoint, header, format body, verifikasi webhook (`Poketo-Signature`), dan aturan percobaan ulang diambil dari dokumentasi resmi `https://poketo.id/docs`.

## Yang Belum Diverifikasi (Perlu Dites)

- **Belum dijalankan di server sungguhan maupun di browser.** Alur end-to-end belum pernah diuji.
- **Apakah pembeli membayar `totalPayment` atau `amount`.** Dokumentasi menyatakan biaya layanan dibayar pembeli, jadi `totalAmount` di respons adalah angka yang dilihat pembeli. Modal menampilkan `totalPayment` sebagai total bayar.
- **Pengiriman ulang webhook.** Logikanya idempoten karena pesanan yang sudah `approved` dibalas `already: true`. Tetap perlu diuji.

## Cara Tes

1. Isi `POKETO_SECRET_KEY` dengan `sk_test_...` dan `POKETO_WEBHOOK_SECRET` dengan `whsec_...` dari proyek sandbox.
2. Buat pesanan dari halaman pricing dan catat ID pesanan (`ORD-...`) yang muncul.
3. Panggil `POST https://poketo.id/api/v1/invoices/<ID-pesanan>/simulate` dengan `Authorization: Bearer sk_test_...` dan body `{ "result": "paid", "paymentMethod": "QRIS" }`. Ini menandai tagihan sebagai lunas dan mengirim webhook.
4. Pastikan webhook sampai ke `/api/pay/poketo-webhook`, lalu modal berubah menjadi "Pembayaran diterima" dan `paidUntil` di `data/users.json` bertambah.

## Hal yang Belum Dikerjakan

- Web admin untuk changelog (lihat bagian Rencana di atas).
- Status tagihan Poketo belum ditampilkan di halaman admin.
- Pembatalan tagihan (`POST /v1/invoices/:id/cancel`) belum dipakai. Pesanan yang kedaluwarsa hanya ditandai di sisi frontend.
- Tombol "Konfirmasi WhatsApp" tetap dipertahankan sebagai cadangan.

## Catatan untuk AI Berikutnya

- Jangan mengubah endpoint lama (`/api/pay/orders`, `/api/pay/webhook`, `/api/pay/qris`, `/api/pay/plans`). Frontend bergantung pada bentuk respons masing-masing.
- `payments.js` menerima `auth` dan `audit` lewat parameter `mountPayments(app, admin, { auth, DATA_DIR, audit, adminView })`. Jangan memanggil `audit` tanpa objek `req`.
- Token webhook lama (`webhookToken`) tersimpan di `data/payments.json`. Jangan dibocorkan ke frontend.
- Respons `GET /api/pay/orders` memuat `qrString` dan `gateway`. Jangan menampilkan `qrString` mentah ke user, cukup gambar `qrImage`.

## Halaman Invoice

- File: `invoice.html?id=<order_id>`. Halaman ini memakai `GET /api/pay/orders` yang sudah ada, lalu mencari pesanan dengan `id` tersebut. Tidak ada endpoint baru.
- Hanya menampilkan pesanan milik akun yang sedang login. Jika tidak login, user diarahkan ke `login.html`.
- Tombol "Cetak / Simpan PDF" memakai `window.print()`. CSS `@media print` menyembunyikan toolbar.
- Setelah pembayaran terkonfirmasi di `pricing.html`, modal menampilkan tombol "Lihat invoice" dan "Ke dashboard".
- Biaya layanan ditampilkan jika `totalPayment` lebih besar dari `amount`. Lihat catatan soal `total_payment` di bagian "Yang Belum Diverifikasi".

## Daftar Invoice (`invoices.html`)

- Menu **Invoice** di drawer (burger) membuka `invoices.html`. Semua halaman yang punya drawer sudah memakai tautan ini, dan item "Invoice" tidak lagi bertanda **Segera**.
- Isi halaman: judul "My Invoice", tombol "+ Buat pesanan baru" (ke `pricing.html`), dropdown jumlah per halaman (10, 25, 50, 100), pencarian berdasarkan Order ID, produk, status, atau email, dan tabel dengan kolom Order ID, Produk, Dibuat, Status, dan Total.
- Klik baris membuka `invoice.html?id=<order_id>`.
- Data dari `GET /api/pay/orders`. Pagination dan pencarian dilakukan di sisi klien, dan API mengembalikan maksimal 50 pesanan terakhir.
- Drawer, topbar, dan notifikasi diambil dari `pricing.html` agar konsisten.
- `invoice.html` memakai topbar dan drawer yang sama dengan `invoices.html`, dan tombol kembali mengarah ke daftar invoice.

## Perbaikan Stiker Gambar (`backend/sticker.js`)

- Gejala: command `.sticker` dengan gambar berhasil dikirim, tapi stiker tidak tampil di WhatsApp.
- Penyebab: sharp menghasilkan webp statis dengan format sederhana (VP8 atau VP8L). Metadata pack ditambahkan sebagai chunk EXIF, padahal EXIF hanya sah di format VP8X. File seperti itu tidak valid untuk WhatsApp.
- Perbaikan: fungsi `ensureVp8x` menambahkan header VP8X sebelum chunk EXIF ditulis. Fungsi `withPackMeta` memakainya untuk semua stiker.
- Sudah dites pada file webp contoh: hasilnya punya chunk VP8X, VP8/VP8L, dan EXIF, dan bisa dibaca Pillow sebagai RGBA 512×512 dengan metadata EXIF.
- Belum dites di WhatsApp sungguhan. Tes yang perlu dilakukan: kirim gambar dengan caption `.sticker`, lalu reply gambar dengan `.sticker`.
- Stiker animasi (video) tetap butuh ffmpeg di server.

## Perbaikan Command `add` (`backend/groupadmin.js`)

- Sebelumnya `!add` hanya menerima nomor di argumen.
- Sekarang sasaran bisa dari tiga sumber: nomor di argumen, mention, atau pengirim pesan yang di-reply (`ctx.participant`).
- Anggota yang sudah ada di grup dilewati, dan bot tidak menambahkan dirinya sendiri.
- Hasil dibaca dari status Baileys: `200` berhasil, `403` butuh undangan karena privasi.
- Jika pengirim pesan yang di-reply hanya punya ID `@lid` dan nomor aslinya tidak tersedia di pesan, bot meminta nomor ditulis langsung. Ini belum dites dengan akun dan grup sungguhan, jadi perlu dicek.
- Teks bantuan di `commandhelp.js` sudah menyebut cara reply.

## Total Pesan per Member (`backend/msgcount.js`)

- `totalpesan [on|off]`: mengaktifkan atau mematikan penghitungan. Tanpa pilihan, statusnya dibalik. Hanya owner bot.
- `listtotalpesan` (di dalam grup): menampilkan SELURUH member grup yang ada sekarang, dengan tag (`@nomor`) dan jumlah pesannya, lalu total di bawah. Hanya owner bot.
- Member yang sudah keluar tidak tampil lagi. Datanya juga dihapus saat `listtotalpesan` dijalankan, jadi kalau dia masuk lagi, hitungannya mulai dari nol.
- Penghitungan hanya untuk pesan di grup. Pesan pribadi tidak dihitung. Pesan dari nomor bot sendiri dan dari nomor yang di-blacklist juga tidak dihitung.
- Data per grup, disimpan di `DATA_DIR/users/<uid>/msgcount.json` dengan format `{ "<jid grup>": { "<nomor>": { total, name, last } } }`. Penulisan ke disk ditunda 3 detik setelah perubahan terakhir.
- Mention memakai ID member yang sebenarnya, jadi nama tampil sesuai kontak WhatsApp. Kalau member tidak tersimpan di kontak, yang tampil nomornya.
- Sudah dites dengan config, userdata, dan groupMetadata palsu: hitungan per grup, member yang keluar hilang, grup lain tidak tercampur, dan perintah di privat ditolak. Belum dites di WhatsApp sungguhan.

## Deteksi Promote dan Demote (`backend/promotedetect.js`)

- `promotedetect [on|off]`: bot mengirim pesan di grup saat ada anggota dijadikan admin.
- `demotedetect [on|off]`: bot mengirim pesan di grup saat ada admin diturunkan.
- Default nonaktif. Promote dan demote tetap terjadi tanpa pesan apa pun.
- Pengaturan per grup, disimpan di `DATA_DIR/users/<uid>/promotedetect.json` dengan format `{ "<jid grup>": { promote, demote } }`.
- Perintah hanya bisa dipakai di grup, dan hanya admin grup. Aturan ini ditegakkan oleh handler lewat `cons: ["group", "admin"]` di `defaults.json`.
- Event `group-participants.update` di `server.js` memanggil `promotedetect.onParticipants`. Pemberitahuan tidak dikirim untuk bot sendiri.
- Baris "Diubah oleh @..." hanya muncul jika event dari WhatsApp membawa `author`. Kalau tidak ada, pesan tetap dikirim tanpa baris itu.
- Sudah dites dengan event palsu: toggle, pesan saat aktif, diam saat nonaktif, pelaku ikut di-tag, bot sendiri dilewati, dan perintah di privat ditolak. Belum dites di WhatsApp sungguhan.

## Halaman Script (`script.html`)

- Menu **Script** di drawer sekarang membuka `script.html`. Item ini tidak lagi bertanda BETA dan **Segera**.
- Isi: pencarian, filter kategori, kartu script, dan sheet detail berisi deskripsi, cara pakai, catatan, dan tombol salin cara pakai.
- Data script ada di array `SCRIPTS` di dalam `script.html`. Isi saat ini hanya contoh (`contoh-1` sampai `contoh-3`) dan harus diganti dengan script yang sebenarnya.
- Halaman ini tidak memakai API. Kalau script nanti datang dari server, ganti array tersebut dengan pemanggilan API.
- Topbar dan drawer sama dengan halaman invoice.

## Halaman Script: Manajer Script Kustom (`script.html`)

- Halaman ini sekarang meniru layout manajer script dari rekaman: tombol Secret akun, Galeri, dan Script baru; banner peringatan; pencarian; filter Semua/Aktif/Nonaktif; filter approval; daftar script dengan badge persetujuan, toggle Aktif, Edit, dan Hapus; pagination.
- Editor "Script baru" berisi Judul, Perintah/trigger, Kategori, Visibilitas (Privat/Publik), Aliases, Aktif, Kode dengan nomor baris, Event handler, Axes (grup, pribadi, admin grup, owner, premium, grup sewa, bot admin grup), Cooldown, Limit, Level, Deskripsi, dan Helper/contoh.
- Aturan persetujuan di tampilan: script baru atau yang diubah berstatus Menunggu. Script hanya bisa diaktifkan kalau sudah Disetujui. Script yang Ditolak tidak bisa diaktifkan.
- Validasi di browser: judul, perintah, dan kode wajib diisi. Perintah harus huruf, angka, minus, atau garis bawah. Kode dan event handler maksimal 100 KB. Aliases maksimal 25. Perintah tidak boleh sama dengan script lain.
- Data masih berupa contoh di dalam halaman dan hilang saat halaman dimuat ulang. Belum ada API.
- Tombol Secret akun, Galeri, dan Referensi API belum berfungsi dan menampilkan "Segera tersedia".
- Script belum dijalankan di bot. Menjalankan kode pengguna di server butuh sandbox dan proses persetujuan admin di backend. Ini belum dibuat.
- Perbaikan: versi sebelumnya punya dua deklarasi `const $` dalam satu halaman sehingga JavaScript-nya gagal jalan. Versi ini sudah diperbaiki.

## Revisi Halaman Script (Versi Rapi)

- `script.html` ditulis ulang sebagai satu berkas. Seluruh JavaScript berada dalam satu IIFE dengan `"use strict"`, sehingga tidak ada variabel global yang bertabrakan.
- Drawer, popover notifikasi dan profil, tema, serta tombol Escape ditangani di dalam IIFE yang sama.
- Validasi form menandai field yang salah (`aria-invalid`), memfokuskan field pertama yang bermasalah, dan menampilkan pesan spesifik.
- Tombol yang belum tersedia (Secret akun, Galeri) memakai atribut `disabled`, bukan tautan palsu.
- Tombol Tab di editor kode menyisipkan dua spasi, bukan memindahkan fokus.
- Judul halaman dan view bisa difokus untuk navigasi keyboard dan pembaca layar.
- Sudah dicek otomatis: sintaks JavaScript, id yang dipakai script ada di markup, tidak ada id ganda, tidak ada deklarasi `const $` ganda, dan struktur tag seimbang.
- Belum dicek: tampilan di browser dan perilaku interaksi. Itu butuh pengujian manual.

## Soft Surface UI pada Halaman Script

- Seluruh CSS `scrStyle` di `script.html` ditulis ulang memakai token `soft-ui.css` (`--su-raise`, `--su-raise-sm`, `--su-inset`, `--field`). Tidak ada lagi warna hard-coded, jadi tema gelap dan terang sama-sama benar.
- Tombol dan kartu timbul, kolom isian, filter segmen, dan rel toggle tenggelam.
- Tata letak: judul di kiri dan aksi di kanan (desktop), daftar script 2 kolom, editor memakai grid 2 kolom untuk Judul/Trigger dan Kategori/Aliases. Di layar kecil semuanya 1 kolom.
- Perbaikan: kolom pencarian tidak lagi tampil dobel, ikon tombol Edit diganti pensil.
- Logika JavaScript tidak diubah.

## Efek Tombol Soft Surface (Dashboard)

- Blok "Tombol dashboard" di `soft-ui.css` memberi efek ke `.btn-main`, `.ctl`, `.faq-q`, `.pf-btn`, dan `.pm-item`: timbul saat diam, sedikit naik saat disorot, tenggelam saat ditekan, dan item FAQ yang terbuka tampak tenggelam.
- Warna tombol utama dipertahankan. Bayangannya dibentuk dari warnanya sendiri lewat `--tint` (`.ctl-start`, `.ctl-stop`, `.ctl-del`), dan tombol nonaktif tampak tenggelam.
- Fokus keyboard diberi garis luar. Animasi dimatikan jika sistem meminta `prefers-reduced-motion`.
- Karena `soft-ui.css` dipakai banyak halaman, perubahan ini berlaku juga untuk kelas yang sama di halaman lain. Dashboard admin (`admin.html`) tidak memakai `soft-ui.css` dan memiliki gaya tombolnya sendiri.

## Script Kustom Tersambung ke Bot

Halaman Script sekarang memakai backend sungguhan.

**Alur:** user menulis script → status *Menunggu* → admin meninjau di halaman Admin → **Scripts** (Setujui/Tolak) → user mengaktifkan → bot menjalankannya.

| Berkas | Fungsi |
|---|---|
| `backend/customscript.js` | Penyimpanan (`ayasoft-data/users/<uid>/scripts.json`), API user `/api/bot/scripts`, API admin `/api/admin/scripts`, pembatasan, dan eksekusi |
| `backend/scriptrunner.js` | Proses anak yang menjalankan kode user di sandbox |
| `backend/handler.js` | Hook: kata pertama yang bukan command bawaan dicek ke script (`tryCommand`); event handler jalan di setiap pesan teks (`runEvents`) |
| `admin.html` | Menu baru **Scripts** untuk persetujuan |

**Aturan**
- Command bawaan selalu menang. Trigger/alias yang sama dengan command bawaan atau script lain ditolak saat simpan.
- Setiap perubahan kode/trigger/batasan mengembalikan status ke *Menunggu* dan menonaktifkan script. Persetujuan terikat hash isi kode; kalau berkas diubah manual, script berhenti jalan.
- Batasan form dihormati: grup, pribadi, admin grup, owner, premium, grup sewa, bot admin, cooldown, limit, dan level. `--help` menampilkan teks bantuan.
- Maksimal 30 script per user, 3 script aktif dengan event handler, event handler dibatasi 1x per 5 detik per pengirim.

**Keamanan sandbox**
- Tiap eksekusi = satu proses Node baru dengan `--permission` (tanpa baca/tulis berkas, tanpa child_process/worker), `env` kosong, memori 64 MB, dan dibunuh paksa setelah 3 detik.
- Kode berjalan di konteks `vm` kosong tanpa `require`/`process`, `eval`/`Function` dimatikan, dan tidak ada objek dari luar konteks yang bocor.
- Maksimal 4 eksekusi bersamaan, 2 per user, antrean 20. Jika Node tidak mendukung permission model, eksekusi dimatikan (fail-closed) dan halaman Script menampilkan peringatan.
- Batasan: jaringan proses anak tidak diblokir oleh Node, tetapi proses itu tidak punya data apa pun selain isi satu pesan.

**API untuk kode user:** `ctx.text, ctx.args, ctx.sender, ctx.pushName, ctx.command, ctx.prefix, ctx.isGroup, ctx.groupId, ctx.isOwner, ctx.isPremium, ctx.botName`, `reply(t)`, `send(t)`, `react(e)`, `random(a,b)`, `pick(arr)`. Nilai `return` berupa teks otomatis dibalas. Maksimal 5 pesan per eksekusi.

**Belum ada:** Galeri script publik dan Secret akun (tombol masih nonaktif), serta panggilan jaringan dari script.

## Halaman Referensi API (`referensi-api.html`)

- Halaman baru bergaya Soft Surface UI, dibuka dari tombol **Referensi API** di halaman Script. Isinya meniru referensi API custom script (`bot.*`) yang dikirim bertahap.
- Seluruh bagian referensi sudah lengkap (kiriman terakhir diterima 24 November 2026):
  - **Kiriman 1:** Dasar, `bot.msg`, Media, Mengirim pesan, dan awal `bot.MessageBuilder`.
  - **Kiriman 2:** kelanjutan `bot.MessageBuilder`, `bot.http` & `fetch`, `bot.store`, `bot.secret`, `bot.session`, dan awal Event-script.
  - **Kiriman 3 (terakhir):** Event grup (join/leave/promote/demote), `bot.user` (termasuk sistem limit), `bot.group`, `bot.html`, `bot.owner`, `bot.config`, `bot.mess`, `console`, Batasan & aturan, Contoh lengkap, Migrasi dari plugin gaya lama, dan Riwayat versi (v1.0.0 sampai v1.5.0).
- Daftar isi tidak lagi memuat entri **Segera**. Untuk menambah bagian baru: tambahkan elemen `<section class="ref-sec" id="...">` di dalam `#refBody`, lalu tambahkan tautan `<a href="#id" data-k="id">` pada daftar isi. Isi halaman bisa diedit langsung di HTML.
- Beberapa baris kode contoh terpotong pada rekaman layar sumber; bagian tersebut dilengkapi secara logis dan perlu dicocokkan dengan sumber asli bila diperlukan.
- Efek timbul/tenggelam pada halaman ini dibuat lebih tegas melalui token bayangan lokal di `.ref-wrap` (blok "Efek timbul/tenggelam lebih tegas" pada `refStyle`), sehingga halaman lain dan `soft-ui.css` tidak terpengaruh. Untuk melunakkan kembali, hapus blok tersebut.
- Tombol **Download Referensi API** mengunduh isi halaman sebagai `referensi-api-ayasoft.md`. Tiap contoh kode punya tombol **Salin**.
- **Catatan:** halaman ini baru dokumentasi. Runtime sandbox saat ini masih memakai API `ctx.*`, `reply()`, `send()`, `react()` (lihat bagian "Script Kustom Tersambung ke Bot"), belum `bot.*`.


## PWA / Install AyaSoft

Project ini sudah dilengkapi Progressive Web App (PWA):
- `manifest.webmanifest` berisi identitas aplikasi, ikon, warna, dan mode standalone.
- `service-worker.js` mendaftarkan service worker dan menyimpan aset gambar statis.
- Ikon aplikasi tersedia di `assets/ayasoft-icon-192.png` dan `assets/ayasoft-icon-512.png`.
- Browser Android/Chrome akan menampilkan tombol **Install AyaSoft** ketika aplikasi memenuhi syarat instalasi.

**Cara install:** deploy project ke domain dengan HTTPS, buka domain melalui Chrome Android, lalu tekan tombol **Install AyaSoft** (atau menu Chrome → Install app / Tambahkan ke layar utama).

Catatan keamanan: halaman HTML, endpoint API, sesi login, dan data akun tidak disimpan ke cache offline. Karena itu fitur yang membutuhkan server tetap memerlukan koneksi internet. Service worker dan instalasi PWA memerlukan HTTPS (localhost untuk pengembangan).

## Persetujuan Script Otomatis

Secara default script user langsung berstatus `disetujui` (tanpa menunggu admin). Admin tetap bisa menolak script lewat panel admin. Untuk kembali ke persetujuan manual, set environment variable:

| Variable | Keterangan |
|---|---|
| `SCRIPT_AUTO_APPROVE=0` | Script berstatus `menunggu` dan harus disetujui admin sebelum bisa diaktifkan. |

Jika variable tidak diisi, persetujuan otomatis aktif. Script dari user mana pun langsung bisa dijalankan di sandbox tanpa dicek admin.

### Telegram dan Discord

- [ ] Uji dengan akun Telegram dan Discord sungguhan. Saat ini baru diuji dengan server tiruan.
- [ ] Pindahkan command WhatsApp lain (sticker, brat, custom script, tools media) ke Telegram dan Discord.
- [ ] Pembayaran otomatis untuk toko (butuh API payment gateway). Saat ini manual lewat `konfirmasi`.
- [ ] Tampilkan statistik pemakaian Telegram dan Discord secara terpisah di halaman Statistik. Saat ini tercatat di statistik yang sama dengan pengguna berkunci `tg:`/`dc:`.
- [ ] Mention `@username` di Telegram untuk `kick`/`ban`/`transfer` (saat ini reply atau ID angka).

