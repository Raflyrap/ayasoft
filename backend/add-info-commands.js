// Mendaftarkan command info/umum baru ke defaults.json (dan baris menu bawaan).
// Jalankan sekali di folder backend:   node add-game-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

// [nama, alias tambahan, deskripsi, hanya grup?, baris menu setelah]
const NEW = [
  ["version",    [],            "Versi aplikasi bot",                         false, "runtime"],
  ["changelog",  ["updates"],   "Catatan perubahan bot",                      false, "runtime"],
  ["sender",     [],            "Info pengirim pesan",                        false, "runtime"],
  ["status",     [],            "Ringkasan status bot",                       false, "runtime"],
  ["kodebahasa", ["langcode"],  "Daftar kode bahasa untuk translate",         false, "infogempa"],
  ["infounsur",  ["unsur"],     "Info unsur kimia: nama, simbol, atau nomor", false, "infogempa"],
  ["cekchannel", [],            "Info saluran WhatsApp dari tautannya",       false, "infogempa"],
  ["listblock",  [],            "Daftar nomor yang diblokir bot",             false, "listgroup"],
  ["topglobal",  [],            "Peringkat balance seluruh pengguna",         false, "infogempa"],
  ["toplocal",   [],            "Peringkat balance anggota grup ini",         true,  "infogempa"],
  ["listban",    [],            "Daftar nomor yang di-ban di bot ini",        false, "listgroup"],
  ["listpremium", ["listprem"], "Daftar pengguna premium aktif",             false, "listgroup"],
];
// Alias baru untuk command yang sudah ada: [nama command, alias].
const ALIASES = [["cekprem", "cekpremium"], ["tagall", "everyone"]];

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
const tpl = byName("infobot") || d.commands.find((c) => c.cat === "general");
if (!tpl) throw new Error("Template command general tidak ditemukan di defaults.json");

let added = 0;
for (const [name, extra, desc, groupOnly] of NEW) {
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
  c.cons = groupOnly ? ["group"] : [];
  c.limit = 0;
  c.active = true;
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (alias: ${c.aliases.join(", ")})`);
}

// Alias tambahan untuk command yang sudah ada.
for (const [cmdName, alias] of ALIASES) {
  const c = byName(cmdName);
  if (!c) { console.log(`- ${cmdName}: tidak ada, alias ${alias} dilewati`); continue; }
  if (taken.has(alias) && !(c.aliases || []).includes(alias)) { console.log(`- alias ${alias} sudah dipakai command lain, dilewati`); continue; }
  if (!(c.aliases || []).includes(alias)) { c.aliases = [...(c.aliases || []), alias]; taken.add(alias); added++; console.log(`+ alias ${alias} ditambahkan ke ${cmdName}`); }
}

// Baris menu bawaan: disisipkan setelah baris anchor masing-masing.
if (typeof d.menuText === "string") {
  let lines = d.menuText.split("\n");
  let total = 0;
  for (const [n, , , , after] of NEW) {
    if (lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l))) continue;
    const idx = lines.findIndex((l) => new RegExp(`\\{prefix\\}${after}\\s*$`, "i").test(l));
    if (idx < 0) { console.log(`Menu: baris {prefix}${after} tidak ketemu, tambahkan {prefix}${n} manual lewat halaman Menu.`); continue; }
    lines.splice(idx + 1, 0, `|➤ {prefix}${n}`);
    total++;
  }
  if (total) { d.menuText = lines.join("\n"); console.log(`Menu bawaan: +${total} baris`); }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} perubahan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
