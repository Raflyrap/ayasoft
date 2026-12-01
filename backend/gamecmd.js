// Command game ekonomi: daily, transfer, leaderboard, level, rank.
// Memakai balance dan XP dari economy.js.
const E = require("./economy");
const groupadmin = require("./groupadmin");

const ACTIONS = new Set(["daily", "transfer", "leaderboard", "level", "rank"]);

const TRANSFER_TAX = 5; // persen, bawaan kalau settings.transferTax belum diatur
const rp = (n) => Number(n || 0).toLocaleString("id-ID");
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const phoneOfJid = (jid) => String(jid || "").split("@")[0].split(":")[0];

async function run({ uid, sender, name, args, settings, m, say, prefix }) {
  const v = E.view(uid, sender, settings);

  switch (name) {
    case "daily": {
      const today = E.resetDay();
      let res;
      E.update(uid, sender, (u) => {
        if (u.dailyDay === today) { res = { ok: false }; return; }
        const base = rand(500, 1000);
        const reward = v.premium ? base * 2 : base;
        u.balance += reward;
        u.dailyDay = today;
        E.grantXp(u, 100);
        res = { ok: true, reward, balance: u.balance };
      });
      if (!res.ok) return say("Kamu sudah mengambil hadiah harian. Coba lagi setelah reset pukul 05.05 WIB.");
      return say(`Hadiah harian: *+${rp(res.reward)}* balance${v.premium ? " (bonus premium x2)" : ""}.\n+100 XP\nBalance kamu: ${rp(res.balance)}`);
    }

    case "transfer": {
      const targets = groupadmin.targetsOf(m, args).map(phoneOfJid).filter((t) => t && t !== sender);
      const amountArg = [...args].reverse().find((a) => /^\d{1,7}$/.test(a));
      if (!targets.length || !amountArg) return say(`Tag, reply, atau tulis nomor penerima, lalu jumlahnya.\nContoh: ${prefix}transfer @user 500`);
      const amount = parseInt(amountArg, 10);
      if (amount <= 0) return say("Jumlah harus lebih dari 0.");
      if (amount > v.balance) return say(`Balance tidak cukup. Balance kamu: ${rp(v.balance)}`);
      const target = targets[0];
      // Pajak transfer (persen) dipotong dari jumlah yang diterima. Bisa diubah lewat settings.transferTax.
      const rate = Number.isFinite(Number(settings.transferTax)) ? Math.min(100, Math.max(0, Number(settings.transferTax))) : TRANSFER_TAX;
      const tax = rate > 0 ? Math.max(1, Math.ceil(amount * rate / 100)) : 0;
      if (tax >= amount) {
        let min = amount + 1;
        while (Math.max(1, Math.ceil(min * rate / 100)) >= min) min++;
        return say(`Jumlah terlalu kecil. Pajak transfer ${rate}%, minimal transfer ${min}.`);
      }
      const received = amount - tax;
      const u = E.update(uid, sender, (x) => { x.balance -= amount; });
      E.update(uid, target, (t) => { t.balance += received; });
      return say(`Berhasil transfer ke @${target}.\nDipotong: ${rp(amount)}\nPajak ${rate}%: ${rp(tax)}\nDiterima: ${rp(received)}\nBalance kamu: ${rp(u.balance)}`);
    }

    case "leaderboard": {
      const list = E.listAll(uid, settings).slice(0, 10);
      if (!list.length) return say("Belum ada data pengguna.");
      const lines = list.map((u, i) => `${i + 1}. ${String(u.phone).slice(0, 5)}xxxx — Lv ${u.level} (${u.tier}), balance ${rp(u.balance)}`);
      return say(`🏆 Leaderboard (level dan XP):\n${lines.join("\n")}`);
    }

    case "level":
    case "rank": {
      const all = E.listAll(uid, settings);
      const pos = all.findIndex((u) => u.phone === sender) + 1;
      return say([
        `Level: ${v.level} (${v.tier})`,
        `XP: ${v.xp}/${v.maxXp}`,
        `Peringkat: ${pos || "-"} dari ${all.length}`,
      ].join("\n"));
    }

    default:
      return;
  }
}

module.exports = { ACTIONS, run };
