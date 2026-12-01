// Cloudflare Tunnel otomatis untuk panel Pterodactyl (tanpa root).
// Aktif hanya bila env CF_TUNNEL_TOKEN diisi. Tidak perlu buka port.
const fs = require("fs");
const path = require("path");
const https = require("https");
const { spawn } = require("child_process");

const TOKEN = process.env.CF_TUNNEL_TOKEN;
if (TOKEN) {
  const arch = process.arch === "arm64" ? "arm64" : "amd64";
  const bin = path.join(__dirname, "..", "cloudflared");
  const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${arch}`;

  const download = (u, dest, cb, hops = 0) => {
    https.get(u, { headers: { "User-Agent": "ayasoft" } }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && hops < 5) {
        res.resume();
        return download(res.headers.location, dest, cb, hops + 1);
      }
      if (res.statusCode !== 200) return cb(new Error("HTTP " + res.statusCode));
      const tmp = dest + ".tmp";
      const f = fs.createWriteStream(tmp);
      res.pipe(f);
      f.on("finish", () => f.close(() => { fs.renameSync(tmp, dest); fs.chmodSync(dest, 0o755); cb(); }));
      f.on("error", cb);
    }).on("error", cb);
  };

  const run = () => {
    console.log("[Tunnel] Menjalankan Cloudflare Tunnel...");
    const p = spawn(bin, ["tunnel", "--no-autoupdate", "run", "--token", TOKEN], { stdio: "inherit" });
    p.on("exit", (code) => { console.warn(`[Tunnel] berhenti (kode ${code}), coba lagi 10 detik`); setTimeout(run, 10000); });
  };

  if (fs.existsSync(bin)) run();
  else {
    console.log("[Tunnel] Mengunduh cloudflared...");
    download(url, bin, (err) => err ? console.warn("[Tunnel] Gagal unduh: " + err.message) : run());
  }
}
