// Klien Discord tanpa library: Gateway lewat WebSocket bawaan Node 22+, REST lewat fetch.
// Alamat bisa diganti lewat env DISCORD_API_BASE / DISCORD_GATEWAY_URL (dipakai untuk tes).
const API = (process.env.DISCORD_API_BASE || "https://discord.com/api/v10").replace(/\/$/, "");
const GATEWAY = process.env.DISCORD_GATEWAY_URL || "wss://gateway.discord.gg";
const UA = "DiscordBot (https://ayasoft.my.id, 1.0)";

const INTENT = { GUILD_MEMBERS: 1 << 1, GUILD_MESSAGES: 1 << 9, DIRECT_MESSAGES: 1 << 12, MESSAGE_CONTENT: 1 << 15 };
const FATAL = {
  4004: "Token Discord tidak valid.",
  4010: "Shard tidak valid.",
  4011: "Bot butuh sharding (terlalu banyak server).",
  4012: "Versi gateway tidak didukung.",
  4013: "Intent tidak valid.",
  4014: "Intent ditolak Discord. Aktifkan \"Message Content Intent\" (dan \"Server Members Intent\" bila memakai welcome) di Discord Developer Portal → Bot → Privileged Gateway Intents.",
};
// Izin yang dianggap admin: ADMINISTRATOR, MANAGE_GUILD, BAN_MEMBERS, KICK_MEMBERS.
const ADMIN_BITS = 0x8n | 0x20n | 0x4n | 0x2n;

class DiscordClient {
  constructor(token, { memberIntent, onMessage, onJoin, onState, log }) {
    this.token = token;
    this.memberIntent = !!memberIntent;
    this.onMessage = onMessage;
    this.onJoin = onJoin;
    this.onState = onState || (() => {});
    this.log = log || (() => {});
    this.running = false;
    this.ws = null;
    this.seq = null;
    this.sessionId = null;
    this.resumeUrl = null;
    this.hb = null;
    this.acked = true;
    this.me = null;
    this.retry = 0;
    this.guildCache = new Map();
    this.dmCache = new Map();
    this.maxLen = 1900;
    this.platform = "discord";
  }

  async rest(method, path, body, attempt = 0) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bot ${this.token}`, "Content-Type": "application/json", "User-Agent": UA },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 429 && attempt < 2) {
      const j = await res.json().catch(() => ({}));
      await new Promise((r) => setTimeout(r, Math.min(10000, Math.ceil((j.retry_after || 1) * 1000))));
      return this.rest(method, path, body, attempt + 1);
    }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const e = new Error(data?.message || `HTTP ${res.status}`);
      e.code = res.status;
      throw e;
    }
    return data;
  }

  async start() {
    if (typeof WebSocket === "undefined") throw new Error("Discord butuh Node.js 22 atau lebih baru (WebSocket bawaan). Ganti image Node di panel ke 22.");
    this.running = true;
    this.onState("connecting");
    try {
      this.me = await this.rest("GET", "/users/@me");
    } catch (e) {
      this.running = false;
      throw new Error(e.code === 401 ? "Token Discord tidak valid." : `Gagal menghubungi Discord: ${e.message}`);
    }
    this.connect();
  }

  connect() {
    if (!this.running) return;
    const base = (this.resumeUrl && this.sessionId ? this.resumeUrl : GATEWAY).replace(/\/$/, "");
    let ws;
    try { ws = new WebSocket(`${base}/?v=10&encoding=json`); } catch (e) { return this.reconnect(); }
    this.ws = ws;
    ws.onmessage = (ev) => { try { this.onPacket(JSON.parse(String(ev.data))); } catch (e) { this.log(`Discord: ${e.message}`, "err"); } };
    ws.onerror = () => {};
    ws.onclose = (ev) => {
      ws.__closed = true;
      if (this.ws !== ws) return; // koneksi lama yang sudah diganti
      clearInterval(this.hb); this.hb = null;
      if (!this.running) return;
      if (FATAL[ev.code]) {
        this.running = false;
        return this.onState("error", { error: FATAL[ev.code] });
      }
      this.reconnect();
    };
  }

  reconnect() {
    if (!this.running) return;
    this.onState("connecting");
    this.retry += 1;
    const wait = Math.min(30000, 1000 * 2 ** Math.min(this.retry, 5));
    setTimeout(() => this.connect(), wait);
  }

  // Tutup koneksi untuk reconnect. Bila server tidak membalas close frame (koneksi mati), paksa reconnect setelah 3 detik.
  forceClose() {
    const ws = this.ws;
    if (!ws) return;
    try { ws.close(4000); } catch (_) {}
    setTimeout(() => {
      if (this.ws === ws && !ws.__closed && this.running) {
        ws.__closed = true; ws.onclose = null; ws.onmessage = null;
        clearInterval(this.hb); this.hb = null;
        this.reconnect();
      }
    }, 3000).unref?.();
  }

  sendWs(obj) { try { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(obj)); } catch (_) {} }

  onPacket(p) {
    if (p.s != null) this.seq = p.s;
    switch (p.op) {
      case 10: { // HELLO
        const every = p.d.heartbeat_interval;
        this.acked = true;
        clearInterval(this.hb);
        setTimeout(() => this.beat(), Math.floor(every * Math.random()));
        this.hb = setInterval(() => this.beat(), every);
        if (this.sessionId) this.sendWs({ op: 6, d: { token: this.token, session_id: this.sessionId, seq: this.seq } });
        else this.sendWs({ op: 2, d: { token: this.token, intents: this.intents(), properties: { os: "linux", browser: "ayasoft", device: "ayasoft" } } });
        break;
      }
      case 11: this.acked = true; break;
      case 1: this.beat(true); break;
      case 7: this.forceClose(); break; // server minta reconnect
      case 9: // INVALID SESSION
        if (!p.d) { this.sessionId = null; this.resumeUrl = null; this.seq = null; }
        this.forceClose();
        break;
      case 0: this.dispatch(p.t, p.d); break;
    }
  }

  beat(force) {
    if (!this.acked && !force) { this.forceClose(); return; } // koneksi zombie
    this.acked = false;
    this.sendWs({ op: 1, d: this.seq });
  }

  intents() {
    return INTENT.GUILD_MESSAGES | INTENT.DIRECT_MESSAGES | INTENT.MESSAGE_CONTENT | (this.memberIntent ? INTENT.GUILD_MEMBERS : 0);
  }

  async dispatch(t, d) {
    if (t === "READY") {
      this.sessionId = d.session_id;
      this.resumeUrl = d.resume_gateway_url;
      this.me = d.user || this.me;
      this.retry = 0;
      this.onState("online", { username: this.me?.username });
    } else if (t === "RESUMED") {
      this.retry = 0;
      this.onState("online", { username: this.me?.username });
    } else if (t === "MESSAGE_CREATE") {
      await this.handleMessage(d).catch((e) => this.log(`Discord: ${e.message}`, "err"));
    } else if (t === "GUILD_MEMBER_ADD") {
      await this.handleJoin(d).catch((e) => this.log(`Discord welcome: ${e.message}`, "warn"));
    }
  }

  async handleMessage(d) {
    if (!d.author || d.author.bot || !d.content) return;
    const isGroup = !!d.guild_id;
    const ref = d.referenced_message;
    const msg = {
      platform: "discord",
      client: this,
      chatId: isGroup ? d.guild_id : d.channel_id,
      channelId: d.channel_id,
      chatName: "",
      isGroup,
      messageId: d.id,
      senderId: d.author.id,
      senderName: d.member?.nick || d.author.global_name || d.author.username,
      isBot: false,
      text: d.content,
      memberRoles: d.member?.roles || [],
      replyTo: ref && ref.author ? { userId: ref.author.id, name: ref.author.global_name || ref.author.username, messageId: ref.id, isBot: !!ref.author.bot } : null,
      mentions: (d.mentions || []).filter((u) => u.id !== this.me?.id).map((u) => ({ userId: u.id, name: u.global_name || u.username })),
    };
    msg.reply = (text) => this.send(d.channel_id, text, { replyTo: d.id });
    msg.say = (text) => this.send(d.channel_id, text);
    msg.remove = () => this.deleteMessage(d.channel_id, d.id);
    await this.onMessage(msg);
  }

  async handleJoin(d) {
    if (!d.user || d.user.bot) return;
    const g = await this.guildInfo(d.guild_id);
    if (!g.systemChannel) return;
    await this.onJoin?.({
      platform: "discord", chatId: d.guild_id, chatName: g.name, userId: d.user.id,
      name: d.nick || d.user.global_name || d.user.username, client: this,
      say: (text) => this.send(g.systemChannel, text),
    });
  }

  async guildInfo(guildId) {
    const c = this.guildCache.get(guildId);
    if (c && Date.now() - c.at < 300000) return c;
    const [g, roles] = await Promise.all([this.rest("GET", `/guilds/${guildId}`), this.rest("GET", `/guilds/${guildId}/roles`)]);
    const info = { at: Date.now(), name: g.name, ownerId: g.owner_id, systemChannel: g.system_channel_id, roles: new Map(roles.map((r) => [r.id, BigInt(r.permissions)])), everyone: guildId };
    this.guildCache.set(guildId, info);
    return info;
  }

  async isAdmin(msg) {
    if (!msg.isGroup) return false;
    try {
      const g = await this.guildInfo(msg.chatId);
      if (g.ownerId === msg.senderId) return true;
      let perms = g.roles.get(g.everyone) || 0n;
      for (const r of msg.memberRoles || []) perms |= g.roles.get(r) || 0n;
      return (perms & ADMIN_BITS) !== 0n;
    } catch (_) { return false; }
  }

  async send(channelId, text, opts = {}) {
    return this.rest("POST", `/channels/${channelId}/messages`, {
      content: text,
      allowed_mentions: { parse: [] },
      ...(opts.replyTo ? { message_reference: { message_id: opts.replyTo, fail_if_not_exists: false } } : {}),
    });
  }
  async deleteMessage(channelId, messageId) { return this.rest("DELETE", `/channels/${channelId}/messages/${messageId}`); }
  async kick(guildId, userId) { return this.rest("DELETE", `/guilds/${guildId}/members/${userId}`); }
  async ban(guildId, userId) { return this.rest("PUT", `/guilds/${guildId}/bans/${userId}`, { delete_message_seconds: 0 }); }
  async unban(guildId, userId) { return this.rest("DELETE", `/guilds/${guildId}/bans/${userId}`); }
  async dm(userId, text) {
    let ch = this.dmCache.get(userId);
    if (!ch) { ch = (await this.rest("POST", "/users/@me/channels", { recipient_id: userId })).id; this.dmCache.set(userId, ch); }
    return this.send(ch, text);
  }

  stop() {
    this.running = false;
    clearInterval(this.hb); this.hb = null;
    try { this.ws?.close(1000); } catch (_) {}
    this.onState("offline");
  }
}

module.exports = { DiscordClient };
