// Mendaftarkan command stiker baru ke defaults.json (dan baris menu bawaan).
// Jalankan sekali di folder backend:   node add-sticker-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

// [nama, alias tambahan, deskripsi]
const NEW = [
  ["takesticker",   ["take", "wm"],    "Ganti nama pack dan author stiker yang di-reply"],
  ["stickerwm",     ["swm"],           "Buat stiker dengan nama pack dan author sendiri"],
  ["stickercircle", ["scircle"],       "Buat stiker berbentuk lingkaran"],
  ["stickeraudio",  ["saudio"],        "Audio atau voice note jadi stiker animasi gelombang suara"],
];

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
const tpl = byName("sticker") || d.commands.find((c) => c.cat === "sticker");
if (!tpl) throw new Error("Template command sticker tidak ditemukan di defaults.json");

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

// Baris menu bawaan: disisipkan setelah baris {prefix}sticker (bagian STICKER).
if (typeof d.menuText === "string") {
  const lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const idx = lines.findIndex((l) => /\{prefix\}sticker\s*$/i.test(l));
  const missing = NEW.map(([n]) => n).filter((n) => !has(n));
  if (idx >= 0 && missing.length) {
    lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`));
    d.menuText = lines.join("\n");
    console.log(`Menu bawaan: +${missing.length} baris`);
  } else if (missing.length) {
    console.log("Menu bawaan: baris {prefix}sticker tidak ketemu, tambahkan manual lewat halaman Menu.");
  }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} command baru. ${added ? "Cadangan: defaults.json.bak" : ""}`);
