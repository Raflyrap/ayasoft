// Fitur lokal tanpa API luar: calc/hitung (kalkulator aman), suit (gunting batu kertas),
// cekserver (info server), dan infobot (info bot). Tidak menyimpan data apa pun.
const os = require("os");
const U = require("./userdata");

const ACTIONS = new Set(["calc", "hitung", "suit", "cekserver", "infobot", "stats", "sc", "donasi", "runtime"]);
const MAX_EXPR = 200;

// ---------- kalkulator: parser sendiri, tanpa eval ----------
// Mendukung + - * / % ^, tanda kurung, bilangan desimal (titik atau koma), × dan ÷.
function evaluate(src) {
  const s = String(src).replace(/×/g, "*").replace(/÷/g, "/").replace(/(\d),(\d)/g, "$1.$2").replace(/\s+/g, "");
  if (!s || s.length > MAX_EXPR) throw new Error("Ekspresi kosong atau terlalu panjang.");
  if (!/^[\d.+\-*/%^()]+$/.test(s)) throw new Error("Hanya angka dan operator + - * / % ^ ( ) yang didukung.");
  let i = 0;
  const peek = () => s[i];
  const eat = (c) => { if (s[i] === c) { i++; return true; } return false; };

  function number() {
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (!m) throw new Error("Angka tidak valid.");
    i += m[0].length;
    return Number(m[0]);
  }
  function primary() {
    if (eat("(")) {
      const v = expr();
      if (!eat(")")) throw new Error("Tanda kurung tidak lengkap.");
      return v;
    }
    return number();
  }
  function unary() {
    if (eat("-")) return -unary();
    if (eat("+")) return unary();
    return power();
  }
  function power() {
    const base = primary();
    if (eat("^")) return base ** unary();
    return base;
  }
  function term() {
    let v = unary();
    for (;;) {
      if (eat("*")) v *= unary();
      else if (eat("/")) {
        const d = unary();
        if (d === 0) throw new Error("Tidak bisa dibagi nol.");
        v /= d;
      } else if (eat("%")) {
        const d = unary();
        if (d === 0) throw new Error("Tidak bisa dibagi nol.");
        v %= d;
      } else return v;
    }
  }
  function expr() {
    let v = term();
    for (;;) {
      if (eat("+")) v += term();
      else if (eat("-")) v -= term();
      else return v;
    }
  }

  const result = expr();
  if (i !== s.length) throw new Error(`Ada yang tidak dipahami di posisi ${i + 1}.`);
  if (!Number.isFinite(result)) throw new Error("Hasilnya tidak valid (terlalu besar atau tidak terdefinisi).");
  return result;
}

const fmt = (n) => Number(n).toLocaleString("id-ID", { maximumFractionDigits: 10 });

// ---------- suit ----------
const CHOICES = ["batu", "gunting", "kertas"];
const ALIAS = { batu: "batu", gunting: "gunting", kertas: "kertas", g: "gunting", b: "batu", k: "kertas" };
const WINS = { batu: "gunting", gunting: "kertas", kertas: "batu" }; // kiri mengalahkan kanan
const pick = (x) => CHOICES[Math.floor(Math.random() * CHOICES.length)];
const EMOJI = { batu: "✊", gunting: "✌️", kertas: "✋" };

function suitResult(user, bot) {
  if (user === bot) return "Seri.";
  return WINS[user] === bot ? "Kamu menang!" : "Bot menang!";
}

// ---------- cekserver ----------
function serverInfo() {
  const mb = (b) => `${(b / 1024 / 1024).toFixed(0)} MB`;
  const up = (s) => {
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return `${d} hari ${h} jam ${m} menit`;
  };
  const cpus = os.cpus() || [];
  return [
    "*Info server*",
    `• OS       : ${os.type()} ${os.release()} (${os.arch()})`,
    `• Node.js  : ${process.version}`,
    `• CPU      : ${cpus[0]?.model?.trim() || "tidak diketahui"} (${cpus.length} core)`,
    `• RAM      : ${mb(os.totalmem() - os.freemem())} / ${mb(os.totalmem())}`,
    `• Uptime   : ${up(os.uptime())}`,
    `• Proses   : ${up(process.uptime())}`,
  ].join("\n");
}

// ---------- command ----------
async function run({ uid, name, args, settings, say, bot }) {
  if (name === "calc" || name === "hitung") {
    const expr = args.join(" ").trim();
    if (!expr) return say(`Tulis ekspresinya.\nContoh: ${name === "calc" ? "!calc" : "!hitung"} 12*(3+4)`);
    try {
      return say(`${expr} = *${fmt(evaluate(expr))}*`);
    } catch (err) {
      return say(`Gagal menghitung: ${err.message}`);
    }
  }

  if (name === "suit") {
    const raw = (args[0] || "").toLowerCase();
    const user = ALIAS[raw];
    if (!user) return say("Pilih batu, gunting, atau kertas.\nContoh: !suit batu");
    const bot = pick();
    return say(`Kamu: ${EMOJI[user]} ${user}\nBot: ${EMOJI[bot]} ${bot}\n\n*${suitResult(user, bot)}*`);
  }

  if (name === "cekserver") return say(serverInfo());

  if (name === "runtime") {
    // Sama dengan {runtime} di menu: dihitung dari saat bot terakhir dinyalakan.
    // Format: "1 Day 2 Hours 52 Minutes 16 Seconds". Bagian bernilai 0 tidak ditampilkan.
    const total = bot?.startedAt ? Math.max(0, Math.floor((Date.now() - bot.startedAt) / 1000)) : 0;
    const parts = [
      [Math.floor(total / 86400), "Day", "Days"],
      [Math.floor((total % 86400) / 3600), "Hour", "Hours"],
      [Math.floor((total % 3600) / 60), "Minute", "Minutes"],
      [total % 60, "Second", "Seconds"],
    ]
      .filter(([n]) => n > 0)
      .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
    return say(parts.length ? parts.join(" ") : "0 Seconds");
  }

  if (name === "stats") {
    const rows1 = U.readStats(uid, 1);
    const rows7 = U.readStats(uid, 7);
    if (!rows7.length) return say("Belum ada data penggunaan bot.");
    const top = {};
    for (const r of rows1) top[r.cmd] = (top[r.cmd] || 0) + 1;
    const topLines = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([c, n], i) => `${i + 1}. ${c} (${n})`);
    const users24 = new Set(rows1.map((r) => r.user)).size;
    const users7 = new Set(rows7.map((r) => r.user)).size;
    const lines = [
      "*Statistik bot*",
      `• 24 jam terakhir : ${rows1.length} command, ${users24} pengguna`,
      `• 7 hari terakhir : ${rows7.length} command, ${users7} pengguna`,
    ];
    if (topLines.length) lines.push("", "*Command terpopuler (24 jam)*", ...topLines);
    return say(lines.join("\n"));
  }

  if (name === "sc" || name === "donasi") {
    const s = U.getSettings(uid);
    const text = name === "sc" ? s.scText : s.donasiText;
    if (!text) return say(`Info ${name} belum diatur oleh owner.\nOwner bisa mengisinya dengan: !setbot ${name} <teks>`);
    return say(text);
  }

  if (name === "infobot") {
    const s = U.getSettings(uid);
    const prefix = s.prefixMode === "none" ? "(tanpa prefix)" : [...s.prefixChars].join(" ");
    return say([
      "*Info bot*",
      `• Nama   : ${s.botName}`,
      `• Prefix : ${prefix}`,
      `• Runtime: ${Math.floor(process.uptime() / 3600)} jam ${Math.floor((process.uptime() % 3600) / 60)} menit`,
    ].join("\n"));
  }
}

module.exports = { ACTIONS, run, evaluate };
