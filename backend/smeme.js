// Perintah smeme: buat stiker meme dari gambar atau stiker yang di-reply, dengan teks besar bergaya meme.
// Pakai "atas|bawah" untuk dua bagian teks. Tanpa "|", teks ditaruh di bawah.
// Gambar diproses dengan sharp (sudah ada di proyek), tanpa ffmpeg.
const ACTIONS = new Set(["smeme"]);
const SIZE = 512;
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const MAX_TEXT = 120;
const logger = { level: "silent", trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {}, child() { return logger; } };

function unwrap(msg) {
  return msg?.ephemeralMessage?.message || msg?.viewOnceMessage?.message ||
    msg?.viewOnceMessageV2?.message || msg?.viewOnceMessageV2Extension?.message || msg || {};
}

// Gambar atau stiker dari pesan itu sendiri, atau dari pesan yang di-reply.
function imageOf(msg) {
  const m = unwrap(msg);
  if (m.imageMessage) return { node: m.imageMessage, message: m };
  if (m.stickerMessage && !m.stickerMessage.isAnimated) return { node: m.stickerMessage, message: m };
  return null;
}

function sourceOf(m, jid) {
  const own = imageOf(m.message);
  if (own) return { key: m.key, message: unwrap(m.message), node: own.node };
  const root = unwrap(m.message);
  const ctx = root.extendedTextMessage?.contextInfo || root.contextInfo;
  const quoted = ctx?.quotedMessage ? unwrap(ctx.quotedMessage) : null;
  const found = quoted && imageOf(quoted);
  if (found) {
    return {
      key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false },
      message: quoted,
      node: found.node,
    };
  }
  return null;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Pecah teks menjadi baris dengan lebar maksimal kira-kira max karakter.
function wrap(text, max = 14) {
  const words = text.trim().split(/\s+/);
  const out = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) { out.push(cur); cur = w; } else { cur = next; }
  }
  if (cur) out.push(cur);
  return out;
}

// Susun SVG teks: putih dengan garis tepi hitam, huruf besar, atas dan bawah.
function overlaySvg(top, bottom) {
  const topLines = top ? wrap(top.toUpperCase()) : [];
  const botLines = bottom ? wrap(bottom.toUpperCase()) : [];
  const all = [...topLines, ...botLines];
  const longest = Math.max(...all.map((l) => l.length));
  const tallest = Math.max(topLines.length, botLines.length, 1);
  const fsWidth = Math.floor(470 / (longest * 0.62));
  const fsHeight = Math.floor(200 / (tallest * 1.15));
  const fs = Math.max(22, Math.min(72, fsWidth, fsHeight));
  const lh = fs * 1.15;
  const stroke = Math.max(3, Math.round(fs / 7));

  const rows = [];
  topLines.forEach((line, i) => rows.push({ line, y: 14 + fs + i * lh }));
  botLines.forEach((line, i) => rows.push({ line, y: SIZE - 14 - (botLines.length - 1 - i) * lh }));

  const text = rows.map((r) => `<text x="256" y="${r.y.toFixed(1)}">${esc(r.line)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
<style>text{font-family:'Open Sans','DejaVu Sans',Arial,sans-serif;font-weight:800;font-size:${fs}px;text-anchor:middle;stroke-linejoin:round}
.s{fill:#000;stroke:#000;stroke-width:${stroke}}.f{fill:#fff}</style>
<g class="s">${text}</g><g class="f">${text}</g></svg>`;
}

async function render(buf, top, bottom) {
  const sharp = require("sharp");
  const base = await sharp(buf)
    .rotate()
    .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return sharp(base)
    .composite([{ input: Buffer.from(overlaySvg(top, bottom)), top: 0, left: 0 }])
    .webp({ quality: 85 })
    .toBuffer();
}

async function run({ sock, jid, m, args, say }) {
  const raw = (args || []).join(" ").trim();
  if (!raw) return say("Tulis teksnya. Contoh: .smeme halo|dunia atau .smeme kucing (dengan reply gambar).");
  if (raw.length > MAX_TEXT) return say(`Teks terlalu panjang. Maksimal ${MAX_TEXT} karakter.`);

  const src = sourceOf(m, jid);
  if (!src) return say("Reply gambar atau stiker dengan perintah ini.");
  if (Number(src.node.fileLength || 0) > MAX_INPUT_BYTES) return say("Ukuran gambar terlalu besar. Maksimal 5 MB.");

  const [top, bottom] = raw.includes("|")
    ? raw.split("|").map((s) => s.trim())
    : ["", raw];

  let buf;
  try {
    const { downloadMediaMessage } = require("@whiskeysockets/baileys");
    buf = await downloadMediaMessage({ key: src.key, message: src.message }, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
  } catch (err) {
    return say("Gambar tidak bisa diunduh. Coba kirim ulang.");
  }

  let webp;
  try {
    webp = await render(buf, top, bottom);
  } catch (err) {
    return say("Gambar gagal diproses. Pastikan yang di-reply gambar atau stiker biasa.");
  }
  return sock.sendMessage(jid, { sticker: webp }, { quoted: m });
}

module.exports = { ACTIONS, run, _overlaySvg: overlaySvg, _render: render };
