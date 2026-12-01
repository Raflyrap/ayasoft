// Lokasi data. Simpan di luar folder kode agar tidak hilang saat kode diganti atau di-deploy ulang.
// Atur lewat environment variable, misalnya:
//   DATA_DIR=/var/lib/ayasoft/data BACKUP_DIR=/var/backups/ayasoft node server.js
const fs = require("fs");
const path = require("path");

// Tanpa variabel, data disimpan di "ayasoft-data" di root project (sejajar dengan folder backend).
// Upload ulang kode hanya menimpa folder backend/ dan file lain di root, jadi folder ini tetap aman.
// Di panel hosting, root project adalah /home/container, yaitu folder yang biasanya disimpan saat restart.
const CODE_ROOT = path.resolve(__dirname, "..");
const DEFAULT_DATA = path.join(CODE_ROOT, "ayasoft-data");
const DEFAULT_BACKUP = path.join(CODE_ROOT, "ayasoft-backups");
const OLD_DATA = path.join(__dirname, "data");


// Aturan sewa untuk command grup. Dimatikan secara global: command grup bisa dipakai di grup mana pun.
// Nyalakan lagi dengan GROUP_SEWA_ENFORCED=1 bila suatu saat diperlukan.
const GROUP_SEWA_ENFORCED = process.env.GROUP_SEWA_ENFORCED === "1";

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : DEFAULT_DATA;
const SESSIONS_DIR = path.join(DATA_DIR, "sessions");
const BACKUP_DIR = process.env.BACKUP_DIR ? path.resolve(process.env.BACKUP_DIR) : DEFAULT_BACKUP;

// Pindahkan data lama (backend/data) ke lokasi baru satu kali, bila lokasi baru belum ada.
if (!process.env.DATA_DIR && fs.existsSync(OLD_DATA) && !fs.existsSync(DATA_DIR)) {
  try {
    fs.renameSync(OLD_DATA, DATA_DIR);
    console.log(`[AyaSoft] Data lama dipindahkan ke ${DATA_DIR}`);
  } catch (err) {
    console.warn(`[AyaSoft] Gagal memindahkan data lama: ${err.message}. Pindahkan manual dari ${OLD_DATA} ke ${DATA_DIR}.`);
  }
}

// Peringatan hanya bila data berada di dalam folder backend/, karena folder itu ikut tertimpa saat upload ulang.
const inBackend = (p) => { const r = path.relative(__dirname, p); return r === "" || (!r.startsWith("..") && !path.isAbsolute(r)); };
if (inBackend(DATA_DIR)) {
  console.warn(`[AyaSoft] PERINGATAN: DATA_DIR (${DATA_DIR}) berada di dalam folder kode. Pindahkan ke luar folder kode agar data aman saat upload ulang.`);
}
if (inBackend(BACKUP_DIR)) {
  console.warn(`[AyaSoft] PERINGATAN: BACKUP_DIR (${BACKUP_DIR}) berada di dalam folder kode.`);
}
console.log(`[AyaSoft] Data: ${DATA_DIR}`);

fs.mkdirSync(DATA_DIR, { recursive: true });

// Versi lama menyimpan sesi WhatsApp di backend/sessions. Pindahkan ke DATA_DIR agar ikut tersimpan.
const LEGACY_SESSIONS = path.join(__dirname, "sessions");
if (fs.existsSync(LEGACY_SESSIONS) && !fs.existsSync(SESSIONS_DIR)) {
  fs.renameSync(LEGACY_SESSIONS, SESSIONS_DIR);
}

module.exports = { DATA_DIR, SESSIONS_DIR, BACKUP_DIR, GROUP_SEWA_ENFORCED };
