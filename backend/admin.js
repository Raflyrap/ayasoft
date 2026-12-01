// Alat admin lokal (lewat terminal di server) untuk mengelola user.
// Contoh:
//   node admin.js list
//   node admin.js activate user@email.com 30 [whatsapp|telegram|discord]   (tambah 30 hari paket platform itu, default whatsapp)
//   node admin.js promote user@email.com         (jadikan admin)
//   node admin.js demote user@email.com          (cabut role admin)
//   node admin.js ban user@email.com [hari] [alasan]   (0/kosong = permanen)
//   node admin.js unban user@email.com
const auth = require("./auth");
const mod = require("./moderation");

const [cmd, email, days, ...reasonParts] = process.argv.slice(2);
const usage = () => {
  console.log("Pemakaian:\n  node admin.js list\n  node admin.js activate <email> <hari> [whatsapp|telegram|discord]\n  node admin.js promote <email>\n  node admin.js demote <email>\n  node admin.js ban <email> [hari] [alasan]\n  node admin.js unban <email>");
  process.exit(1);
};

function setRole(mail, role) {
  const u = auth.updateUser(
    auth.listUsers().find((x) => x.email === String(mail).toLowerCase())?.id || "",
    (x) => { x.role = role; }
  );
  if (!u) { console.error("User tidak ditemukan."); process.exit(1); }
  console.log(`${u.email}: role ${role}.`);
}

if (cmd === "list") {
  for (const u of auth.listUsers()) {
    const all = auth.getAccessAll(u);
    const per = auth.PLATFORMS.map((p) => `${p}:${all[p].status}(${all[p].daysLeft}h)`).join(" ");
    console.log(`${u.email}\t${u.role || "user"}\t${per}`);
  }
} else if (cmd === "activate" && email && Number(days) > 0) {
  const platform = reasonParts[0] || "whatsapp";
  if (!auth.PLATFORMS.includes(platform)) { console.error("Platform harus whatsapp, telegram, atau discord."); process.exit(1); }
  const u = auth.activateDays(email, days, platform);
  if (!u) { console.error("User tidak ditemukan."); process.exit(1); }
  const a = auth.getAccess(u, platform);
  console.log(`${u.email}: paket ${platform} aktif, ${a.daysLeft} hari tersisa.`);
} else if (cmd === "promote" && email) {
  setRole(email, "admin");
} else if (cmd === "demote" && email) {
  setRole(email, "user");
} else if ((cmd === "ban" || cmd === "unban") && email) {
  const u = auth.listUsers().find((x) => x.email === String(email).toLowerCase());
  if (!u) { console.error("User tidak ditemukan."); process.exit(1); }
  if (cmd === "unban") { mod.unbanUser(u.id); console.log(`${u.email}: ban dibuka.`); }
  else {
    if (u.role === "admin") { console.error("Cabut role admin dulu sebelum ban."); process.exit(1); }
    mod.banUser(u.id, { reason: reasonParts.join(" "), days: Number(days) || 0, by: "terminal" });
    console.log(`${u.email}: dibanned ${Number(days) > 0 ? days + " hari" : "permanen"}. Restart server agar bot yang sedang jalan berhenti (atau pakai halaman admin).`);
  }
} else {
  usage();
}
