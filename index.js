// Entry point untuk panel hosting (KiosPanel/Pterodactyl memakai MAIN_FILE index.js).
// Server sebenarnya ada di backend/server.js.
const fs = require("fs");
const path = require("path");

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
