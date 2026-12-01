// Mode maintenance: admin bisa menyalakan lewat dashboard admin (tab System & backup),
// atau tanpa console dengan membuat file "maintenance.txt" di folder data (isi file = pesan, boleh kosong).
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config");

const JSON_FILE = path.join(DATA_DIR, "maintenance.json");
const TXT_FILE = path.join(DATA_DIR, "maintenance.txt");
const DEFAULT_MSG = "Sistem sedang dalam perawatan. Login dan pendaftaran sementara tidak tersedia. Silakan coba lagi nanti.";

function read() {
  // File maintenance.txt menang: cukup buat file itu untuk menyalakan, hapus untuk mematikan.
  try {
    if (fs.existsSync(TXT_FILE)) {
      const msg = fs.readFileSync(TXT_FILE, "utf8").trim();
      return { on: true, message: msg || DEFAULT_MSG, source: "file" };
    }
  } catch (_) {}
  try {
    const j = JSON.parse(fs.readFileSync(JSON_FILE, "utf8"));
    return { on: !!j.on, message: String(j.message || "").trim() || DEFAULT_MSG, since: j.since || null, source: "admin" };
  } catch (_) {
    return { on: false, message: DEFAULT_MSG, source: "admin" };
  }
}

function set(on, message) {
  const msg = String(message || "").trim().slice(0, 300);
  const data = { on: !!on, message: msg, since: on ? Date.now() : null };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(JSON_FILE, JSON.stringify(data));
  return read();
}

module.exports = { read, set, DEFAULT_MSG };

// Perintah dari Console panel Pterodactyl (kolom "Type a command..."):
//   maintenance on [pesan]   -> nyalakan, pesan opsional
//   maintenance off          -> matikan
//   maintenance              -> lihat status
function attachConsole() {
  if (!process.stdin || process.stdin.destroyed) return;
  let buf = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      const m = line.match(/^maintenance(?:\s+(on|off))?(?:\s+([\s\S]*))?$/i);
      if (!m) continue;
      const cur = read();
      const act = (m[1] || "").toLowerCase();
      if (!act) {
        console.log(`[Maintenance] ${cur.on ? "AKTIF" : "mati"}${cur.on ? " - " + cur.message : ""}`);
      } else if (cur.source === "file") {
        console.log("[Maintenance] Dikunci oleh file maintenance.txt di ayasoft-data. Hapus file itu dulu.");
      } else {
        const r = set(act === "on", m[2]);
        console.log(`[Maintenance] ${r.on ? "AKTIF - " + r.message : "dimatikan"}`);
      }
    }
  });
  process.stdin.on("error", () => {});
}

module.exports.attachConsole = attachConsole;
