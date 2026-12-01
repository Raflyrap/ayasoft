// Mendaftarkan command game baru ke defaults.json (dan baris menu bawaan).
// Jalankan sekali di folder backend:   node add-game-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

// [nama, alias tambahan, cooldown, deskripsi]
const NEW = [
  ["tebakkata",    ["tk"],            5, "Tebak kata dari petunjuk"],
  ["tebakbendera", ["tb"],            5, "Tebak negara dari emoji bendera"],
  ["tebakemoji",   ["te"],            5, "Tebak arti rangkaian emoji"],
  ["tekateki",     ["tts2"],          5, "Teka-teki umum"],
  ["asahotak",     ["otak"],          5, "Soal asah otak dan logika"],
  ["caklontong",   ["cl"],            5, "Tebak jawaban lucu ala Cak Lontong"],
  ["siapakahaku",  ["sa"],            5, "Tebak siapa aku dari ciri-cirinya"],
  ["susunkata",    ["sk"],            5, "Susun huruf acak menjadi kata"],
  ["susunkalimat", ["skal"],          5, "Susun kata acak menjadi peribahasa"],
  ["susunlirik",   ["slirik"],        5, "Susun kata acak menjadi baris lagu daerah"],
  ["math",         [],                5, "Soal hitungan: math mudah, sedang, atau susah"],
  ["hint",         ["petunjuk"],      5, "Petunjuk huruf untuk game tebak-tebakan yang berjalan"],
  ["nyerah",       ["menyerah"],      5, "Menyerah dan lihat jawaban game yang berjalan"],
  ["truth",        [],                5, "Pertanyaan truth acak"],
  ["dare",         [],                5, "Tantangan dare acak"],
  ["tictactoe",    ["ttt"],           5, "Main TicTacToe lawan member lain"],
  ["bom",          [],                5, "Buka kotak bergantian, hindari 3 bom"],
  ["tebakbom",     [],                5, "Buka kotak bergantian, hindari 1 bom"],
  ["sloth",        ["slot"],         10, "Mesin slot dengan taruhan balance"],
];

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
const tpl = byName("tebakgambar") || d.commands.find((c) => c.cat === "game");
if (!tpl) throw new Error("Template command game tidak ditemukan di defaults.json");

let added = 0;
for (const [name, extra, cd, desc] of NEW) {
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
  c.cd = cd;
  c.limit = 0;
  c.active = true;
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (alias: ${c.aliases.join(", ")})`);
}

// tfbalance = alias dari transfer.
const tf = byName("transfer");
if (tf && !(tf.aliases || []).includes("tfbalance")) {
  tf.aliases = [...(tf.aliases || []), "tfbalance"];
  console.log("+ alias tfbalance ditambahkan ke transfer");
  added++;
}

// Baris menu bawaan: disisipkan setelah baris {prefix}tebakgambar (bagian GAME).
if (typeof d.menuText === "string") {
  const lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const idx = lines.findIndex((l) => /\{prefix\}tebakgambar\s*$/i.test(l));
  const missing = [...NEW.map(([n]) => n), "tfbalance"].filter((n) => !has(n));
  if (idx >= 0 && missing.length) {
    lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`));
    d.menuText = lines.join("\n");
    console.log(`Menu bawaan: +${missing.length} baris`);
  } else if (missing.length) {
    console.log("Menu bawaan: baris {prefix}tebakgambar tidak ketemu, tambahkan manual lewat halaman Menu.");
  }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} perubahan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
