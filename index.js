// Entry point untuk panel hosting (KiosPanel/Pterodactyl memakai MAIN_FILE index.js).
// Server sebenarnya ada di backend/server.js.
const fs = require("fs");
const path = require("path");

// Muat file .env lokal (jika ada) tanpa dependency tambahan
try {
  const envFile = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
  for (const rawLine of envFile.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = val;
  }
} catch {}

// Token Cloudflare Tunnel: dari env CF_TUNNEL_TOKEN, atau dari file tunnel-token.txt di root project.
if (!process.env.CF_TUNNEL_TOKEN) {
  try {
    const t = fs.readFileSync(path.join(__dirname, "tunnel-token.txt"), "utf8").trim();
    if (t) process.env.CF_TUNNEL_TOKEN = t;
  } catch {}
}
// Lewat tunnel, percayai header proxy. Cookie "Secure" hanya dipasang bila request memang HTTPS
// (terdeteksi dari X-Forwarded-Proto), jadi akses langsung http://IP:PORT tetap bisa login.
if (process.env.CF_TUNNEL_TOKEN) process.env.TRUST_PROXY = process.env.TRUST_PROXY || "1";

require("./backend/server.js");
require("./backend/tunnel.js");
require("./backend/maintenance.js").attachConsole(); // perintah "maintenance on/off" dari Console panel
