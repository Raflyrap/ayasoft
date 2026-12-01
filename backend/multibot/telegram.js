// Klien Telegram Bot API tanpa library (long polling, memakai fetch bawaan Node).
// Alamat API bisa diganti lewat env TELEGRAM_API_BASE (dipakai untuk tes).
const API = (process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/$/, "");

class TelegramClient {
  constructor(token, { onMessage, onJoin, onState, log }) {
    this.token = token;
    this.onMessage = onMessage;
    this.onJoin = onJoin;
    this.onState = onState || (() => {});
    this.log = log || (() => {});
    this.running = false;
    this.offset = 0;
    this.me = null;
    this.abort = null;
    this.adminCache = new Map();
    this.maxLen = 4000;
    this.platform = "telegram";
  }

  async call(method, body, signal) {
    const res = await fetch(`${API}/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
      signal,
    });
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (!data.ok) {
      const err = new Error(data.description || `HTTP ${res.status}`);
      err.code = data.error_code || res.status;
      err.retryAfter = data.parameters?.retry_after;
      throw err;
    }
    return data.result;
  }

  async start() {
    this.running = true;
    this.onState("connecting");
    try {
      this.me = await this.call("getMe");
    } catch (e) {
      this.running = false;
      throw new Error(e.code === 401 ? "Token Telegram tidak valid." : `Gagal menghubungi Telegram: ${e.message}`);
    }
    // Pastikan tidak ada webhook yang menghalangi long polling.
    try { await this.call("deleteWebhook", { drop_pending_updates: false }); } catch (_) {}
    this.onState("online", { username: this.me.username });
    this.loop();
  }

  async loop() {
    let wait = 1000;
    while (this.running) {
      this.abort = new AbortController();
      try {
        const updates = await this.call("getUpdates", { offset: this.offset, timeout: 25, allowed_updates: ["message"] }, this.abort.signal);
        wait = 1000;
        for (const u of updates) {
          this.offset = u.update_id + 1;
          try { await this.dispatch(u); } catch (e) { this.log(`Telegram: ${e.message}`, "err"); }
        }
      } catch (e) {
        if (!this.running) break;
        if (e.name === "AbortError") continue;
        if (e.code === 401) { this.running = false; this.onState("error", { error: "Token Telegram tidak valid atau dicabut." }); break; }
        if (e.code === 409) { this.running = false; this.onState("error", { error: "Token ini sedang dipakai bot lain (konflik getUpdates). Matikan instance lain." }); break; }
        this.log(`Telegram polling: ${e.message}`, "warn");
        await new Promise((r) => setTimeout(r, e.retryAfter ? e.retryAfter * 1000 : wait));
        wait = Math.min(wait * 2, 30000);
      }
    }
  }

  async dispatch(u) {
    const m = u.message;
    if (!m || !m.chat) return;
    const isGroup = m.chat.type === "group" || m.chat.type === "supergroup";
    const from = m.from || {};
    const chatName = m.chat.title || "";
    if (Array.isArray(m.new_chat_members) && m.new_chat_members.length) {
      for (const n of m.new_chat_members) {
        if (n.is_bot && n.id === this.me.id) continue;
        await this.onJoin?.({ platform: "telegram", chatId: String(m.chat.id), chatName, userId: String(n.id), name: nameOf(n), client: this, say: (t) => this.send(String(m.chat.id), t) });
      }
      return;
    }
    const text = m.text || m.caption || "";
    if (!text) return;
    const rep = m.reply_to_message;
    const msg = {
      platform: "telegram",
      client: this,
      chatId: String(m.chat.id),
      chatName,
      isGroup,
      messageId: String(m.message_id),
      senderId: String(from.id),
      senderName: nameOf(from),
      isBot: !!from.is_bot,
      text,
      replyTo: rep && rep.from ? { userId: String(rep.from.id), name: nameOf(rep.from), messageId: String(rep.message_id), isBot: !!rep.from.is_bot } : null,
      mentions: [],
    };
    msg.reply = (t) => this.send(msg.chatId, t, { replyTo: msg.messageId });
    msg.say = (t) => this.send(msg.chatId, t);
    msg.remove = () => this.deleteMessage(msg.chatId, msg.messageId);
    await this.onMessage(msg);
  }

  async send(chatId, text, opts = {}) {
    return this.call("sendMessage", { chat_id: chatId, text, ...(opts.replyTo ? { reply_to_message_id: Number(opts.replyTo), allow_sending_without_reply: true } : {}) });
  }
  async deleteMessage(chatId, messageId) { return this.call("deleteMessage", { chat_id: chatId, message_id: Number(messageId) }); }
  async kick(chatId, userId) {
    // Ban lalu unban = keluarkan tanpa memblokir permanen.
    await this.call("banChatMember", { chat_id: chatId, user_id: Number(userId) });
    await this.call("unbanChatMember", { chat_id: chatId, user_id: Number(userId), only_if_banned: true });
  }
  async ban(chatId, userId) { return this.call("banChatMember", { chat_id: chatId, user_id: Number(userId) }); }
  async unban(chatId, userId) { return this.call("unbanChatMember", { chat_id: chatId, user_id: Number(userId), only_if_banned: true }); }
  async dm(userId, text) { return this.send(userId, text); }

  // Admin grup (dicache 60 detik supaya tidak memanggil API di setiap pesan).
  async isAdmin(msg) {
    if (!msg.isGroup) return false;
    const k = `${msg.chatId}:${msg.senderId}`;
    const c = this.adminCache.get(k);
    if (c && Date.now() - c.at < 60000) return c.v;
    let v = false;
    try {
      const r = await this.call("getChatMember", { chat_id: msg.chatId, user_id: Number(msg.senderId) });
      v = r.status === "creator" || r.status === "administrator";
    } catch (_) {}
    this.adminCache.set(k, { at: Date.now(), v });
    return v;
  }

  stop() {
    this.running = false;
    try { this.abort?.abort(); } catch (_) {}
    this.onState("offline");
  }
}

function nameOf(u) {
  return [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username || String(u.id || "");
}

module.exports = { TelegramClient };
