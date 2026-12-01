// Route API pengaturan bot Telegram/Discord. Token disimpan terenkripsi dan tidak pernah dikirim balik.
const express = require("express");
const S = require("./store");
const M = require("./index");
const U = require("../userdata");
const PREFIX = { telegram: "tg", discord: "dc" };
const WIB = 7 * 3600 * 1000;
const dayKey = (t) => new Date(t + WIB).toISOString().slice(0, 10);

const TOKEN_RE = {
  telegram: /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/,
  discord: /^[A-Za-z0-9_-]{20,40}\.[A-Za-z0-9_-]{4,10}\.[A-Za-z0-9_-]{20,80}$/,
};

module.exports = function mount(app, { auth, requireBotNotBanned }) {
  const r = express.Router();
  r.use(auth.requireAuth);

  const pf = (req, res, next) => {
    if (!M.PLATFORMS.includes(req.params.p)) return res.status(404).json({ error: "Platform tidak dikenal." });
    next();
  };

  // Bot Telegram/Discord hanya bisa dinyalakan jika paket platform itu aktif (trial atau berbayar).
  const requirePlatformActive = (req, res, next) => {
    const p = req.params.p;
    const user = auth.findUserById(req.userId);
    if (!user || !auth.getAccess(user, p).active) {
      const name = auth.PLATFORM_NAME[p];
      return res.status(402).json({ error: `Paket ${name} belum aktif atau sudah habis. Beli paket ${name} di halaman Harga untuk menyalakan bot ini.`, expired: true, platform: p });
    }
    next();
  };
  const accessOf = (uid, p) => { const u = auth.findUserById(uid); return u ? auth.getAccess(u, p) : { active: false, status: "expired", expiresAt: 0, daysLeft: 0 }; };
  // Batas owner per platform: paket aktif (Nitro) 5, trial/habis 1. Telegram dan Discord dihitung sendiri-sendiri.
  const ownerCap = (uid, p) => (accessOf(uid, p).status === "paid" ? 5 : 1);
  // Batas limit harian per bot per platform: paket aktif (Nitro) 100.000, trial/habis (Free) 25.000.
  const limitCap = (uid, p) => (accessOf(uid, p).status === "paid" ? 100000 : 25000);
  const capMsg = (p) => `Trial ${auth.PLATFORM_NAME[p]} hanya boleh 1 owner. Perpanjang paket ${auth.PLATFORM_NAME[p]} untuk menambah owner.`;

  r.get("/", (req, res) => {
    const out = {};
    for (const p of M.PLATFORMS) out[p] = { ...M.status(req.userId, p), access: accessOf(req.userId, p) };
    res.json(out);
  });

  // Statistik pemakaian command platform ini (dari stats.jsonl, baris dengan user berawalan tg:/dc:).
  r.get("/:p/stats", pf, (req, res) => {
    const p = req.params.p, days = Math.min(30, Math.max(1, parseInt(req.query.days, 10) || 7));
    const rows = U.readStats(req.userId, days).filter((x) => String(x.user || "").startsWith(PREFIX[p] + ":"));
    const today = dayKey(Date.now()), byDay = new Map(), cmds = new Map(), users = new Set();
    for (let i = days - 1; i >= 0; i--) byDay.set(dayKey(Date.now() - i * 86400000), 0);
    let groups = 0, todayN = 0;
    for (const x of rows) {
      const k = dayKey(x.t);
      if (byDay.has(k)) byDay.set(k, byDay.get(k) + 1);
      if (k === today) todayN++;
      cmds.set(x.cmd, (cmds.get(x.cmd) || 0) + 1);
      users.add(x.user);
      if (x.group) groups++;
    }
    res.json({
      total: rows.length, today: todayN, users: users.size, groupShare: rows.length ? Math.round((groups / rows.length) * 100) : 0,
      byDay: [...byDay].map(([d, n]) => ({ d, n })),
      top: [...cmds].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([cmd, n]) => ({ cmd, n })),
    });
  });

  r.put("/:p/token", pf, requireBotNotBanned, async (req, res) => {
    const p = req.params.p;
    const token = String(req.body?.token || "").trim();
    if (!TOKEN_RE[p].test(token)) return res.status(400).json({ error: p === "telegram" ? "Format token Telegram tidak valid. Ambil dari @BotFather." : "Format token Discord tidak valid. Ambil dari Discord Developer Portal → Bot → Reset Token." });
    M.stop(req.userId, p);
    auth.startPlatformTrial(req.userId, p);
    S.setToken(req.userId, p, token);
    res.json(M.status(req.userId, p));
  });

  r.delete("/:p/token", pf, (req, res) => {
    M.stop(req.userId, req.params.p);
    S.setToken(req.userId, req.params.p, "");
    res.json(M.status(req.userId, req.params.p));
  });

  // Pengaturan halaman config (botName, prefix, join, izin, owner). Disimpan di S.load(uid)[p].settings.
  const SET_TEXT = ["botName", "footer", "limitDaily", "balancePerLimit", "prefixChars", "joinId", "joinCooldown"];
  const SET_CHECK = ["joinOn", "joinNoCache", "joinPrivOnly", "joinBypassPremium"];
  const SET_ALLOW = ["nOnline", "nPremium", "nGroup", "nOwner"];
  const PREFIX_MODES = ["multi", "single", "none"];
  const OWNER_ID_RE = /^\d{5,22}$/;

  r.get("/:p/settings", pf, (req, res) => {
    const st = S.load(req.userId)[req.params.p] || {};
    const cfg = st.settings || {};
    const owners = Array.isArray(cfg.owners) && cfg.owners.length
      ? cfg.owners
      : (st.owners || []).map((id) => ({ name: "", id }));
    res.json({ ...cfg, owners, maxOwners: ownerCap(req.userId, req.params.p), maxLimitDaily: limitCap(req.userId, req.params.p) });
  });

  r.put("/:p/settings", pf, (req, res) => {
    const b = req.body || {};
    const cfg = { prefixMode: PREFIX_MODES.includes(b.prefixMode) ? b.prefixMode : "multi" };
    for (const k of SET_TEXT) cfg[k] = String(b[k] ?? "").trim().slice(0, 200);
    for (const k of SET_CHECK) cfg[k] = !!b[k];
    cfg.allow = {};
    for (const k of SET_ALLOW) cfg.allow[k] = !!(b.allow || {})[k];

    if (!cfg.botName) return res.status(400).json({ error: "Nama bot wajib diisi." });
    if (!cfg.prefixChars) return res.status(400).json({ error: "Prefix wajib diisi." });
    for (const k of ["limitDaily", "balancePerLimit"]) {
      if (!/^\d{1,9}$/.test(cfg[k])) return res.status(400).json({ error: "Limit harus berupa angka bulat." });
    }

    const lcap = limitCap(req.userId, req.params.p);
    if (Number(cfg.limitDaily) > lcap) return res.status(400).json({ error: `Limit harian maksimal ${lcap.toLocaleString("id-ID")} untuk paket ${auth.PLATFORM_NAME[req.params.p]} kamu saat ini.` });

    const list = Array.isArray(b.owners) ? b.owners : [];
    const owners = list
      .map((o) => (typeof o === "object" && o ? { name: String(o.name || "").trim().slice(0, 60), id: String(o.id ?? "").trim() } : { name: "", id: String(o).trim() }))
      .filter((o) => o.id);
    const cap = ownerCap(req.userId, req.params.p);
    if (owners.length > cap) return res.status(400).json({ error: cap === 1 ? capMsg(req.params.p) : "Maksimal 5 owner." });
    if (owners.some((o) => !OWNER_ID_RE.test(o.id))) return res.status(400).json({ error: "ID owner harus berupa angka (5-22 digit)." });
    cfg.owners = owners;

    const st = S.load(req.userId)[req.params.p];
    st.settings = cfg;
    st.owners = [...new Set(owners.map((o) => o.id))];
    S.save(req.userId);
    res.json({ ...cfg, owners, maxOwners: cap, maxLimitDaily: lcap });
  });

  r.put("/:p/owners", pf, (req, res) => {
    const list = Array.isArray(req.body?.owners) ? req.body.owners : String(req.body?.owners || "").split(/[\s,]+/);
    const ids = [...new Set(list.map((x) => String(x).trim()).filter(Boolean))];
    const cap = ownerCap(req.userId, req.params.p);
    if (ids.length > cap) return res.status(400).json({ error: cap === 1 ? capMsg(req.params.p) : "Maksimal 5 owner." });
    if (ids.some((x) => !/^\d{5,22}$/.test(x))) return res.status(400).json({ error: "ID owner harus berupa angka (5-22 digit). Kirim command id ke bot untuk melihat ID kamu." });
    S.load(req.userId)[req.params.p].owners = ids;
    S.save(req.userId);
    res.json(M.status(req.userId, req.params.p));
  });

  r.put("/discord/options", (req, res) => {
    S.load(req.userId).discord.memberIntent = !!req.body?.memberIntent;
    S.save(req.userId);
    res.json(M.status(req.userId, "discord"));
  });

  r.post("/:p/start", pf, requireBotNotBanned, requirePlatformActive, async (req, res) => {
    auth.startPlatformTrial(req.userId, req.params.p);
    try {
      await M.start(req.userId, req.params.p);
      res.json({ ...M.status(req.userId, req.params.p), access: accessOf(req.userId, req.params.p) });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  r.post("/:p/stop", pf, (req, res) => {
    M.stop(req.userId, req.params.p);
    res.json(M.status(req.userId, req.params.p));
  });

  app.use("/api/platforms", r);
};
