// Daftar negara untuk input nomor WhatsApp (pairing).
// dial : kode negara tanpa "+".
// min/max : jumlah digit nomor nasional, tanpa kode negara dan tanpa "0" di depan.
// Rentang digit adalah perkiraan umum. Bila nomor dari negara yang tidak ada di daftar,
// backend tetap menerima nomor 8-15 digit.
const COUNTRIES = [
  { iso: "ID", name: "Indonesia", dial: "62", min: 8, max: 12 },
  { iso: "MY", name: "Malaysia", dial: "60", min: 7, max: 10 },
  { iso: "SG", name: "Singapura", dial: "65", min: 8, max: 8 },
  { iso: "TH", name: "Thailand", dial: "66", min: 8, max: 9 },
  { iso: "PH", name: "Filipina", dial: "63", min: 9, max: 10 },
  { iso: "VN", name: "Vietnam", dial: "84", min: 9, max: 10 },
  { iso: "IN", name: "India", dial: "91", min: 10, max: 10 },
  { iso: "PK", name: "Pakistan", dial: "92", min: 10, max: 10 },
  { iso: "BD", name: "Bangladesh", dial: "880", min: 9, max: 10 },
  { iso: "CN", name: "Tiongkok", dial: "86", min: 11, max: 11 },
  { iso: "HK", name: "Hong Kong", dial: "852", min: 8, max: 8 },
  { iso: "TW", name: "Taiwan", dial: "886", min: 9, max: 9 },
  { iso: "JP", name: "Jepang", dial: "81", min: 9, max: 10 },
  { iso: "KR", name: "Korea Selatan", dial: "82", min: 9, max: 10 },
  { iso: "AU", name: "Australia", dial: "61", min: 9, max: 9 },
  { iso: "NZ", name: "Selandia Baru", dial: "64", min: 8, max: 9 },
  { iso: "SA", name: "Arab Saudi", dial: "966", min: 9, max: 9 },
  { iso: "AE", name: "Uni Emirat Arab", dial: "971", min: 9, max: 9 },
  { iso: "TR", name: "Turki", dial: "90", min: 10, max: 10 },
  { iso: "EG", name: "Mesir", dial: "20", min: 9, max: 10 },
  { iso: "NG", name: "Nigeria", dial: "234", min: 10, max: 10 },
  { iso: "ZA", name: "Afrika Selatan", dial: "27", min: 9, max: 9 },
  { iso: "KE", name: "Kenya", dial: "254", min: 9, max: 9 },
  { iso: "US", name: "Amerika Serikat", dial: "1", min: 10, max: 10 },
  { iso: "CA", name: "Kanada", dial: "1", min: 10, max: 10 },
  { iso: "MX", name: "Meksiko", dial: "52", min: 10, max: 10 },
  { iso: "BR", name: "Brasil", dial: "55", min: 10, max: 11 },
  { iso: "AR", name: "Argentina", dial: "54", min: 10, max: 11 },
  { iso: "GB", name: "Inggris", dial: "44", min: 10, max: 10 },
  { iso: "IE", name: "Irlandia", dial: "353", min: 9, max: 9 },
  { iso: "DE", name: "Jerman", dial: "49", min: 10, max: 11 },
  { iso: "FR", name: "Prancis", dial: "33", min: 9, max: 9 },
  { iso: "ES", name: "Spanyol", dial: "34", min: 9, max: 9 },
  { iso: "IT", name: "Italia", dial: "39", min: 9, max: 10 },
  { iso: "PT", name: "Portugal", dial: "351", min: 9, max: 9 },
  { iso: "NL", name: "Belanda", dial: "31", min: 9, max: 9 },
  { iso: "BE", name: "Belgia", dial: "32", min: 8, max: 9 },
  { iso: "RU", name: "Rusia", dial: "7", min: 10, max: 10 },
  { iso: "UA", name: "Ukraina", dial: "380", min: 9, max: 9 },
  { iso: "PL", name: "Polandia", dial: "48", min: 9, max: 9 },
];

// Hasil: { ok: true, phone } atau { ok: false, error }.
// Menerima nomor dengan kode negara (mis. 6281234567890). Awalan "0" lama (08xx) diubah ke 62.
function checkPhone(raw) {
  let p = String(raw || "").replace(/\D/g, "");
  if (p.startsWith("0")) p = "62" + p.slice(1);
  const hits = COUNTRIES.filter((c) => p.startsWith(c.dial) && p.length > c.dial.length);
  if (!hits.length) {
    return /^\d{8,15}$/.test(p) ? { ok: true, phone: p } : { ok: false, error: "Nomor HP tidak valid. Pilih kode negara lalu isi nomornya." };
  }
  // Kode yang lebih panjang lebih spesifik (mis. 880 sebelum 8).
  hits.sort((a, b) => b.dial.length - a.dial.length);
  for (const c of hits) {
    const national = p.length - c.dial.length;
    if (national >= c.min && national <= c.max) return { ok: true, phone: p };
  }
  const c = hits[0];
  const range = c.min === c.max ? `${c.min} digit` : `${c.min}-${c.max} digit`;
  return { ok: false, error: `Nomor ${c.name} harus ${range} setelah kode +${c.dial}.` };
}

module.exports = { COUNTRIES, checkPhone };
