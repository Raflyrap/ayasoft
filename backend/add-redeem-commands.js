// Mendaftarkan command redeem ke defaults.json.
// Jalankan sekali di folder backend:   node add-redeem-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
let added = 0;

function addCmd(name, { from, cons, cat, cd = 5, limit = 0, desc }) {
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
  c.cons = cons;
  c.cat = cat;
  c.cd = cd;
  c.limit = limit;
  c.desc = desc;
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (cons: ${JSON.stringify(cons)})`);
}

const ownerTpl = byName("ban") ? "ban" : d.commands.find((c) => c.cat === "owner")?.name;
const gameTpl = byName("tebakgambar") ? "tebakgambar" : d.commands.find((c) => c.cat === "game")?.name;
if (!ownerTpl || !gameTpl) throw new Error("Template owner/game tidak ditemukan di defaults.json");

addCmd("createredeem", { from: ownerTpl, cons: ["owner"], cat: "owner", desc: "Buat kode redeem (balance/premium/limit/xp)" });
addCmd("deleteredeem", { from: ownerTpl, cons: ["owner"], cat: "owner", desc: "Hapus kode redeem" });
addCmd("listredeem",   { from: ownerTpl, cons: ["owner"], cat: "owner", desc: "Daftar semua kode redeem" });
addCmd("inforedeem",   { from: ownerTpl, cons: ["owner"], cat: "owner", desc: "Detail satu kode redeem" });
addCmd("redeem",       { from: gameTpl,  cons: [],        cat: "game",  desc: "Klaim kode redeem", limit: 0 });

if (typeof d.menuText === "string") {
  let lines = d.menuText.split("\n");
  const has = (n) => lines.some((l) => new RegExp(`\\{prefix\\}${n}\\s*$`, "i").test(l));
  const after = (anchorRe, names) => {
    const idx = lines.findIndex((l) => anchorRe.test(l));
    const missing = names.filter((n) => !has(n));
    if (idx >= 0 && missing.length) { lines.splice(idx + 1, 0, ...missing.map((n) => `|➤ {prefix}${n}`)); return missing.length; }
    if (missing.length) console.log(`Menu: anchor ${anchorRe} tidak ketemu, tambahkan manual: ${missing.join(", ")}`);
    return 0;
  };
  let total = 0;
  total += after(/\{prefix\}ban\s*$/i, ["createredeem", "deleteredeem", "listredeem", "inforedeem"]);
  total += after(/\{prefix\}redeem\s*$/i, []); // "redeem" sudah ada baris placeholder-nya di menu wibusoft; cek dulu
  if (!has("redeem")) total += after(/\{prefix\}nyerah\s*$/i, ["redeem"]);
  if (total) { d.menuText = lines.join("\n"); console.log(`Menu bawaan: +${total} baris`); }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} perubahan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
