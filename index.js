const TelegramBot = require("node-telegram-bot-api");
const fs = require("fs");
const path = require("path");
const { BOT_TOKEN, OWNER_ID } = require("./config");
const { loadServers, saveServers } = require("./lib/servers");
const { runSSH } = require("./lib/ssh");
const pm2 = require("./lib/pm2");
const { makeServerCard, makeProcessCard } = require("./lib/cards");

if (!BOT_TOKEN || !OWNER_ID) {
  console.error("Isi BOT_TOKEN dan OWNER_ID di .env");
  process.exit(1);
}

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
const sessions = new Map();
const PAGE_SIZE = 8;
const KEY_DIR = path.join(__dirname, "keys");

function isOwner(update) {
  const id = update.from?.id ?? update.chat?.id;
  return Number(id) === OWNER_ID;
}
function kb(rows) { return { inline_keyboard: rows }; }
function safeText(v, max = 3800) { return String(v ?? "").slice(0, max); }
function serverById(id) { return loadServers().find(s => s.id === id); }
function mainMenu() {
  return kb([
    [{ text: "🖥 My VPS", callback_data: "servers:0" }, { text: "➕ Add VPS", callback_data: "addvps" }],
    [{ text: "📊 Monitoring", callback_data: "monitor:0" }],
    [{ text: "🔑 Public SSH Key", callback_data: "pubkey" }]
  ]);
}
function serverMenu(id) {
  return kb([
    [{ text: "📈 Dashboard", callback_data: "dash:" + id }, { text: "🤖 PM2 Manager", callback_data: "pm2:" + id + ":0" }],
    [{ text: "🔄 Refresh status", callback_data: "dash:" + id }],
    [{ text: "⬅️ Main menu", callback_data: "home" }]
  ]);
}
function backToServer(id) {
  return kb([[{ text: "🤖 PM2 Manager", callback_data: "pm2:" + id + ":0" }], [{ text: "⬅️ VPS menu", callback_data: "server:" + id }]]);
}
function serverList(page = 0) {
  const all = loadServers();
  const start = page * PAGE_SIZE;
  const rows = all.slice(start, start + PAGE_SIZE).map(s => [{ text: "🖥 " + s.name, callback_data: "server:" + s.id }]);
  const nav = [];
  if (page > 0) nav.push({ text: "⬅️", callback_data: "servers:" + (page - 1) });
  if (start + PAGE_SIZE < all.length) nav.push({ text: "➡️", callback_data: "servers:" + (page + 1) });
  if (nav.length) rows.push(nav);
  rows.push([{ text: "➕ Add VPS", callback_data: "addvps" }, { text: "🏠 Home", callback_data: "home" }]);
  return { text: all.length ? "Pilih server (" + all.length + " total):" : "Belum ada VPS. Tambahkan VPS terlebih dahulu.", reply_markup: kb(rows) };
}
async function sendServerList(chatId, page = 0) {
  const view = serverList(page);
  return bot.sendMessage(chatId, view.text, { reply_markup: view.reply_markup });
}
async function dashboard(chatId, server) {
  const [cpu, ram, disk, uptime] = await Promise.all([
    runSSH(server, "LC_ALL=C top -bn1 | awk -F'[, ]+' '/Cpu\\(s\\)/ {print $2 \"%\"; exit}'"),
    runSSH(server, "free -h | awk '/^Mem:/ {print $3 \" / \" $2; exit}'"),
    runSSH(server, "df -h / | awk 'NR==2 {print $3 \" / \" $2 \" (\" $5 \")\"}'"),
    runSSH(server, "uptime -p")
  ]);
  const apps = await pm2.list(server).catch(() => []);
  const stats = { cpu: cpu.trim() || "N/A", ram: ram.trim() || "N/A", disk: disk.trim() || "N/A", uptime: uptime.trim() || "N/A" };
  const card = await makeServerCard(server, stats, apps);
  await bot.sendPhoto(chatId, card, {
    caption: "🖥 " + server.name + "\nCPU: " + stats.cpu + "\nRAM: " + stats.ram + "\nDisk: " + stats.disk + "\nUptime: " + stats.uptime + "\nPM2 apps: " + apps.length
  }, { filename: "kurozi-server.png", contentType: "image/png" });
  return bot.sendMessage(chatId, "Server controls:", { reply_markup: serverMenu(server.id) });
}
async function sendPm2List(chatId, server, page = 0) {
  const apps = await pm2.list(server);
  if (!apps.length) return bot.sendMessage(chatId, "Belum ada proses PM2 atau PM2 belum terpasang.", { reply_markup: backToServer(server.id) });
  const start = page * PAGE_SIZE;
  const rows = apps.slice(start, start + PAGE_SIZE).map(p => [{
    text: (p.status === "online" ? "🟢 " : "🔴 ") + p.name + " (#" + p.id + ")",
    callback_data: "app:" + server.id + ":" + p.id
  }]);
  const nav = [];
  if (page > 0) nav.push({ text: "⬅️", callback_data: "pm2:" + server.id + ":" + (page - 1) });
  if (start + PAGE_SIZE < apps.length) nav.push({ text: "➡️", callback_data: "pm2:" + server.id + ":" + (page + 1) });
  if (nav.length) rows.push(nav);
  rows.push([{ text: "🔄 Refresh", callback_data: "pm2:" + server.id + ":" + page }], [{ text: "⬅️ VPS menu", callback_data: "server:" + server.id }]);
  return bot.sendMessage(chatId, "🤖 PM2 MANAGER · " + apps.length + " proses\nPilih proses untuk detail:", { reply_markup: kb(rows) });
}
async function sendAppDetail(chatId, server, appId) {
  const app = await pm2.getOne(server, appId);
  const card = await makeProcessCard(server, app);
  await bot.sendPhoto(chatId, card, {
    caption: "🤖 " + app.name + "\nStatus: " + app.status + "\nID: " + app.id + "\nCPU: " + app.cpu + "%\nRAM: " + app.memory + "\nUptime: " + app.uptime
  }, { filename: "kurozi-pm2.png", contentType: "image/png" });
  return bot.sendMessage(chatId, "Pilih aksi untuk " + app.name + ":", { reply_markup: kb([
    [{ text: "▶️ Start", callback_data: "confirm:start:" + server.id + ":" + appId }, { text: "🔄 Restart", callback_data: "confirm:restart:" + server.id + ":" + appId }],
    [{ text: "⏹ Stop", callback_data: "confirm:stop:" + server.id + ":" + appId }],
    [{ text: "📤 Output log", callback_data: "logout:" + server.id + ":" + appId }, { text: "📥 Error log", callback_data: "logerr:" + server.id + ":" + appId }],
    [{ text: "🔄 Refresh status", callback_data: "app:" + server.id + ":" + appId }],
    [{ text: "⬅️ PM2 list", callback_data: "pm2:" + server.id + ":0" }]
  ]) });
}

bot.onText(/^\/start$/, async msg => {
  if (!isOwner(msg)) return;
  sessions.delete(msg.chat.id);
  return bot.sendMessage(msg.chat.id, "KUROZI VPS MANAGER\nPrivate server control center.", { reply_markup: mainMenu() });
});
bot.onText(/^\/cancel$/, msg => {
  if (!isOwner(msg)) return;
  sessions.delete(msg.chat.id);
  bot.sendMessage(msg.chat.id, "Proses dibatalkan.", { reply_markup: mainMenu() });
});

bot.on("message", async msg => {
  if (!isOwner(msg) || !msg.text || msg.text.startsWith("/")) return;
  const state = sessions.get(msg.chat.id);
  if (!state) return;
  const value = msg.text.trim();
  try {
    if (state.type === "addvps") {
      state.values[state.step] = value;
      state.step++;
      const prompts = ["", "Masukkan IP/hostname VPS:", "Masukkan SSH port (default 22):", "Masukkan username SSH (contoh: ubuntu):", "Masukkan nama file private key yang sudah ada di folder keys/ (contoh: vps1_ed25519):"];
      if (state.step < prompts.length) {
        sessions.set(msg.chat.id, state);
        return bot.sendMessage(msg.chat.id, prompts[state.step]);
      }
      const [name, host, portRaw, username, keyName] = state.values;
      const port = Number(portRaw || 22);
      if (!/^[a-zA-Z0-9_-]{2,32}$/.test(name.replace(/\s+/g, "-")) || !/^[a-zA-Z0-9.-]{1,253}$/.test(host) || !Number.isInteger(port) || port < 1 || port > 65535 || !/^[a-zA-Z0-9_.-]{1,32}$/.test(username) || !/^[a-zA-Z0-9_.-]{1,80}$/.test(keyName)) {
        sessions.delete(msg.chat.id);
        return bot.sendMessage(msg.chat.id, "Format input tidak valid. Ulangi dengan /start lalu Add VPS.");
      }
      const keyPath = path.join(KEY_DIR, keyName);
      if (!fs.existsSync(keyPath)) {
        sessions.delete(msg.chat.id);
        return bot.sendMessage(msg.chat.id, "File key belum ditemukan di keys/" + keyName + ". Upload private key ke folder keys/ di mesin bot, lalu ulangi.");
      }
      const id = name.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      const servers = loadServers();
      if (servers.some(s => s.id === id)) {
        sessions.delete(msg.chat.id);
        return bot.sendMessage(msg.chat.id, "ID server sudah ada. Pilih nama lain.");
      }
      servers.push({ id, name, host, port, username, keyFile: "keys/" + keyName, description: "Added from Telegram" });
      saveServers(servers);
      sessions.delete(msg.chat.id);
      return bot.sendMessage(msg.chat.id, "✅ VPS ditambahkan: " + name + "\nPastikan public key sudah terpasang di ~/.ssh/authorized_keys server tujuan.", { reply_markup: mainMenu() });
    }
  } catch (e) {
    sessions.delete(msg.chat.id);
    bot.sendMessage(msg.chat.id, "Gagal: " + safeText(e.message, 800));
  }
});

bot.on("callback_query", async q => {
  if (q.from.id !== OWNER_ID) return bot.answerCallbackQuery(q.id, { text: "Akses ditolak." });
  const chatId = q.message.chat.id, data = q.data || "";
  try {
    await bot.answerCallbackQuery(q.id);
    if (data === "home") return bot.sendMessage(chatId, "Main menu:", { reply_markup: mainMenu() });
    if (data === "addvps") {
      sessions.set(chatId, { type: "addvps", step: 0, values: [] });
      return bot.sendMessage(chatId, "➕ ADD VPS\nMasukkan nama server (tanpa spasi lebih baik):\nKetik /cancel untuk batal.");
    }
    if (data === "pubkey") {
      const pubPath = path.join(KEY_DIR, "id_ed25519.pub");
      if (!fs.existsSync(pubPath)) return bot.sendMessage(chatId, "Public key belum ada. Buat keypair di mesin bot: ssh-keygen -t ed25519 -f keys/id_ed25519");
      return bot.sendMessage(chatId, "Salin public key ini ke ~/.ssh/authorized_keys pada VPS tujuan:\n\n" + safeText(fs.readFileSync(pubPath, "utf8"), 3500));
    }
    if (data.startsWith("servers:")) return sendServerList(chatId, Number(data.split(":")[1]) || 0);
    if (data.startsWith("monitor:")) return sendServerList(chatId, Number(data.split(":")[1]) || 0);
    const [action, id, extra, fourth] = data.split(":");
    const server = serverById(id);
    if (!server) throw new Error("VPS tidak ditemukan.");
    if (action === "server") return bot.sendMessage(chatId, "🖥 " + server.name, { reply_markup: serverMenu(id) });
    if (action === "dash") return dashboard(chatId, server);
    if (action === "pm2") return sendPm2List(chatId, server, Number(extra) || 0);
    if (action === "app") return sendAppDetail(chatId, server, extra);
    if (action === "confirm") {
      const verb = id, sid = extra, appId = fourth;
      const srv = serverById(sid);
      if (!srv || !["start", "stop", "restart"].includes(verb)) throw new Error("Aksi tidak valid.");
      return bot.sendMessage(chatId, "Konfirmasi " + verb.toUpperCase() + " proses PM2 #" + appId + "?", { reply_markup: kb([
        [{ text: "✅ Ya, lanjutkan", callback_data: "do:" + verb + ":" + sid + ":" + appId }],
        [{ text: "Batal", callback_data: "app:" + sid + ":" + appId }]
      ]) });
    }
    if (action === "do") {
      const verb = id, sid = extra, appId = fourth;
      const srv = serverById(sid);
      const result = await pm2.action(srv, appId, verb);
      await bot.sendMessage(chatId, "✅ " + result);
      return sendAppDetail(chatId, srv, appId).catch(e => bot.sendMessage(chatId, "Aksi selesai, tetapi detail gagal dimuat: " + safeText(e.message, 500)));
    }
    if (action === "logout" || action === "logerr") {
      const type = action === "logout" ? "out" : "err";
      const output = await pm2.logs(server, extra, type);
      return bot.sendMessage(chatId, (type === "out" ? "📤 PM2 OUTPUT LOG" : "📥 PM2 ERROR LOG") + "\n\n" + safeText(output, 3500), { reply_markup: kb([
        [{ text: "🔄 Refresh", callback_data: data }],
        [{ text: "⬅️ Detail proses", callback_data: "app:" + id + ":" + extra }]
      ]) });
    }
  } catch (e) {
    return bot.sendMessage(chatId, "⚠️ " + safeText(e.message, 1000));
  }
});

bot.on("polling_error", e => console.error("Polling:", e.message));
console.log("Kurozi VPS Manager aktif. Owner ID:", OWNER_ID);
