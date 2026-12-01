// Mendaftarkan command owner baru ke defaults.json: mode bot (public/self/dst.) dan premium grup.
// Jalankan sekali di folder backend:   node add-owner-commands.js
// Aman dijalankan berulang (tidak membuat duplikat) dan membuat cadangan defaults.json.bak.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "defaults.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
if (!Array.isArray(d.commands)) throw new Error("defaults.json: field commands tidak ditemukan");

const byName = (n) => d.commands.find((c) => c.name === n);
const taken = new Set(d.commands.flatMap((c) => [c.name, ...(c.aliases || [])]));
let added = 0;

function addCmd(name, { from, cons, cat, cd = 5, desc, aliases = [] }) {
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
  c.aliases = [name, ...aliases.filter((a) => !taken.has(a))];
  c.aliases.forEach((a) => taken.add(a));
  if (cons) c.cons = cons;
  if (cat) c.cat = cat;
  c.cd = cd;
  c.limit = 0;
  c.desc = desc;
  c.example = "Kirim {prefix}{command}";
  d.commands.push(c);
  added++;
  console.log(`+ ${name}  (alias: ${c.aliases.join(", ")}, cons: ${JSON.stringify(c.cons || [])})`);
}

// Pengaturan akun dan command (owner saja).
addCmd("setnamebot",  { from: "ban", desc: "Ganti nama tampilan akun WhatsApp bot" });
addCmd("setbio",      { from: "ban", desc: "Ganti status/bio akun WhatsApp bot" });
addCmd("setpp",       { from: "ban", desc: "Ganti foto profil bot (dipotong persegi)" });
addCmd("setpppanjang",{ from: "ban", desc: "Ganti foto profil bot (ukuran asli, tanpa dipotong)" });
addCmd("setcommand",  { from: "ban", desc: "Atur satu command: on/off, cd, limit, atau level" });
addCmd("setopenaikey",{ from: "ban", desc: "Simpan API key OpenAI untuk fitur AI" });

// Mode bot global (owner saja).
addCmd("public",       { from: "ban", desc: "Bot bisa dipakai semua orang (mode normal)" });
addCmd("self",         { from: "ban", desc: "Bot hanya bisa dipakai owner" });
addCmd("publicbyid",   { from: "ban", desc: "Atur satu grup (lewat JID) ke mode public, lepas dari mode global" });
addCmd("selfbyid",     { from: "ban", desc: "Atur satu grup (lewat JID) ke mode self, lepas dari mode global" });
addCmd("onlygroup",    { from: "ban", desc: "Bot hanya melayani command di dalam grup" });
addCmd("onlyindo",     { from: "ban", desc: "Bot hanya melayani nomor Indonesia (+62)" });
addCmd("onlyprem",     { from: "ban", desc: "Bot hanya melayani pengguna premium (semua chat)" });
addCmd("pconlyprem",   { from: "ban", desc: "Bot hanya melayani pengguna premium di chat pribadi" });

// Premium grup.
addCmd("listpremiumgroup", { from: "addpremiumgroup", cons: ["owner"], desc: "Daftar grup premium yang masih aktif" });
// premiumgroup dan delpremiumgroup adalah bentuk lain dari addpremiumgroup yang sudah ada (aliasnya ditambahkan di bawah).
const apg = byName("addpremiumgroup");
if (apg) {
  for (const alias of ["premiumgroup", "delpremiumgroup"]) {
    if (taken.has(alias)) { console.log(`- alias ${alias} sudah dipakai command lain, dilewati`); continue; }
    apg.aliases = [...(apg.aliases || []), alias];
    taken.add(alias);
    added++;
    console.log(`+ alias ${alias} ditambahkan ke addpremiumgroup`);
  }
} else {
  console.log("- addpremiumgroup tidak ditemukan, alias premiumgroup/delpremiumgroup dilewati (perlu ownerextra.js)");
}

// Per-grup: hanya member premium yang boleh pakai command grup.
addCmd("grouponlypremium", { from: byName("warn") ? "warn" : "ban", cons: ["group", "admin"], cat: "group", desc: "Batasi command grup hanya untuk member premium di grup ini" });

// Baris menu bawaan.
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
  total += after(/\{prefix\}addpremiumgroup\s*$/i, ["premiumgroup", "delpremiumgroup", "listpremiumgroup"]);
  total += after(/\{prefix\}ban\s*$/i, ["public", "self", "publicbyid", "selfbyid", "onlygroup", "onlyindo", "onlyprem", "pconlyprem"]);
  total += after(/\{prefix\}warn\s*$/i, ["grouponlypremium"]);
  total += after(/\{prefix\}setname\s*$/i, ["setnamebot", "setbio", "setpp", "setpppanjang", "setcommand", "setopenaikey"]);
  if (total) { d.menuText = lines.join("\n"); console.log(`Menu bawaan: +${total} baris`); }
}

if (added) {
  fs.copyFileSync(FILE, FILE + ".bak");
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
console.log(`Selesai. ${added} perubahan. ${added ? "Cadangan: defaults.json.bak" : ""}`);
