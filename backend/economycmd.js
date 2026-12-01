// Command ekonomi umum: balance, limit, buylimit, cekprem.
// Owner: limit unlimited selamanya. Premium: unlimited sampai masa premium habis.
const E = require("./economy");
const U = require("./userdata");

const ACTIONS = new Set(["balance", "limit", "buylimit", "cekprem"]);

const rp = (n) => Number(n || 0).toLocaleString("id-ID");
const fmtDate = (ms) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(ms));

async function run({ uid, sender, name, args, settings, isOwner, ctx, prefix, say }) {
  const v = E.view(uid, sender, settings);

  switch (name) {
    case "balance":
      return say(`Balance kamu: *${rp(v.balance)}*`);

    case "limit": {
      if (isOwner) return say(`Limit kamu: *Unlimited* (owner)\nBalance kamu: *${rp(v.balance)}*`);
      if (v.premium) {
        return say(`Limit kamu: *Unlimited* (premium, sisa ${v.premiumDays} hari, sampai ${fmtDate(v.premiumUntil)})\nBalance kamu: *${rp(v.balance)}*`);
      }
      const tpl = U.getMess(uid).cmdLimit || "Limit kamu adalah *{limit}* dan balance kamu adalah *{balance}*";
      return say(tpl.replace(/\{limit\}/g, String(v.limit)).replace(/\{balance\}/g, rp(v.balance)).replace(/\{prefix\}/g, prefix || ""));
    }

    case "buylimit": {
      if (isOwner) return say("Kamu owner, limit kamu sudah Unlimited. Tidak perlu beli limit.");
      if (v.premium) return say(`Kamu premium, limit kamu Unlimited sampai ${fmtDate(v.premiumUntil)}. Tidak perlu beli limit.`);
      const amount = parseInt(args[0], 10);
      if (!Number.isInteger(amount) || amount <= 0) {
        return say(`Tulis jumlah limit yang mau dibeli.\nContoh: ${prefix}buylimit 10\nHarga: ${rp(settings.balancePerLimit)} balance per 1 limit.`);
      }
      const res = E.buyLimit(uid, sender, amount, settings);
      if (!res.ok && res.reason === "balance") {
        return say(`Balance tidak cukup.\nHarga: ${rp(res.price)}\nBalance kamu: ${rp(res.balance)}`);
      }
      if (!res.ok && res.reason === "full") {
        return say(res.max > 0
          ? `Kamu hanya bisa membeli maksimal ${res.max} limit lagi (jatah harian ${settings.limitDaily}).`
          : `Limit kamu masih penuh (${settings.limitDaily}), belum perlu beli.`);
      }
      return say(`Berhasil membeli ${amount} limit seharga ${rp(res.price)}.\nLimit kamu: ${res.limit}\nBalance kamu: ${rp(res.balance)}`);
    }

    case "cekprem": {
      if (isOwner) return say("Status: *Owner*\nLimit: Unlimited, tanpa batas waktu.");
      if (v.premium) return say(`Status: *Premium*\nSisa: ${v.premiumDays} hari\nBerakhir: ${fmtDate(v.premiumUntil)}\nLimit: Unlimited sampai masa premium habis.`);
      if (v.premiumUntil > 0) return say(U.getMess(uid).expiredpremium || "Status premium kamu sudah habis.");
      return say(`Status: *Free*\nLimit: ${v.limit}\nHubungi owner (${prefix}owner) untuk upgrade ke premium.`);
    }

    default:
      return;
  }
}

module.exports = { ACTIONS, run };
