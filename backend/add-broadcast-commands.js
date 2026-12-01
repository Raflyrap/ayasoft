// Mendaftarkan command broadcast lanjutan ke defaults.json.
// Jalankan sekali di folder backend:   node add-broadcast-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

const byName = (n) => d.commands.find((c) => c.name === n);
let added = 0;

function addCmd(name, { from, desc }) {
  const ex = byName(name);
  if (ex) {
    if (Array.isArray(ex.platforms) && !ex.platforms.includes("whatsapp")) {
      ex.platforms = ["whatsapp", ...ex.platforms];
      added++;
      console.log(`~ ${name}: sudah ada untuk ${ex.platforms.slice(1).join("/")}, platform whatsapp ditambahkan`);
    } else console.log(`- ${name}: sudah ada, dilewati`);
    return;
  }
  const tpl = byName(from);
  if (!tpl) throw new Error(`Template "${from}" tidak ditemukan di defaults.json`);
  const c = JSON.parse(JSON.stringify(tpl));
  c.name = name;
  c.aliases = [name];
  c.cd = 5;
  c.limit = 0;
  c.desc = desc;
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}`);
}

const tpl = byName("broadcast") ? "broadcast" : byName("ban") ? "ban" : d.commands.find((c) => c.cat === "owner")?.name;
if (!tpl) throw new Error("Template owner tidak ditemukan di defaults.json");

addCmd("bcgroup",     { from: tpl, desc: "Siapkan broadcast teks biasa ke semua grup" });
addCmd("bcgchidetag", { from: tpl, desc: "Siapkan broadcast ke semua grup dengan hidetag (ping diam-diam)" });
addCmd("bchidetag",   { from: tpl, desc: "Broadcast hidetag ke grup ini saja, langsung terkirim" });
addCmd("bcpc",        { from: tpl, desc: "Siapkan broadcast ke semua kontak pribadi" });
addCmd("bcconfirm",   { from: tpl, desc: "Kirim broadcast yang sedang menunggu konfirmasi" });
addCmd("bccancel",    { from: tpl, desc: "Batalkan broadcast yang menunggu atau sedang berjalan" });
addCmd("bcstat",      { from: tpl, desc: "Lihat progres broadcast yang sedang berjalan" });
addCmd("mutebc",      { from: tpl, desc: "Saklar darurat: blokir semua command broadcast" });

if (typeof d.menuText === "string") {
  let lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const idx = lines.findIndex((l) => /\{prefix\}broadcast\s*$/i.test(l));
  const names = ["bcgroup", "bcgchidetag", "bchidetag", "bcpc", "bcconfirm", "bccancel", "bcstat", "mutebc"];
  const missing = names.filter((n) => !has(n));
  if (idx >= 0 && missing.length) {
    lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`));
    d.menuText = lines.join("\n");
    console.log(`Menu bawaan: +${missing.length} baris`);
  } else if (missing.length) {
    console.log(`Menu: baris {prefix}broadcast tidak ketemu, tambahkan manual: ${missing.join(", ")}`);
  }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} perubahan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
