// Tools lanjutan: doc2pdf (LibreOffice lokal), translate dan tts (layanan Google tanpa kunci),
// tourl (upload ke catbox.moe), dan removebg (remove.bg, butuh REMOVEBG_API_KEY di environment).
// Layanan luar tidak selalu stabil. Jika gagal, bot memberi tahu, bukan diam.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const ACTIONS = new Set(["doc2pdf", "translate", "tts", "tourl", "removebg"]);
const NET_TIMEOUT = 20000;
const MAX_BYTES = 20 * 1024 * 1024;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const logger = { level: "silent", trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {}, child() { return logger; } };

// ---------- sumber media: pesan itu sendiri atau yang di-reply ----------
const NODE_KEYS = ["imageMessage", "videoMessage", "audioMessage", "documentMessage", "stickerMessage"];
function mediaSourceOf(m, jid, wanted) {
  const keys = wanted || NODE_KEYS;
  const own = keys.find((k) => m.message?.[k]);
  if (own) return { key: m.key, message: m.message, node: m.message[own], nodeKey: own };
  const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.documentMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  const qkey = quoted && keys.find((k) => quoted[k]);
  if (qkey) {
    return {
      key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false },
      message: quoted, node: quoted[qkey], nodeKey: qkey,
    };
  }
  return null;
}

async function downloadOf(sock, src) {
  const { downloadMediaMessage } = require("@whiskeysockets/baileys");
  return downloadMediaMessage(
    { key: src.key, message: src.message }, "buffer", {},
    { logger, reuploadRequest: sock.updateMediaMessage },
  );
}

// Teks dari argumen, atau dari pesan yang di-reply.
function textOf(m, args) {
  const typed = args.join(" ").trim();
  if (typed) return typed;
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  const q = ctx?.quotedMessage;
  return (q?.conversation || q?.extendedTextMessage?.text || "").trim();
}

async function fetchTimeout(url, opts = {}) {
  return fetch(url, { ...opts, signal: AbortSignal.timeout(NET_TIMEOUT), headers: { "User-Agent": UA, ...(opts.headers || {}) } });
}

// ---------- doc2pdf ----------
function libreToPdf(inputBuf, ext) {
  return new Promise((resolve, reject) => {
    const id = crypto.randomBytes(6).toString("hex");
    const dir = path.join(os.tmpdir(), `aya-doc-${id}`);
    const profile = path.join(os.tmpdir(), `aya-lo-${id}`);
    fs.mkdirSync(dir, { recursive: true });
    const inFile = path.join(dir, `in.${ext}`);
    fs.writeFileSync(inFile, inputBuf);
    const cleanup = () => {
      fs.rm(dir, { recursive: true, force: true }, () => {});
      fs.rm(profile, { recursive: true, force: true }, () => {});
    };
    const p = spawn("soffice", [
      `-env:UserInstallation=file://${profile}`, "--headless", "--norestore",
      "--convert-to", "pdf", "--outdir", dir, inFile,
    ], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => { err += d; });
    const timer = setTimeout(() => p.kill("SIGKILL"), 90000);
    p.on("error", (e) => { clearTimeout(timer); cleanup(); reject(e.code === "ENOENT" ? new Error("LIBRE_MISSING") : e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      const outFile = path.join(dir, "in.pdf");
      if (code !== 0 || !fs.existsSync(outFile)) { cleanup(); return reject(new Error(`konversi gagal (${code}) ${err.slice(-150)}`)); }
      const out = fs.readFileSync(outFile);
      cleanup();
      resolve(out);
    });
  });
}

const DOC_EXT = /\.(docx?|odt|rtf|txt|xlsx?|pptx?|odp|ods|csv)$/i;

// ---------- command ----------
async function run({ sock, jid, m, name, args, say }) {
  if (name === "doc2pdf") {
    const src = mediaSourceOf(m, jid, ["documentMessage"]);
    if (!src) return say("Reply dokumen (docx, xlsx, pptx, txt, dll) dengan perintah ini.");
    const fileName = src.node.fileName || "";
    const ext = (fileName.match(DOC_EXT)?.[0] || "").slice(1).toLowerCase() || "docx";
    if (Number(src.node.fileLength || 0) > MAX_BYTES) return say("Dokumen terlalu besar. Maksimal 20 MB.");
    let buf;
    try { buf = await downloadOf(sock, src); } catch { return say("Dokumen tidak bisa diunduh. Coba kirim ulang."); }
    try {
      const pdf = await libreToPdf(buf, ext);
      const base = fileName.replace(/\.[^.]+$/, "") || "dokumen";
      return sock.sendMessage(jid, { document: pdf, mimetype: "application/pdf", fileName: `${base}.pdf` }, { quoted: m });
    } catch (err) {
      if (err.message === "LIBRE_MISSING") return say("Fitur ini butuh LibreOffice (soffice) yang terpasang di server.");
      return say(`Gagal mengubah ke PDF: ${err.message}`);
    }
  }

  if (name === "translate") {
    let to = "id";
    let rest = args;
    if (args[0] && /^[a-z]{2,3}(-[a-z]{2})?$/i.test(args[0])) { to = args[0].toLowerCase(); rest = args.slice(1); }
    const text = textOf(m, rest);
    if (!text) return say("Tulis teks atau reply pesan yang mau diterjemahkan.\nContoh: !translate en Selamat pagi");
    if (text.length > 2000) return say("Teksnya terlalu panjang. Maksimal 2000 karakter.");
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetchTimeout(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const out = (data?.[0] || []).map((seg) => seg?.[0] || "").join("");
      if (!out) throw new Error("hasil kosong");
      return say(`*Terjemahan (${to}):*\n${out}`);
    } catch (err) {
      return say(`Gagal menerjemahkan: ${err.message}`);
    }
  }

  if (name === "tts") {
    const text = textOf(m, args);
    if (!text) return say("Tulis teks atau reply pesan yang mau dibacakan.\nContoh: !tts Halo semua");
    if (text.length > 200) return say("Teksnya terlalu panjang. Maksimal 200 karakter.");
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(text)}`;
      const res = await fetchTimeout(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const audio = Buffer.from(await res.arrayBuffer());
      if (!audio.length) throw new Error("audio kosong");
      return sock.sendMessage(jid, { audio, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
    } catch (err) {
      return say(`Gagal membuat suara: ${err.message}`);
    }
  }

  if (name === "tourl") {
    const src = mediaSourceOf(m, jid, null);
    if (!src) return say("Kirim atau reply file yang mau diupload.");
    const size = Number(src.node.fileLength || 0);
    if (size > MAX_BYTES) return say("File terlalu besar. Maksimal 20 MB.");
    let buf;
    try { buf = await downloadOf(sock, src); } catch { return say("File tidak bisa diunduh. Coba kirim ulang."); }
    try {
      const fileName = src.node.fileName || `file.${(src.node.mimetype || "bin").split("/")[1]?.split(";")[0] || "bin"}`;
      const form = new FormData();
      form.append("reqtype", "fileupload");
      form.append("fileToUpload", new Blob([buf], { type: src.node.mimetype || "application/octet-stream" }), fileName);
      const res = await fetchTimeout("https://catbox.moe/user/api.php", { method: "POST", body: form });
      const link = (await res.text()).trim();
      if (!res.ok || !/^https?:\/\//.test(link)) throw new Error(link.slice(0, 120) || `HTTP ${res.status}`);
      return say(`Link file:\n${link}`);
    } catch (err) {
      return say(`Gagal mengupload: ${err.message}`);
    }
  }

  if (name === "removebg") {
    const key = process.env.REMOVEBG_API_KEY;
    if (!key) return say("Fitur ini belum diatur. Owner perlu mengisi REMOVEBG_API_KEY di environment server.");
    const src = mediaSourceOf(m, jid, ["imageMessage"]);
    if (!src) return say("Kirim atau reply gambar dengan perintah ini.");
    if (Number(src.node.fileLength || 0) > MAX_BYTES) return say("Gambar terlalu besar. Maksimal 20 MB.");
    let buf;
    try { buf = await downloadOf(sock, src); } catch { return say("Gambar tidak bisa diunduh. Coba kirim ulang."); }
    try {
      const form = new FormData();
      form.append("size", "auto");
      form.append("image_file", new Blob([buf], { type: src.node.mimetype || "image/jpeg" }), "image.jpg");
      const res = await fetchTimeout("https://api.remove.bg/v1.0/removebg", { method: "POST", body: form, headers: { "X-Api-Key": key } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const png = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(jid, { image: png, caption: "Background dihapus." }, { quoted: m });
    } catch (err) {
      return say(`Gagal menghapus background: ${err.message}`);
    }
  }
}

module.exports = { ACTIONS, run, _libreToPdf: libreToPdf };
