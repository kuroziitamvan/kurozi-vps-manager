const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "servers.json");

function loadServers() {
  const list = JSON.parse(fs.readFileSync(FILE, "utf8"));
  if (!Array.isArray(list)) throw new Error("servers.json harus berupa array.");
  for (const s of list) {
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(s.id || "")) throw new Error("ID server tidak valid.");
    if (!s.host || !s.username || !s.keyFile) throw new Error("Konfigurasi server belum lengkap.");
  }
  return list;
}
module.exports = { loadServers };