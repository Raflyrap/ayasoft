// Perintah brat: stiker teks gaya "brat" (latar putih, teks hitam huruf kecil, rata kiri).
// Tidak perlu gambar. Teks langsung ditulis setelah perintah. Hasilnya stiker WebP 512x512.
// Dirender dengan sharp (SVG). Font condensed dipakai bila ada di server, jika tidak pakai cadangan.
const ACTIONS = new Set(["brat"]);
const SIZE = 512;
const PAD = 40;
const BG = "#FFFFFF";
const MAX_TEXT = 140;
const FONT = "'Arial Narrow','Liberation Sans Narrow','DejaVu Sans Condensed',Inter,sans-serif";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Pecah teks per kata agar muat di lebar kotak, dengan lebar baris dihitung dari jumlah karakter.
function wrap(text, maxChars) {
  const out = [];
  for (const para of text.toLowerCase().split(/\n+/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (next.length > maxChars && cur) { out.push(cur); cur = w; } else { cur = next; }
    }
    if (cur) out.push(cur);
    if (!para.trim()) out.push("");
  }
  return out;
}

// Cari ukuran huruf terbesar yang muat di kotak (lebar dan tinggi).
function layout(text) {
  const box = SIZE - PAD * 2;
  let best = null;
  for (let fs = 96; fs >= 24; fs -= 4) {
    const maxChars = Math.floor(box / (fs * 0.5));
    const lines = wrap(text, maxChars);
    const lh = fs * 1.02;
    if (lines.length * lh <= box) { best = { fs, lines, lh }; break; }
  }
  if (!best) {
    const fs = 24;
    best = { fs, lines: wrap(text, Math.floor(box / (fs * 0.5))).slice(0, Math.floor(box / (fs * 1.02))), lh: fs * 1.02 };
  }
  return best;
}

function svg(text) {
  const { fs, lines, lh } = layout(text);
  const totalH = lines.length * lh;
  const top = (SIZE - totalH) / 2 + fs * 0.82;
  const rows = lines.map((line, i) =>
    `<text x="${PAD}" y="${(top + i * lh).toFixed(1)}">${esc(line)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
<style>text{font-family:${FONT};font-weight:700;font-size:${fs}px;fill:#000;letter-spacing:-0.02em}</style>${rows}</svg>`;
}

async function render(text) {
  const sharp = require("sharp");
  return sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: BG } })
    .composite([{ input: Buffer.from(svg(text)), top: 0, left: 0 }])
    .webp({ quality: 90 })
    .toBuffer();
}

async function run({ sock, jid, m, args, say }) {
  const text = (args || []).join(" ").trim();
  if (!text) return say("Tulis teksnya. Contoh: .brat hari ini kita coba fitur baru");
  if (text.length > MAX_TEXT) return say(`Teks terlalu panjang. Maksimal ${MAX_TEXT} karakter.`);

  let webp;
  try {
    webp = await render(text);
  } catch (err) {
    return say("Stiker gagal dibuat. Coba teks lain.");
  }
  return sock.sendMessage(jid, { sticker: webp }, { quoted: m });
}

module.exports = { ACTIONS, run, _render: render, _svg: svg };
