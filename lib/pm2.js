const { runSSH, quote } = require("./ssh");
const config = require("../config");

async function list(server) {
  const raw = await runSSH(server, "pm2 jlist");
  let data;
  try { data = JSON.parse(raw || "[]"); }
  catch { throw new Error("Output PM2 tidak valid. Pastikan PM2 terpasang."); }
  return data.map(p => ({
    id: p.pm_id,
    name: p.name,
    status: p.pm2_env?.status || "unknown",
    cpu: p.monit?.cpu ?? 0,
    memory: p.monit?.memory ? (p.monit.memory / 1048576).toFixed(1) + " MB" : "0 MB",
    uptime: p.pm2_env?.pm_uptime ? new Date(p.pm2_env.pm_uptime).toLocaleString("id-ID") : "-",
    restarts: p.pm2_env?.restart_time ?? 0,
    script: p.pm2_env?.pm_exec_path || "-",
    mode: p.pm2_env?.exec_mode || "-"
  }));
}
async function getOne(server, id) {
  const app = (await list(server)).find(p => String(p.id) === String(id));
  if (!app) throw new Error("Proses PM2 tidak ditemukan.");
  return app;
}
async function action(server, app, verb) {
  if (!["restart", "stop", "start"].includes(verb)) throw new Error("Aksi tidak diizinkan.");
  const target = String(app);
  if (!/^\d{1,6}$/.test(target)) throw new Error("ID PM2 tidak valid.");
  await runSSH(server, "pm2 " + verb + " " + target);
  return "PM2 " + verb + " berhasil untuk proses #" + target;
}
async function logs(server, app, type = "out") {
  const target = String(app);
  if (!/^\d{1,6}$/.test(target)) throw new Error("ID PM2 tidak valid.");
  if (!["out", "err"].includes(type)) throw new Error("Jenis log tidak valid.");
  const flag = type === "out" ? "--out" : "--err";
  const out = await runSSH(server, "pm2 logs " + target + " " + flag + " --lines " + config.MAX_LOG_LINES + " --nostream");
  return out.slice(-3500) || "(log kosong)";
}
module.exports = { list, getOne, action, logs };
