// Tools media lokal dengan ffmpeg (harus terpasang di server): blur (gambar), enhance (gambar),
// dan bass (audio). Media diambil dari pesan itu sendiri atau dari pesan yang di-reply.
// Tidak menyimpan data. File sementara dibuat di folder temp lalu dihapus.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const ACTIONS = new Set(["blur", "enhance", "bass"]);
const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 60 * 1000;
const logger = { level: "silent", trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {}, child() { return logger; } };

// ---------- ffmpeg ----------
function ffmpeg(args, inputBuf, inExt, outExt) {
  return new Promise((resolve, reject) => {
    const dir = os.tmpdir();
    const id = crypto.randomBytes(6).toString("hex");
    const inFile = path.join(dir, `aya-in-${id}.${inExt}`);
    const outFile = path.join(dir, `aya-out-${id}.${outExt}`);
    const cleanup = () => { fs.rm(inFile, { force: true }, () => {}); fs.rm(outFile, { force: true }, () => {}); };
    fs.writeFileSync(inFile, inputBuf);
    const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", inFile, ...args, outFile], {
      stdio: ["ignore", "ignore", "pipe"],
    });
    let err = "";
    p.stderr.on("data", (d) => { err += d; });
    const timer = setTimeout(() => { p.kill("SIGKILL"); }, TIMEOUT_MS);
    p.on("error", (e) => { clearTimeout(timer); cleanup(); reject(e.code === "ENOENT" ? new Error("FFMPEG_MISSING") : e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) { cleanup(); return reject(new Error(`ffmpeg gagal (${code}): ${err.slice(-200)}`)); }
      try {
        const out = fs.readFileSync(outFile);
        cleanup();
        resolve(out);
      } catch (e) { cleanup(); reject(e); }
    });
  });
}

// Filter untuk setiap command. Gambar memakai ffmpeg untuk satu frame.
const PROCESS = {
  blur: { kind: "image", inExt: "jpg", outExt: "jpg", args: ["-vf", "gblur=sigma=8", "-frames:v", "1", "-q:v", "3"] },
  enhance: {
    kind: "image", inExt: "jpg", outExt: "jpg",
    args: [
      "-vf",
      "scale='min(2048,iw*2)':-2:flags=lanczos,unsharp=5:5:1.0:5:5:0.0,eq=contrast=1.08:saturation=1.1",
      "-frames:v", "1", "-q:v", "2",
    ],
  },
  bass: { kind: "audio", inExt: "ogg", outExt: "mp3", args: ["-af", "bass=g=10", "-c:a", "libmp3lame", "-b:a", "128k"] },
};

// Ambil pesan media: dari pesan itu sendiri atau dari pesan yang di-reply.
function mediaSourceOf(m, jid, kind) {
  const nodeKey = kind === "image" ? "imageMessage" : "audioMessage";
  const own = m.message?.[nodeKey] ? { key: m.key, message: m.message } : null;
  if (own) return own;
  const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.audioMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  if (quoted?.[nodeKey]) {
    return {
      key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false },
      message: quoted,
    };
  }
  return null;
}

async function run({ sock, jid, m, name, say }) {
  const spec = PROCESS[name];
  const src = mediaSourceOf(m, jid, spec.kind);
  if (!src) {
    const what = spec.kind === "image" ? "gambar" : "audio";
    return say(`Kirim atau reply ${what} dengan perintah ini.`);
  }
  const node = src.message[spec.kind === "image" ? "imageMessage" : "audioMessage"];
  if (Number(node.fileLength || 0) > MAX_BYTES) return say("Ukuran file terlalu besar. Maksimal 10 MB.");

  let buf;
  try {
    const { downloadMediaMessage } = require("@whiskeysockets/baileys");
    buf = await downloadMediaMessage(src, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
  } catch (err) {
    return say("Media tidak bisa diunduh. Coba kirim ulang.");
  }

  let out;
  try {
    out = await ffmpeg(spec.args, buf, spec.inExt, spec.outExt);
  } catch (err) {
    if (err.message === "FFMPEG_MISSING") return say("Fitur ini butuh ffmpeg yang terpasang di server.");
    return say(`Gagal memproses: ${err.message}`);
  }

  if (spec.kind === "image") return sock.sendMessage(jid, { image: out }, { quoted: m });
  return sock.sendMessage(jid, { audio: out, mimetype: "audio/mpeg" }, { quoted: m });
}

module.exports = { ACTIONS, run, _ffmpeg: ffmpeg, _PROCESS: PROCESS };
