const { runSSH, quote } = require("./ssh");
const config = require("../config");

async function list(server) {
  const raw = await runSSH(server, "pm2 jlist");
  let data;
  try { data = JSON.parse(raw || "[]"); } catch { throw new Error("Output PM2 tidak valid. Pastikan PM2 terpasang."); }
  return data.map(p => ({
    id: p.pm_id,
    name: p.name,
    status: p.pm2_env?.status || "unknown",
    cpu: p.monit?.cpu ?? 0,
    memory: p.monit?.memory ? (p.monit.memory / 1048576).toFixed(1) + " MB" : "0 MB",
    uptime: p.pm2_env?.pm_uptime ? new Date(p.pm2_env.pm_uptime).toLocaleString("id-ID") : "-"
  }));
}

async function action(server, app, verb) {
  if (!["restart", "reload", "stop", "start", "delete"].includes(verb)) throw new Error("Aksi tidak diizinkan.");
  const target = String(app);
  if (!/^[a-zA-Z0-9_.:-]{1,80}$/.test(target)) throw new Error("Target PM2 tidak valid.");
  await runSSH(server, "pm2 " + verb + " " + quote(target));
  return "PM2 " + verb + " berhasil untuk " + target;
}

async function logs(server, app) {
  const target = String(app);
  if (!/^[a-zA-Z0-9_.:-]{1,80}$/.test(target)) throw new Error("Target PM2 tidak valid.");
  const out = await runSSH(server, "pm2 logs " + quote(target) + " --lines " + config.MAX_LOG_LINES + " --nostream");
  return out.slice(-3500) || "(log kosong)";
}
module.exports = { list, action, logs };