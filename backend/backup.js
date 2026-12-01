// Cadangan data (users, sesi WhatsApp, data bot, statistik).
// Pemakaian manual: node backup.js
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { DATA_DIR, BACKUP_DIR } = require("./config");

// Simpan cadangan terbaru sebanyak `keep`, hapus yang lebih lama.
function backupNow(keep = 7) {
  if (!fs.existsSync(DATA_DIR)) return null;
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const name = new Date().toISOString().replace(/[:.]/g, "-") + "-" + crypto.randomBytes(2).toString("hex");
  const dest = path.join(BACKUP_DIR, name);
  fs.cpSync(DATA_DIR, dest, { recursive: true });

  const all = fs.readdirSync(BACKUP_DIR).sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) {
    fs.rmSync(path.join(BACKUP_DIR, old), { recursive: true, force: true });
  }
  return dest;
}

module.exports = { backupNow };

if (require.main === module) {
  const dest = backupNow();
  console.log(dest ? `Cadangan dibuat: ${dest}` : "Tidak ada data untuk dicadangkan.");
}
