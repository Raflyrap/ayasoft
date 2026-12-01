// Mendaftarkan command grup baru ke defaults.json (dan baris menu bawaan).
// Jalankan sekali di folder backend:   node add-group-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

// [nama, template yang disalin bentuk & aturannya, deskripsi]
const NEW = [
  ["cekabsen",    "absen",    "Lihat daftar anggota yang sudah absen"],
  ["belumabsen",  "absen",    "Lihat daftar anggota yang belum absen"],
  ["deleteabsen", "warn",     "Hapus sesi absen grup (admin)"],
  ["cekwarn",     "absen",    "Cek jumlah warn member"],
  ["listwarn",    "absen",    "Daftar member yang kena warn"],
  ["delwarn",     "warn",     "Kurangi satu warn member (admin)"],
  ["resetwarn",   "warn",     "Reset warn member atau semua (admin)"],
  ["setwarn",     "warn",     "Atur batas warn sebelum dikeluarkan (admin)"],
  ["vote",        "absen",    "Mulai vote atau beri suara di grup"],
  ["pinmsg",      "hidetag",  "Sematkan pesan yang di-reply (admin)"],
  ["unpinmsg",    "hidetag",  "Lepas sematan pesan yang di-reply (admin)"],
  ["totag",       "hidetag",  "Tag semua anggota dengan isi pesan yang di-reply (admin)"],
  ["cekidgroup",  "absen",    "Tampilkan ID dan info grup"],
  ["delwhitelist",  "addwhitelist", "Hapus member dari whitelist antikudeta (admin)"],
  ["listwhitelist", "addwhitelist", "Daftar whitelist antikudeta"],
];

const byName = (n) => d.commands.find((c) => c.name === n);
let added = 0;
for (const [name, tplName, desc] of NEW) {
  const ex = byName(name);
  if (ex) {
    // Command bawaan yang hanya terdaftar untuk platform lain (mis. telegram/discord) tidak dijalankan di WhatsApp: tambahkan whatsapp.
    if (Array.isArray(ex.platforms) && !ex.platforms.includes("whatsapp")) {
      ex.platforms = ["whatsapp", ...ex.platforms];
      added++;
      console.log(`~ ${name}: sudah ada untuk ${ex.platforms.slice(1).join("/")}, platform whatsapp ditambahkan`);
    } else console.log(`- ${name}: sudah ada, dilewati`);
    continue;
  }
  const tpl = byName(tplName) || byName("warn") || d.commands.find((c) => (c.cat || c.category) === "group");
  if (!tpl) throw new Error(`Template untuk ${name} tidak ketemu di defaults.json`);
  const c = JSON.parse(JSON.stringify(tpl));
  c.name = name;
  // Command dicocokkan lewat aliases, jadi nama command sendiri wajib ada di sana.
  c.aliases = [name];
  c.example = "Kirim {prefix}{command}";
  for (const k of ["desc", "description", "usage", "help", "info"]) if (typeof c[k] === "string") c[k] = desc;
  if ("cd" in c && !["vote"].includes(name)) c.cd = Math.min(c.cd || 0, 5);
  if ("limit" in c) c.limit = 0;
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (bentuk dari "${tpl.name}", cons: ${JSON.stringify(c.cons || [])})`);
}

// Baris menu bawaan: disisipkan setelah baris command "warn" (bagian GROUP) kalau belum ada.
if (typeof d.menuText === "string") {
  const lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const idx = lines.findIndex((l) => /\{prefix\}warn\s*$/i.test(l));
  const missing = NEW.map(([n]) => n).filter((n) => !has(n));
  if (idx >= 0 && missing.length) {
    lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`));
    d.menuText = lines.join("\n");
    console.log(`Menu bawaan: +${missing.length} baris`);
  } else if (missing.length) {
    console.log("Menu bawaan: baris {prefix}warn tidak ketemu, tambahkan manual lewat halaman Menu.");
  }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} command baru didaftarkan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
