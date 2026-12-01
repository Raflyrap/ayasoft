// Perintah videosuara: ubah video (kiriman sendiri atau yang di-reply) menjadi MP4 H.264 + AAC
// lalu kirim ulang sebagai video dengan suara. Video tanpa audio tetap dikirim (tanpa suara).
// Dipakai ffmpeg lokal lewat helper mediatools. Batas: 15 MB dan 60 detik.
const { _ffmpeg: ffmpeg } = require("./mediatools");

const ACTIONS = new Set(["videosuara"]);
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_SECONDS = 60;
const logger = { level: "silent", trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {}, child() { return logger; } };

// Cari video dari pesan itu sendiri atau dari pesan yang di-reply.
function videoSourceOf(m, jid) {
  const own = m.message?.videoMessage;
  if (own) return { key: m.key, message: m.message, node: own };
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  if (quoted?.videoMessage) {
    return {
      key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false },
      message: quoted,
      node: quoted.videoMessage,
    };
  }
  return null;
}

// H.264 + AAC di wadah MP4 agar bisa diputar di WhatsApp. Lebar dibatasi 720 px.
const FFMPEG_ARGS = [
  "-map", "0:v:0", "-map", "0:a:0?",
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p",
  "-vf", "scale='min(720,iw)':-2",
  "-c:a", "aac", "-b:a", "128k", "-ac", "2",
  "-t", String(MAX_SECONDS),
  "-movflags", "+faststart",
];

async function run({ sock, jid, m, say }) {
  const src = videoSourceOf(m, jid);
  if (!src) return say("Kirim atau reply video dengan perintah ini.");
  if (Number(src.node.fileLength || 0) > MAX_BYTES) return say("Ukuran video terlalu besar. Maksimal 15 MB.");
  if (Number(src.node.seconds || 0) > MAX_SECONDS) return say(`Durasi video terlalu panjang. Maksimal ${MAX_SECONDS} detik.`);

  let buf;
  try {
    const { downloadMediaMessage } = require("@whiskeysockets/baileys");
    buf = await downloadMediaMessage(src, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
  } catch (err) {
    return say("Video tidak bisa diunduh. Coba kirim ulang.");
  }

  const inExt = /webm/i.test(src.node.mimetype || "") ? "webm" : "mp4";
  let out;
  try {
    out = await ffmpeg(FFMPEG_ARGS, buf, inExt, "mp4");
  } catch (err) {
    if (String(err.message) === "FFMPEG_MISSING") return say("Fitur ini belum aktif karena ffmpeg belum terpasang di server.");
    return say("Video gagal diproses. Pastikan formatnya video yang didukung.");
  }

  return sock.sendMessage(jid, { video: out, mimetype: "video/mp4" }, { quoted: m });
}

module.exports = { ACTIONS, run };
