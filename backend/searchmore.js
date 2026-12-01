// Command pencarian/info tambahan: jadwalshalat, ipchecker, alquranaudio, lirik.
//  jadwalshalat <kota> [besok|YYYY-MM-DD] : jadwal salat dihitung lokal (rumus astronomi, metode Kemenag RI), tanpa API
//  ipchecker <ip|domain>                  : lokasi dan penyedia (ISP) sebuah alamat IP, lewat ipwho.is
//  alquranaudio <surah> [ayat]            : audio murottal Mishary Alafasy (api.alquran.cloud dan cdn.islamic.network)
//  lirik <judul lagu>                     : tautan pencarian lirik (isi lirik tidak ditampilkan karena hak cipta)
const dns = require("dns").promises;
const net = require("net");

const ACTIONS = new Set(["jadwalshalat", "ipchecker", "alquranaudio", "lirik"]);
const phoneOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const getJson = async (url, ms = 10000) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { "User-Agent": "AyaSoft-Bot/1.0" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};

// ---------- jadwalshalat (hitungan lokal) ----------
// [kota, lintang, bujur, zona waktu (jam dari UTC)]
const CITIES = [
  ["Jakarta", -6.2088, 106.8456, 7], ["Bandung", -6.9175, 107.6191, 7], ["Surabaya", -7.2575, 112.7521, 7], ["Medan", 3.5952, 98.6722, 7],
  ["Semarang", -6.9667, 110.4167, 7], ["Yogyakarta", -7.7956, 110.3695, 7], ["Bekasi", -6.2383, 106.9756, 7], ["Tangerang", -6.1783, 106.6319, 7],
  ["Depok", -6.4025, 106.7942, 7], ["Bogor", -6.5971, 106.8060, 7], ["Palembang", -2.9761, 104.7754, 7], ["Batam", 1.0456, 104.0305, 7],
  ["Pekanbaru", 0.5071, 101.4478, 7], ["Padang", -0.9471, 100.4172, 7], ["Bandar Lampung", -5.4292, 105.2610, 7], ["Pontianak", -0.0263, 109.3425, 7],
  ["Malang", -7.9666, 112.6326, 7], ["Surakarta", -7.5666, 110.8167, 7], ["Banda Aceh", 5.5483, 95.3238, 7], ["Jambi", -1.6101, 103.6131, 7],
  ["Bengkulu", -3.8004, 102.2655, 7], ["Pangkal Pinang", -2.1316, 106.1169, 7], ["Tanjung Pinang", 0.9186, 104.4558, 7], ["Serang", -6.1104, 106.1640, 7],
  ["Cirebon", -6.7320, 108.5523, 7], ["Tasikmalaya", -7.3274, 108.2207, 7], ["Sukabumi", -6.9277, 106.9300, 7], ["Kediri", -7.8480, 112.0178, 7],
  ["Jember", -8.1845, 113.6681, 7], ["Madiun", -7.6298, 111.5239, 7], ["Purwokerto", -7.4242, 109.2302, 7], ["Magelang", -7.4797, 110.2177, 7],
  ["Pekalongan", -6.8886, 109.6753, 7], ["Tegal", -6.8694, 109.1402, 7], ["Karawang", -6.3015, 107.3076, 7], ["Cilegon", -6.0025, 106.0110, 7],
  ["Palangkaraya", -2.2161, 113.9135, 7], ["Pematang Siantar", 2.9595, 99.0687, 7], ["Lhokseumawe", 5.1801, 97.1507, 7],
  ["Makassar", -5.1477, 119.4327, 8], ["Denpasar", -8.6705, 115.2126, 8], ["Banjarmasin", -3.3194, 114.5908, 8], ["Samarinda", -0.5022, 117.1536, 8],
  ["Balikpapan", -1.2379, 116.8529, 8], ["Manado", 1.4748, 124.8421, 8], ["Mataram", -8.5833, 116.1167, 8], ["Kupang", -10.1772, 123.6070, 8],
  ["Palu", -0.9003, 119.8779, 8], ["Kendari", -3.9985, 122.5130, 8], ["Gorontalo", 0.5435, 123.0568, 8], ["Tarakan", 3.3000, 117.6333, 8], ["Mamuju", -2.6747, 118.8886, 8],
  ["Ambon", -3.6954, 128.1814, 9], ["Ternate", 0.7833, 127.3667, 9], ["Jayapura", -2.5337, 140.7181, 9], ["Sorong", -0.8762, 131.2558, 9],
];
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const mod = (a, n) => ((a % n) + n) % n;

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = mod(357.529 + 0.98560028 * D, 360);
  const q = mod(280.459 + 0.98564736 * D, 360);
  const L = mod(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = mod(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))), 360) / 15;
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - RA };
}
const julian = (y, m, d) => { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; };
const fmtHM = (h) => { h = mod(h, 24); let m = Math.round(h * 60); const H = Math.floor(m / 60) % 24; return `${String(H).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

// Metode Kemenag RI: Subuh 20°, Isya 18°, ihtiyat +2 menit, Imsak 10 menit sebelum Subuh.
function prayerTimes(y, m, d, lat, lng, tz) {
  const { decl, eqt } = sunPosition(julian(y, m, d) + 0.5 - tz / 24 + 0.0); // tengah hari lokal
  const dhuhr = 12 + tz - lng / 15 - eqt;
  const t = (angle) => deg(Math.acos(Math.max(-1, Math.min(1, (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat))))))) / 15;
  // Ashar (mazhab Syafi'i): bayangan = panjang benda + bayangan saat zawal, jadi tinggi matahari = arccot(1 + tan|lintang - deklinasi|).
  const asrAlt = deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - decl))))));
  const ca = (Math.sin(rad(asrAlt)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat)));
  const asr = dhuhr + deg(Math.acos(Math.max(-1, Math.min(1, ca)))) / 15;
  const ih = 2 / 60;
  const subuh = dhuhr - t(20) + ih;
  return {
    Imsak: subuh - 10 / 60, Subuh: subuh, Terbit: dhuhr - t(0.833) - ih, Dzuhur: dhuhr + ih, Ashar: asr + ih,
    Maghrib: dhuhr + t(0.833) + ih, Isya: dhuhr + t(18) + ih,
  };
}

function findCity(q) {
  const n = norm(q);
  if (!n) return null;
  return CITIES.find((c) => norm(c[0]) === n) || CITIES.find((c) => norm(c[0]).startsWith(n)) || CITIES.find((c) => norm(c[0]).includes(n)) || null;
}
const zoneLabel = (tz) => ({ 7: "WIB", 8: "WITA", 9: "WIT" }[tz] || `UTC+${tz}`);

// ---------- ipchecker ----------
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const l = ip.toLowerCase();
  return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80");
}

// ---------- alquranaudio ----------
const API = "https://api.alquran.cloud/v1";
let surahCache = null;
async function surahList() {
  if (surahCache) return surahCache;
  const j = await getJson(`${API}/surah`);
  surahCache = j.data;
  return surahCache;
}
// Samakan ejaan: "Al-Faatiha" = "Al-Fatihah", "Yaseen" = "Yasin", "Ar-Rahmaan" = "Rahman".
// Tiap nama punya dua kunci: dengan dan tanpa awalan "al/an/ash/...". Huruf kembar dihapus, "h" akhir dibuang, e->i, o->u.
const fold = (x) => x.replace(/(.)\1+/g, "$1").replace(/h+$/, "").replace(/e/g, "i").replace(/o/g, "u");
const sKeys = (s) => {
  const n = norm(s);
  return [...new Set([fold(n), fold(n.replace(/^(al|an|ash|as|ad|ar|az|at|adh|ath)/, ""))])].filter(Boolean);
};
function findSurah(list, q) {
  if (/^\d{1,3}$/.test(q)) return list.find((s) => s.number === Number(q)) || null;
  const qk = sKeys(q);
  if (!qk.length) return null;
  const withKeys = list.map((s) => ({ s, k: sKeys(s.englishName) }));
  return (withKeys.find((x) => x.k.some((k) => qk.includes(k))) ||
    withKeys.find((x) => x.k.some((k) => qk.some((z) => z.length >= 3 && k.startsWith(z)))) ||
    withKeys.find((x) => x.k.some((k) => qk.some((z) => z.length >= 4 && k.includes(z)))) || {}).s || null;
}

async function run({ sock, jid, m, name, args, say, prefix }) {
  const p = prefix || "!";

  if (name === "lirik") {
    const q = args.join(" ").trim();
    if (!q) return say(`Tulis judul lagu.\nContoh: ${p}lirik judul lagu penyanyi`);
    const enc = encodeURIComponent(q);
    return say(`🎵 *Lirik: ${q}*\n\nUntuk menghormati hak cipta, bot tidak menampilkan isi lirik. Cari di sini:\n• Genius: https://genius.com/search?q=${enc}\n• Google: https://www.google.com/search?q=${enc}+lirik`);
  }

  if (name === "jadwalshalat") {
    if (!args.length) return say(`Tulis nama kota.\nContoh: ${p}jadwalshalat jakarta\nUntuk besok: ${p}jadwalshalat jakarta besok\n\nDaftar kota: ${CITIES.map((c) => c[0]).join(", ")}`);
    let when = "hari ini", rest = [...args];
    const last = rest[rest.length - 1].toLowerCase();
    let dateOverride = null;
    if (last === "besok") { when = "besok"; rest.pop(); }
    else if (/^\d{4}-\d{2}-\d{2}$/.test(last)) { dateOverride = last; rest.pop(); }
    const city = findCity(rest.join(" "));
    if (!city) return say(`Kota "${rest.join(" ")}" belum ada di daftar.\nKota tersedia: ${CITIES.map((c) => c[0]).join(", ")}`);
    const [cname, lat, lng, tz] = city;
    // tanggal lokal kota
    const now = new Date(Date.now() + tz * 3600 * 1000 + (when === "besok" ? 86400000 : 0));
    let [y, mo, d] = dateOverride ? dateOverride.split("-").map(Number) : [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()];
    const chk = new Date(Date.UTC(y, mo - 1, d));
    if (chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) return say("Tanggal tidak valid. Format: YYYY-MM-DD");
    const t = prayerTimes(y, mo, d, lat, lng, tz);
    const label = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "UTC" }).format(chk);
    return say([
      `🕌 *JADWAL SALAT ${cname.toUpperCase()}*`, label, "",
      ...Object.entries(t).map(([k, v]) => `• ${k.padEnd(7)}: ${fmtHM(v)} ${zoneLabel(tz)}`), "",
      "_Dihitung lokal dengan metode Kemenag RI (Subuh 20°, Isya 18°, ihtiyat 2 menit). Selisih 1-2 menit dari jadwal resmi wajar terjadi._",
    ].join("\n"));
  }

  if (name === "ipchecker") {
    const target = args[0];
    if (!target) return say(`Tulis alamat IP atau domain.\nContoh: ${p}ipchecker 8.8.8.8  atau  ${p}ipchecker google.com`);
    let ip = target.replace(/^https?:\/\//i, "").split("/")[0];
    try {
      if (!net.isIP(ip)) {
        if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(ip)) return say("Format tidak dikenali. Tulis IP (IPv4/IPv6) atau nama domain yang valid.");
        ip = (await dns.lookup(ip)).address;
      }
      if (isPrivateIp(ip)) return say(`${ip} adalah alamat privat/lokal, tidak bisa dicek lewat internet.`);
      const j = await getJson(`https://ipwho.is/${encodeURIComponent(ip)}`);
      if (!j.success) return say(`Gagal: ${j.message || "alamat IP tidak ditemukan"}.`);
      return say([
        "*IP CHECKER*", "",
        `• IP        : ${j.ip}${target !== j.ip && target !== ip ? ` (dari ${target})` : ""}`,
        `• Tipe      : ${j.type || "-"}`,
        `• Negara    : ${j.country || "-"} ${j.flag?.emoji || ""}`,
        `• Wilayah   : ${j.region || "-"}`,
        `• Kota      : ${j.city || "-"}`,
        `• Koordinat : ${j.latitude ?? "-"}, ${j.longitude ?? "-"}`,
        `• ISP       : ${j.connection?.isp || "-"}`,
        `• Organisasi: ${j.connection?.org || "-"}`,
        `• ASN       : ${j.connection?.asn ?? "-"}`,
        `• Zona waktu: ${j.timezone?.id || "-"} (UTC${j.timezone?.utc || ""})`,
        "", "_Lokasi IP hanya perkiraan, bukan alamat tepat._",
      ].join("\n"));
    } catch (err) {
      return say(`Gagal mengecek IP: ${err.code === "ENOTFOUND" ? "domain tidak ditemukan" : err.message}`);
    }
  }

  if (name === "alquranaudio") {
    if (!args.length) return say(`Tulis nomor atau nama surah, dan nomor ayat (opsional).\nContoh:\n• ${p}alquranaudio 1 (satu surah penuh)\n• ${p}alquranaudio al-baqarah 255 (satu ayat)`);
    let list;
    try { list = await surahList(); } catch (err) { return say(`Gagal mengambil data Al-Qur'an: ${err.message}`); }
    const lastIsNum = args.length > 1 && /^\d{1,3}$/.test(args[args.length - 1]);
    const ayat = lastIsNum ? Number(args[args.length - 1]) : null;
    const s = findSurah(list, (lastIsNum ? args.slice(0, -1) : args).join(" "));
    if (!s) return say("Surah tidak ditemukan. Tulis nomor surah (1-114) atau namanya, misalnya Al-Fatihah atau Yasin.");
    try {
      if (ayat) {
        if (ayat < 1 || ayat > s.numberOfAyahs) return say(`Surah ${s.englishName} hanya punya ${s.numberOfAyahs} ayat.`);
        const j = await getJson(`${API}/ayah/${s.number}:${ayat}/ar.alafasy`);
        const a = j.data;
        if (!a?.audio) return say("Audio ayat tidak tersedia.");
        await sock.sendMessage(jid, { text: `📖 *${s.name}* (${s.englishName}) ayat ${ayat}\n\n${a.text}` }, { quoted: m });
        return sock.sendMessage(jid, { audio: { url: a.audio }, mimetype: "audio/mpeg" }, { quoted: m });
      }
      const url = `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${s.number}.mp3`;
      let size = 0;
      try { size = Number((await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10000) })).headers.get("content-length")) || 0; } catch (_) { /* lanjut tanpa cek ukuran */ }
      if (size > 25 * 1024 * 1024) return say(`Audio surah ${s.englishName} terlalu besar (${(size / 1048576).toFixed(0)} MB) untuk dikirim lewat chat. Pilih per ayat, contoh: ${p}alquranaudio ${s.number} 1`);
      await say(`🎧 Mengirim audio surah *${s.name}* (${s.englishName}), ${s.numberOfAyahs} ayat. Mohon tunggu...`);
      return sock.sendMessage(jid, { audio: { url }, mimetype: "audio/mpeg" }, { quoted: m });
    } catch (err) {
      return say(`Gagal mengambil audio: ${err.message}`);
    }
  }
}

module.exports = { ACTIONS, run, _internal: { prayerTimes, findCity, fmtHM, isPrivateIp, findSurah } };
