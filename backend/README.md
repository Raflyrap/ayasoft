# AyaSoft Backend

Backend untuk panel AyaSoft: login/register, dan sesi bot WhatsApp (Baileys) per user.

## Menjalankan

```bash
cd backend
npm install
node server.js
```

Buka `https://ayasoft.my.id/login.html`, daftar akun, lalu masuk.

## Variabel lingkungan

| Nama | Fungsi |
|---|---|
| `DATA_DIR` | Lokasi data (users, sesi WhatsApp, data bot). Default: folder `ayasoft-data` di root project (sejajar dengan `backend/`). Folder ini tidak tertimpa saat upload ulang kode. Data lama di `backend/data` dipindahkan otomatis sekali saat start. |
| `BACKUP_DIR` | Lokasi cadangan. Default: folder `ayasoft-backups` di root project. |
| `BACKUP_HOURS` | Jarak cadangan otomatis dalam jam (default `24`, isi `0` untuk mematikan). Menyimpan 7 cadangan terbaru. |
| `PORT` | Port server (default `3000`). |
| `COOKIE_SECURE` | Isi `1` saat situs berjalan di HTTPS agar cookie sesi hanya dikirim lewat HTTPS. |
| `TRUST_PROXY` | Isi `1` jika berada di belakang reverse proxy (nginx, Caddy, dll.) agar deteksi HTTPS dan IP klien benar. |

## Data dan restart

Saat server start, console menampilkan lokasi data. Tanpa variabel, data tidak lagi disimpan di dalam folder kode. Peringatan muncul bila `DATA_DIR` atau `BACKUP_DIR` diatur ke folder di dalam kode.

- Semua data disimpan ke disk di `DATA_DIR`. Restart server tidak menghapus data.
- Bot yang sedang berjalan saat server dimatikan akan dinyalakan lagi otomatis setelah server hidup kembali. Syaratnya: akses user masih aktif dan WhatsApp sudah tertaut.
- Saat server dimatikan dengan `Ctrl+C` atau `SIGTERM`, koneksi WhatsApp ditutup dengan rapi.
- Cadangan manual: `node backup.js`.
- Folder `DATA_DIR` dan `BACKUP_DIR` berisi kredensial WhatsApp. Jangan dibagikan atau dimasukkan ke Git.

## Struktur

| Berkas | Isi |
|---|---|
| `server.js` | Route HTTP, halaman yang dilindungi login, dan logika bot per user. |
| `countries.js` | Daftar negara dan validasi nomor pairing (kode negara + digit nasional). |
| `logicmonitor.js` | Penghitung tahap pipeline pesan (dipanggil dari `handler.js`), jejak keputusan, dan laporan untuk halaman Pantau logika. Hanya membaca data. |
| `auth.js` | User, sesi, hash kata sandi (scrypt), dan pembatas percobaan login. |
| `data/` | `users.json` dan `sessions.json`. Dibuat otomatis, jangan dibagikan. |
| `sessions/` | Kredensial WhatsApp per user. Dibuat otomatis, jangan dibagikan. |

## Endpoint

| Metode | Path | Keterangan |
|---|---|---|
| POST | `/api/auth/register` | Body: `name`, `email`, `password`. |
| POST | `/api/auth/login` | Body: `email`, `password`, `remember`. Maks 5 kali gagal per 15 menit per IP+email. |
| POST | `/api/auth/logout` | Menghapus sesi. |
| GET | `/api/auth/me` | Data user yang sedang login. |
| GET | `/api/bot/state` | Status bot user. |
| GET | `/api/bot/events` | SSE: state dan log realtime. |
| POST | `/api/bot/start`, `/stop`, `/logout` | Kontrol bot. |
| POST | `/api/bot/pair` | Body: `phone`. Mengembalikan kode pairing. |
| GET | `/api/bot/extra` | Daftar sesi bot tambahan user (maks. 3): status, kode pairing yang sedang menunggu, dan jumlah pesan. |
| POST | `/api/bot/extra` | Body: `phone`. Membuat sesi bot tambahan baru dan mengembalikan kode pairing (sama seperti command owner `!pairing`). |
| POST | `/api/bot/extra/:phone/stop` | Menghentikan sesi bot tambahan; kredensial tetap disimpan. |
| POST | `/api/bot/extra/:phone/remove` | Keluar dari perangkat tertaut lalu menghapus kredensial sesi bot tambahan. |
| GET | `/api/account/me` | Profil user (nama, email, foto). |
| POST | `/api/account/name`, `/avatar`, `/password` | Ubah nama, foto (JPG/PNG maks. 512KB), dan kata sandi. |
| GET | `/api/account/sessions` | Daftar sesi aktif. |
| POST | `/api/account/sessions/logout`, `/sessions/logout-others` | Logout perangkat. |
| GET, PUT | `/api/bot/settings` | Config bot (nama, prefix, owner, join). |
| GET, PUT | `/api/bot/mess` | Pesan otomatis. |
| GET, PUT, DELETE | `/api/bot/commands` | Daftar command, override, dan reset. |
| PUT | `/api/bot/commands/:name` | Ubah satu command (limit, level, cooldown, aktif, alias, syarat). |
| GET, PUT | `/api/bot/menu` | Teks menu dan tipe menu. |
| GET | `/api/bot/economy` | Daftar pengguna bot: limit harian, saldo, level, tier, dan XP. |
| PUT | `/api/bot/economy/:phone` | Ubah saldo (`balance`, `addBalance`), level, XP, atau tambah limit hari ini (`addLimit`). |
| GET | `/api/stats/log?days=180` | Log pemakaian command untuk halaman statistik. |
| GET | `/api/admin/stats` | Ringkasan user dan bot (khusus admin). |
| GET | `/api/admin/users` | Daftar semua user (khusus admin). |
| POST | `/api/admin/users/:id/extend` | Body: `days`, `platform` (`whatsapp`, `telegram`, `discord`; default `whatsapp`). Tambah hari paket platform itu. |
| POST | `/api/admin/users/:id/expire` | Hentikan akses user dan bot-nya. |
| POST | `/api/admin/users/:id/role` | Body: `role` (`admin` / `user`). |
| POST | `/api/admin/users/:id/stop-bot` | Hentikan bot user. |
| POST | `/api/admin/users/:id/ban` | Body: `reason`, `days` (0 = permanen). Banned: bot dihentikan, semua sesi login dicabut, user tidak bisa login/start bot. Admin tidak bisa dibanned. |
| POST | `/api/admin/users/:id/unban` | Buka ban akun. |
| GET | `/api/admin/bans` | Daftar akun dibanned dan nomor blacklist. |
| POST | `/api/admin/bans/numbers` | Body: `phone`, `reason`, `days`. Nomor yang diblacklist diabaikan semua bot. |
| DELETE | `/api/admin/bans/numbers/:phone` | Buka nomor dari blacklist. |
| GET | `/api/admin/monitor` | CPU, RAM, event loop lag, riwayat 15 menit, ringkasan bot dan trafik pesan. |
| GET | `/api/countries` | Daftar negara untuk input nomor pairing (kode negara dan jumlah digit). |
| GET | `/api/admin/logic?user=<id>` | Pantau logika: tahap pipeline pesan, jejak keputusan terbaru, daftar command dan modulnya, timer latar, konfigurasi bot, dan pemeriksaan. Tanpa `user` = gabungan semua bot. |
| GET | `/api/admin/bots` | Semua bot + metrik (pesan, command, error, reconnect, diblokir, pesan terakhir). |
| POST | `/api/admin/bots/:id/restart` | Restart bot utama user. |
| POST | `/api/admin/bots/:id/reset-session` | Logout dan hapus sesi WhatsApp user (harus scan ulang). |
| POST | `/api/admin/bots/:id/extra/:phone/stop` | Hentikan satu sesi bot tambahan. |
| POST | `/api/admin/bots/stop-all` | Hentikan semua bot. |
| GET | `/api/admin/sessions` | Semua sesi login aktif. |
| POST | `/api/admin/sessions/revoke` | Body: `id`. Cabut satu sesi login. |
| DELETE | `/api/admin/users/:id` | Hapus user beserta sesi bot-nya. |

## Ekonomi

- Limit harian mengikuti Config (`limitDaily`) dan direset tiap 05:05 WIB.
- Tiap command memotong limit sesuai nilai "Limit" di halaman Command.
- Jika limit habis, sisa kebutuhan dibayar dengan saldo. Harga 1 limit = `balancePerLimit`.
- Command dengan "Level" > 0 hanya bisa dipakai user yang levelnya cukup.
- Setiap command berhasil memberi 10 XP. Syarat naik level: `500 × (level + 1)` XP. Tier: Bronze (0-4), Silver (5-9), Gold (10-19), Platinum (20-39), Diamond (40+).
- Owner tidak dipotong limit dan tidak kena syarat level.
- Premium memakai limit unlimited. Command bertanda premium hanya bisa dipakai pengguna premium atau owner. Pengguna yang pernah premium dan masa berlakunya habis mendapat pesan "expiredpremium".
- Jumlah owner: trial 1, paket aktif 5. Owner di atas batas tidak dianggap owner oleh bot.
- Data disimpan per bot di `data/users/<id>/economy.json`.

## Tombol

- Menu bertipe Button dikirim sebagai tombol native: quick reply, URL, telepon, dan list.
- Tombol quick reply dan baris list mengirim `id` sebagai pesan. Tulis `id` dengan prefix, misalnya `{prefix}menu`, agar bot mengenalinya.
- Jika WhatsApp menolak tombol native, bot mengirim versi teks secara otomatis dan mencatat peringatan di log.

## Owner bot

- `addbalance`, `addlevel`, `addlimit`, `addxp`, dan `resetlimit` mengubah data ekonomi pengguna bot. Sasaran lewat mention, reply, atau nomor. Contoh: `!addbalance @user 5000`.
- `backup` mengirim file JSON berisi config, pesan, menu, override command, dan ekonomi bot ke WhatsApp. Kredensial WhatsApp dan cadangan server tidak ikut.
- `addpremium @user <hari>`, `delpremium @user`, dan `listprem` mengatur premium.
- `join <link>` dan `leave` (di dalam grup) mengatur keanggotaan bot di grup.
- `listgroup` menampilkan daftar grup tempat bot berada.
- `setbot name|prefix|packname|author <nilai>` mengubah pengaturan bot. `setbot autoread|autotyping|anticall on|off` mengatur fitur di bawah.
- `autoread` (bot membaca semua pesan), `autotyping` (status mengetik saat command diproses), dan `anticall` (tolak panggilan masuk) bisa diatur dengan `on` atau `off`.
- `setppbot` mengganti foto profil bot dari gambar yang di-reply atau dikirim dengan caption `!setppbot`.
- `pairing <nomor>` membuat kode pairing untuk nomor WhatsApp tambahan. Setelah nomor itu tertaut, nomor itu menjadi sesi bot tambahan yang memakai config, ekonomi, dan command yang sama dengan bot utama. Maksimal 1 nomor tambahan per user (`MAX_EXTRA` di `server.js`). Sesi tambahan disimpan di `sessions/<uid>/extra/<nomor>` dan dinyalakan lagi saat server restart.
- `clearchat` menghapus chat tempat command dikirim, memakai pesan command itu sendiri sebagai pesan terakhir (tanpa pencatatan).
- Hanya owner yang bisa memakai command ini.

## Profil

- Command `profile` (alias `me`) menampilkan kartu info: nama, tag, link wa.me, status, limit, saldo, level, tier, XP, dan tanggal pertama tercatat di bot.
- Bisa dipakai untuk diri sendiri atau sasaran lewat mention, reply, atau nomor.
- Status: `Developer` untuk nomor WhatsApp yang menjalankan bot, lalu `Owner`, `Premium`, atau `Free`.
- Jika pengguna punya foto profil WhatsApp yang bisa dilihat, kartu dikirim sebagai gambar dengan kartu sebagai caption. Jika tidak ada foto (privasi atau belum diatur) atau gagal diambil, kartu dikirim sebagai teks.

## Stiker

- `sticker` (alias `s`, `stiker`): kirim gambar atau video dengan caption `!sticker`, atau reply gambar/video dengan `!sticker`. Nama pack dan author mengikuti `packname` dan `author` di Config.
- Video dan stiker animasi maksimal 10 detik. Hasil dibatasi 1 MB agar bisa dikirim WhatsApp.
- `toimg`: reply stiker untuk mengubahnya jadi gambar (stiker animasi jadi video).
- `autosticker on|off` (khusus admin grup): gambar dan video yang dikirim di grup langsung jadi stiker tanpa perlu perintah. Pesan dengan caption berawalan prefix dilewati. Disimpan di `autostickerGroups`.
- Gambar diproses dengan `sharp`. Video dan stiker animasi butuh `ffmpeg` terpasang di server. Tanpa ffmpeg, stiker gambar tetap berjalan.
- Kode: `sticker.js`.

## Sewa grup

- `addsewa [link|ID grup] <durasi>` (owner): tambah masa sewa grup. Target bisa link undangan (`https://chat.whatsapp.com/...`), ID grup (`...@g.us`), atau grup tempat command dikirim. Durasi: `30` atau `30d` (hari), `12h` (jam), `45m` (menit), `90s` (detik), maksimal 3650 hari. Perpanjangan menambah dari sisa masa sewa yang ada.
- `delsewa <id grup | link grup>` (owner): hapus masa sewa grup. Tanpa id grup, bot membalas "Kirim .delsewa id_group".
- Saat masa sewa habis, bot mengirim pesan "sewa habis" (teks `sewaEnd` di halaman Mess), lalu keluar dari grup otomatis (dicek tiap 60 detik). Tidak berlaku bila pengaturan wajib sewa (`sewaRequired`) dimatikan. Untuk masuk lagi setelah diperpanjang, owner memakai `join <link>`.
- `ceksewa`: cek masa sewa grup (balasan: `[ CEK SEWA ]`, ID grup, dan tanggal Expired). Bisa dipakai semua pengguna di dalam grup.
- Command kategori grup hanya bisa dipakai di grup yang masa sewanya aktif. Owner tetap bisa. Matikan dengan `sewaRequired: false` di pengaturan bot.
- Pengingat dikirim saat sisa kurang dari 24 jam (`sewaReminder`). Pemberitahuan habis dikirim sekali saat masa sewa berakhir (`sewaEnd`, dengan `{ownerList}`).
- Pengecekan berjalan tiap 10 menit saat bot terhubung. Data disimpan di `users/<id>/sewa.json`.
- Kode: `sewa.js`.

## Admin grup

- Command: `kick`, `add`, `promote`, `demote`, `open`, `close`, `hidetag`, `tagall`, `linkgroup`, `setname`, `setdesc`, dan `groupinfo`.
- Bot harus menjadi admin grup. Kalau tidak, bot membalas pesan "BotAdmin".
- Sasaran `kick`, `promote`, dan `demote` bisa lewat mention, reply pesan, atau nomor di argumen. `add` memakai nomor.
- Bot tidak akan mengeluarkan dirinya sendiri.
- Kalau nomor di argumen tidak lengkap atau sasaran tidak ada, bot membalas dengan contoh pemakaian.

## Fitur grup

- `mulaiabsen` (admin): bot men-tag seluruh anggota grup dan membuka sesi absen. Bila dijalankan lagi, seluruh anggota di-tag ulang dan daftar kehadiran dimulai dari awal. Tidak ada perintah untuk mengakhiri sesi.
- `absen`: anggota mencatat kehadiran setelah `mulaiabsen`. Bot membalas konfirmasi singkat tanpa daftar. Tidak wajib ada yang absen. Bila sesi belum dimulai, bot meminta admin menjalankan `mulaiabsen`.
- `welcome on|off` (admin): pesan welcome dan goodbye saat anggota masuk/keluar. Teks bawaan dari halaman Mess (`welcomeText`, `leftText`).
- `setwelcome <teks>` (admin): teks welcome khusus grup, variabel `{user}` dan `{group}`. `setwelcome reset` kembali ke bawaan.
- `antilink on|off` (admin): hapus pesan berisi link undangan grup WhatsApp dari non-admin. Bot harus admin grup.
- `warn @user [alasan]` (admin): beri peringatan, 3 warn = dikeluarkan (bot harus admin). `warn list` dan `warn reset @user`. Admin grup tidak bisa di-warn.
- Data di `users/<id>/groups.json`. Kode: `groupfeatures.js`. Semua fitur ikut mati kalau command-nya dinonaktifkan di halaman Command.

## AFK

- `afk <alasan>` (di grup): tandai diri AFK. Bot membalas `<nama> Afk` dan alasannya.
- Saat orang itu kirim pesan lagi di grup yang sama, AFK dicabut dan bot membalas `@user telah kembali dari afk selama <lama>`.
- Kalau ada yang mention atau reply orang yang sedang AFK, bot memberi tahu sejak kapan dan alasannya (jeda 20 detik per orang agar tidak spam).
- AFK berlaku per grup. Data di `users/<id>/afk.json`. Kode: `afk.js`. Nonaktifkan command `afk` di halaman Command untuk mematikan semuanya.

## Ping

- Command `ping` (alias `speed`) membalas "pong", lalu pesan itu diedit menjadi statistik runtime: Alloc, RSS, Sys, HeapInUse, HeapIdle, NumGC, Handles, dan waktu respons.
- Angka diambil dari Node.js: `Alloc` dan `HeapInUse` dari heap yang terpakai, `Sys` dari heap total ditambah memori eksternal, `NumGC` dihitung dari event GC sejak bot berjalan, dan `Handles` dari jumlah handle aktif. Artinya tidak sama persis dengan statistik Go.

## Admin

- Halaman admin: `https://ayasoft.my.id/admin.html`. Hanya bisa dibuka oleh akun dengan role `admin`.
- Jadikan akun admin lewat terminal di server (belum ada cara lewat web untuk user pertama):

```bash
node admin.js promote email@kamu.com
node admin.js list
node admin.js activate user@email.com 30 telegram   # whatsapp (default) | telegram | discord
node admin.js demote user@email.com
```

## Halaman admin

Menu: Ringkasan, Monitoring (realtime), Pengguna, Ekonomi bot, Bot & Log, Ban & Blacklist, Sesi login, Sistem & Backup, Log aktivitas.

- Ban akun disimpan di `DATA_DIR/bans.json` (akun dan nomor). Ban sementara kedaluwarsa otomatis. Bot milik akun yang dibanned tidak dinyalakan lagi saat server restart.
- Metrik bot (pesan, command, error, reconnect) berada di memori dan reset saat server restart.
- Lewat terminal: `node admin.js ban email@x.com 7 spam` dan `node admin.js unban email@x.com`.

## Catatan

- Halaman aplikasi (`dashboard`, `config`, `mess`, dan lainnya) dialihkan ke `login.html` jika belum login.
- Baileys memakai WhatsApp Web secara tidak resmi. Akun bisa dibatasi atau diblokir bila dipakai untuk spam.
- Belum ada fitur lupa kata sandi. Fitur ini butuh layanan kirim email.

## Setup admin tanpa console

Kalau tidak bisa menjalankan `admin.js` di console panel:

1. Daftar akun di `register.html`.
2. Buat file `admin-setup.txt` di folder data (`ayasoft-data`), isinya hanya email akun tersebut.
3. Restart server. Akun itu jadi admin, dan file `admin-setup.txt` dihapus otomatis.
4. Kalau email belum terdaftar, console menampilkan peringatan dan file dibiarkan.

## Command dari nomor bot sendiri

- Command bisa dikirim dari nomor bot di chat mana pun, termasuk grup dan chat pribadi.
- Pesan dari nomor bot diperlakukan sebagai owner.
- Balasan bot sendiri tidak diproses lagi sebagai command, supaya tidak terjadi loop.

Log console mencatat setiap command yang diterima, termasuk alasan kalau command diabaikan (tidak dikenal, nonaktif, atau dari nomor bot di chat lain).

## Command yang belum punya logika

Command di menu yang belum dibuat logikanya dibalas "Command ... belum tersedia di bot ini." Daftar command yang sudah jalan ada di `IMPLEMENTED` di `handler.js`.

## Foto profil di dashboard

Kalau user belum upload foto, avatar di semua halaman memakai inisial nama (dua kata: huruf pertama tiap kata, satu kata: dua huruf pertama) dengan warna tetap per nama. Kode di `profile.js` (dipakai semua halaman aplikasi). Nama dan email di popover profil juga diisi dari akun yang login. Foto yang diupload di halaman Setting tetap tampil di semua halaman.

## Foto profil di `.me`

Kalau foto profil WhatsApp tidak bisa diambil (privat atau belum diatur), kartu dikirim dengan foto bawaan `assets/default-avatar.jpg`. Foto bawaan bisa diganti dengan file lain bernama sama.

Nama orang lain di kartu `.me` diambil dari nama WhatsApp yang pernah terlihat saat mengirim pesan ke bot ini. Kalau belum pernah, namanya ditulis "Tidak diketahui", tanpa menampilkan nomor di bagian Name.


## Bantuan command (`--help`)

- Tambahkan `--help` setelah command mana pun untuk melihat bantuannya, contoh: `.toimg --help`.
- Balasan berisi deskripsi, penggunaan, contoh, aliases, dan flags. Formatnya sama untuk seluruh command.
- `--help` tidak memotong limit dan tidak terkena cooldown. Command yang dinonaktifkan tidak menampilkan bantuan.
- Deskripsi dan aliases mengikuti pengaturan di halaman Command. Penggunaan dan contoh ada di `commandhelp.js` (tabel `HELP`, satu baris per command). Isi `flags` di entri `HELP` bila suatu command memiliki flag.
- Command yang belum punya logika tetap menampilkan bantuan, ditambah catatan bahwa command tersebut belum tersedia.

## Menu developer di halaman admin

Empat menu di bagian "Developer" pada menu samping `admin.html` (khusus admin, data dari `devmonitor.js`):

| Menu | Isi | Endpoint |
|---|---|---|
| Log server | Log gabungan server dan semua bot (500 baris terakhir di memori, hilang saat restart). Filter level (Warn+, Error), sumber, pencarian, mode Live (3 detik), dan hapus log. Error yang menghentikan proses juga tercatat. | `GET /api/admin/serverlog`, `POST /api/admin/serverlog/clear` |
| Analitik command | Statistik command gabungan semua bot untuk 24 jam, 7, 30, atau 90 hari: total, pengguna unik, porsi grup, grafik harian dan per jam (WIB), command terpopuler, kategori, pengguna dan bot teraktif. | `GET /api/admin/cmdstats?days=7` |
| Sewa grup | Semua sewa grup di semua bot dengan status Aktif, Segera habis (< 24 jam), atau Habis, plus pencarian dan filter. | `GET /api/admin/sewa` |
| Diagnostik & HTTP | Pemeriksaan kesehatan (Node, folder data, ffmpeg, sharp, ruang disk, cadangan terakhir, cookie aman), metrik request API (jumlah, latensi rata-rata, p95, p99, 4xx/5xx, endpoint tersibuk, request lambat, error 5xx), penyimpanan per bot, versi dependensi, dan variabel lingkungan. | `GET /api/admin/diagnostics`, `GET /api/admin/http` |

Catatan: metrik HTTP dihitung sejak server menyala dan tidak menghitung SSE (`/events`) maupun polling log server.

## Menu bertipe Image

- Gambar menu diambil otomatis dari foto profil akun (diunggah di halaman Setting), jadi tidak perlu mengisi URL gambar. Teks menu menjadi caption.
- Urutan sumber gambar: foto profil akun, lalu URL lama (bila pernah diisi sebelumnya), lalu foto bawaan bot.
- Tombol bertipe Button dengan header gambar masih memakai URL gambar sendiri.

## Bot Telegram dan Discord

Selain WhatsApp, tiap user bisa menjalankan bot Telegram dan Discord dari halaman **Config** (kartu "Telegram & Discord"). Tanpa library tambahan: Telegram memakai long polling lewat `fetch`, Discord memakai Gateway lewat `WebSocket` bawaan **Node.js 22+**.

- Kode ada di `backend/multibot/` (`telegram.js`, `discord.js`, `core.js`, `store.js`, `index.js`, `routes.js`).
- Token disimpan terenkripsi (AES-256-GCM) di `DATA_DIR/users/<id>/multibot.json`; kuncinya di `DATA_DIR/multibot.key`. Token tidak pernah dikirim balik ke browser.
- Command berlaku di kedua platform dan mengikuti prefix/nama bot di Config: menu, ping, id, profile, calc, pilih, dice, balance, daily, transfer, leaderboard, slot, coinflip, moderasi grup (antilink, antispam, welcome, kick, ban, unban, warn, del), dan toko (katalog, order, konfirmasi, tolak, addproduk, setkirim, setpay).
- Balance, level, dan XP memakai `economy.js` yang sama dengan bot WhatsApp, dengan kunci `tg:<id>` dan `dc:<id>`.
- Bot berhenti otomatis saat paket user habis atau di-ban, dan menyala lagi setelah server restart bila sebelumnya aktif.
- Discord: aktifkan **Message Content Intent** (wajib) di Developer Portal; **Server Members Intent** hanya untuk welcome.

| Metode | Path | Keterangan |
|---|---|---|
| GET | `/api/platforms` | Status Telegram dan Discord (tanpa token). |
| PUT, DELETE | `/api/platforms/:p/token` | Simpan atau hapus token (`telegram` / `discord`). |
| PUT | `/api/platforms/:p/owners` | Body: `owners` (daftar ID angka, maks. 5). |
| PUT | `/api/platforms/discord/options` | Body: `memberIntent`. |
| POST | `/api/platforms/:p/start`, `/stop` | Nyalakan atau matikan bot. |
