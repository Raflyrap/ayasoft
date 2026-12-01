// Mendaftarkan command tools baru ke defaults.json (dan baris menu bawaan).
// Jalankan sekali di folder backend:   node add-game-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

// [nama, alias tambahan, deskripsi]
const NEW = [
  ["enc",         [],             "Ubah teks menjadi biner"],
  ["dec",         [],             "Ubah biner kembali menjadi teks"],
  ["ebase64",     ["b64e"],       "Encode teks ke Base64"],
  ["dbase64",     ["b64d"],       "Decode Base64 ke teks"],
  ["ehex",        [],             "Encode teks ke heksadesimal"],
  ["dhex",        [],             "Decode heksadesimal ke teks"],
  ["halah",       [],             "Ganti semua vokal teks menjadi a"],
  ["heleh",       [],             "Ganti semua vokal teks menjadi e"],
  ["hilih",       [],             "Ganti semua vokal teks menjadi i"],
  ["holoh",       [],             "Ganti semua vokal teks menjadi o"],
  ["huluh",       [],             "Ganti semua vokal teks menjadi u"],
  ["readmore",    ["rm"],         "Buat teks dengan baca selengkapnya: readmore awal|tersembunyi"],
  ["font",        [],             "Ubah teks ke berbagai gaya huruf"],
  ["cekplatform", ["platform"],   "Cek perangkat pengirim pesan (Android/iOS/Web/Desktop)"],
];

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
const tpl = byName("translate") || d.commands.find((c) => c.cat === "tools");
if (!tpl) throw new Error("Template command tools tidak ditemukan di defaults.json");

let added = 0;
for (const [name, extra, desc] of NEW) {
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
  const c = JSON.parse(JSON.stringify(tpl));
  c.name = name;
  c.aliases = [name, ...extra.filter((a) => !taken.has(a))];
  c.aliases.forEach((a) => taken.add(a));
  c.desc = desc;
  c.cd = 5;
  c.limit = 0;
  c.active = true;
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (alias: ${c.aliases.join(", ")})`);
}

// Baris menu bawaan: disisipkan setelah baris {prefix}translate (bagian TOOLS).
if (typeof d.menuText === "string") {
  const lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const idx = lines.findIndex((l) => /\{prefix\}translate\s*$/i.test(l));
  const missing = NEW.map(([n]) => n).filter((n) => !has(n));
  if (idx >= 0 && missing.length) {
    lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`));
    d.menuText = lines.join("\n");
    console.log(`Menu bawaan: +${missing.length} baris`);
  } else if (missing.length) {
    console.log("Menu bawaan: baris {prefix}translate tidak ketemu, tambahkan manual lewat halaman Menu.");
  }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} perubahan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
