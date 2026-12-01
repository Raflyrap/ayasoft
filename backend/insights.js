// Data tambahan untuk halaman admin: tren throughput, langganan yang akan habis, dan login gagal.
// Semua data disimpan di memori proses (hilang saat server restart), kecuali data auth yang sudah ada.
const auth = require("./auth");

const DAY = 24 * 60 * 60 * 1000;
const MAX_SAMPLES = 24 * 60; // satu sampel per menit, 24 jam
const series = [];

// Dipanggil tiap menit dengan total terkini dari semua bot (counter bisa turun saat bot restart).
function recordSample(totals) {
  series.push({ t: Date.now(), ...totals });
  if (series.length > MAX_SAMPLES) series.shift();
}

// Selisih antar sampel = jumlah per menit. Selisih negatif (bot restart) dianggap 0.
function throughput(hours = 6) {
  const h = Math.min(24, Math.max(0.1, hours));
  const cut = Date.now() - h * 60 * 60 * 1000;
  const pts = series.filter((p) => p.t >= cut);
  const points = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    points.push({
      t: b.t,
      msgIn: Math.max(0, b.msgIn - a.msgIn),
      cmd: Math.max(0, b.cmd - a.cmd),
      errors: Math.max(0, b.errors - a.errors),
      online: b.online,
    });
  }
  const sum = (k) => points.reduce((n, p) => n + p[k], 0);
  return {
    hours: h,
    points,
    totals: { msgIn: sum("msgIn"), cmd: sum("cmd"), errors: sum("errors") },
    peakMsgIn: points.reduce((m, p) => Math.max(m, p.msgIn), 0),
  };
}

function subscriptions({ days = 7 } = {}) {
  const rows = auth.listUsers().map((u) => {
    const a = auth.getAccess(u);
    return { id: u.id, name: u.name, email: u.email, status: a.status, active: a.active, daysLeft: a.daysLeft, expiresAt: a.expiresAt || 0 };
  });
  const soon = rows.filter((r) => r.active && r.daysLeft <= days).sort((x, y) => x.daysLeft - y.daysLeft);
  const expired = rows.filter((r) => !r.active && r.expiresAt > 0).sort((x, y) => y.expiresAt - x.expiresAt).slice(0, 50);
  return { days, soon, expired, counts: { active: rows.filter((r) => r.active).length, soon: soon.length, expired: rows.filter((r) => !r.active).length } };
}

function loginFails(hours = 24) {
  const h = Math.min(168, Math.max(0.1, hours));
  const list = auth.recentLoginFails(h * 60 * 60 * 1000);
  const count = (key) => {
    const m = new Map();
    for (const x of list) m.set(x[key], (m.get(x[key]) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([value, n]) => ({ value, count: n }));
  };
  return {
    hours: h,
    total: list.length,
    uniqueIps: new Set(list.map((x) => x.ip)).size,
    byIp: count("ip"),
    byEmail: count("email"),
    recent: list.slice(-50).reverse(),
  };
}

module.exports = { recordSample, throughput, subscriptions, loginFails };
