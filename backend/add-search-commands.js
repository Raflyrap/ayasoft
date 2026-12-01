// Mendaftarkan command pencarian baru ke defaults.json (dan baris menu bawaan).
// Jalankan sekali di folder backend:   node add-sticker-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

// [nama, alias tambahan, deskripsi]
const NEW = [
  ["jadwalshalat", ["jadwalsholat", "shalat"], "Jadwal salat harian per kota (dihitung lokal)"],
  ["ipchecker",    ["ipcheck", "cekip"],       "Cek lokasi dan ISP dari alamat IP atau domain"],
  ["alquranaudio", ["murottal"],               "Audio murottal Al-Qur'an per surah atau ayat"],
  ["lirik",        [],                         "Tautan pencarian lirik lagu"],
];

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
const tpl = byName("infogempa") || d.commands.find((c) => c.cat === "info");
if (!tpl) throw new Error("Template command info tidak ditemukan di defaults.json");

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
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (alias: ${c.aliases.join(", ")}, limit: ${c.limit})`);
}

// Baris menu bawaan: disisipkan setelah baris {prefix}infogempa (bagian INFO).
if (typeof d.menuText === "string") {
  const lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const idx = lines.findIndex((l) => /\{prefix\}infogempa\s*$/i.test(l));
  const missing = NEW.map(([n]) => n).filter((n) => !has(n));
  if (idx >= 0 && missing.length) {
    lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`));
    d.menuText = lines.join("\n");
    console.log(`Menu bawaan: +${missing.length} baris`);
  } else if (missing.length) {
    console.log("Menu bawaan: baris {prefix}infogempa tidak ketemu, tambahkan manual lewat halaman Menu.");
  }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} command baru. ${added ? "Cadangan: defaults.json.bak" : ""}`);
