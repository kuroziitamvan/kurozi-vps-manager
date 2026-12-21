const TelegramBot = require("node-telegram-bot-api");
const { BOT_TOKEN, OWNER_ID } = require("./config");
const { loadServers } = require("./lib/servers");
const { runSSH } = require("./lib/ssh");
const pm2 = require("./lib/pm2");
const { makeServerCard } = require("./lib/cards");

if (!BOT_TOKEN || !OWNER_ID) {
  console.error("Isi BOT_TOKEN dan OWNER_ID di .env");
  process.exit(1);
}
const bot = new TelegramBot(BOT_TOKEN, { polling: true });
const sessions = new Map();

function allowed(msg) { return msg.from?.id === OWNER_ID; }
function keyboard(rows) { return { inline_keyboard: rows }; }
function serverById(id) { return loadServers().find(s => s.id === id); }
function mainMenu() {
  return keyboard([
    [{ text: "🖥 My VPS", callback_data: "servers" }],
    [{ text: "📊 Monitoring", callback_data: "monitor" }]
  ]);
}
function serverMenu(id) {
  return keyboard([
    [{ text: "📈 Dashboard", callback_data: "dash:" + id }, { text: "🤖 PM2 Manager", callback_data: "pm2:" + id }],
    [{ text: "🔄 Refresh", callback_data: "dash:" + id }],
    [{ text: "⬅️ Back", callback_data: "servers" }]
  ]);
}
function short(text, max = 3900) { return String(text).slice(0, max); }

bot.onText(/^\/start$/, async msg => {
  if (!allowed(msg)) return;
  bot.sendMessage(msg.chat.id, "KUROZI VPS MANAGER\nPilih menu untuk mengelola server.", { reply_markup: mainMenu() });
});

bot.on("callback_query", async q => {
  if (q.from.id !== OWNER_ID) return bot.answerCallbackQuery(q.id, { text: "Akses ditolak." });
  const chatId = q.message.chat.id, data = q.data || "";
  try {
    await bot.answerCallbackQuery(q.id);
    if (data === "servers" || data === "monitor") {
      const servers = loadServers();
      if (!servers.length) return bot.sendMessage(chatId, "Belum ada VPS di servers.json.");
      const rows = servers.map(s => [{ text: "🖥 " + s.name, callback_data: "server:" + s.id }]);
      return bot.sendMessage(chatId, "Pilih VPS:", { reply_markup: keyboard(rows) });
    }
    const [action, id, extra] = data.split(":");
    const server = serverById(id);
    if (!server) throw new Error("VPS tidak ditemukan.");
    if (action === "server") return bot.sendMessage(chatId, "Server: " + server.name, { reply_markup: serverMenu(id) });
    if (action === "dash") {
      const [cpu, ram, disk] = await Promise.all([
        runSSH(server, "top -bn1 | awk '/Cpu\\(s\\)/ {print $2 \"%\"}'"),
        runSSH(server, "free -h | awk '/Mem:/ {print $3 \" / \" $2}'"),
        runSSH(server, "df -h / | awk 'NR==2 {print $3 \" / \" $2 \" (\" $5 \")\"}'")
      ]);
      const apps = await pm2.list(server).catch(() => []);
      const stats = { cpu: cpu.trim() || "N/A", ram: ram.trim() || "N/A", disk: disk.trim() || "N/A" };
      const card = await makeServerCard(server, stats, apps.length);
      await bot.sendPhoto(chatId, card, { caption: "🖥 " + server.name + "\nCPU: " + stats.cpu + "\nRAM: " + stats.ram + "\nDisk: " + stats.disk }, { filename: "server-card.png", contentType: "image/png" });
      return bot.sendMessage(chatId, "Server controls:", { reply_markup: serverMenu(id) });
    }
    if (action === "pm2") {
      const apps = await pm2.list(server);
      if (!apps.length) return bot.sendMessage(chatId, "Belum ada proses PM2 atau PM2 belum terpasang.", { reply_markup: serverMenu(id) });
      const rows = apps.map(p => [{ text: (p.status === "online" ? "🟢 " : "🔴 ") + p.name + " (#" + p.id + ")", callback_data: "app:" + id + ":" + p.id }]);
      rows.push([{ text: "🔄 Refresh PM2", callback_data: "pm2:" + id }], [{ text: "⬅️ Back", callback_data: "server:" + id }]);
      return bot.sendMessage(chatId, "🤖 PM2 MANAGER\nPilih proses:", { reply_markup: keyboard(rows) });
    }
    if (action === "app") {
      const apps = await pm2.list(server);
      const app = apps.find(p => String(p.id) === extra);
      if (!app) throw new Error("Proses PM2 tidak ditemukan.");
      sessions.set(chatId, { serverId: id, appId: extra });
      const text = "🤖 " + app.name + "\nStatus: " + app.status + "\nCPU: " + app.cpu + "%\nRAM: " + app.memory + "\nUptime: " + app.uptime;
      return bot.sendMessage(chatId, text, { reply_markup: keyboard([
        [{ text: "▶️ Start", callback_data: "do:start:" + id + ":" + extra }, { text: "🔄 Restart", callback_data: "do:restart:" + id + ":" + extra }],
        [{ text: "⏹ Stop", callback_data: "do:stop:" + id + ":" + extra }, { text: "📜 Logs", callback_data: "logs:" + id + ":" + extra }],
        [{ text: "⬅️ Back", callback_data: "pm2:" + id }]
      ]) });
    }
    if (action === "do") {
      const [, verb, sid, appId] = data.split(":");
      const srv = serverById(sid);
      const result = await pm2.action(srv, appId, verb);
      return bot.sendMessage(chatId, "✅ " + result, { reply_markup: serverMenu(sid) });
    }
    if (action === "logs") {
      const logText = await pm2.logs(server, extra);
      return bot.sendMessage(chatId, "📜 PM2 LOGS\n\n" + short(logText), { reply_markup: keyboard([[{ text: "🔄 Refresh", callback_data: data }],[{ text: "⬅️ PM2", callback_data: "pm2:" + id }]]) });
    }
  } catch (e) {
    bot.sendMessage(chatId, "⚠️ " + short(e.message, 1000));
  }
});

bot.on("polling_error", e => console.error("Polling:", e.message));
console.log("Kurozi VPS Manager aktif.");
