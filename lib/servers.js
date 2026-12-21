const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "servers.json");

function loadServers() {
  const list = JSON.parse(fs.readFileSync(FILE, "utf8"));
  if (!Array.isArray(list)) throw new Error("servers.json harus berupa array.");
  const ids = new Set();
  for (const s of list) {
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(s.id || "") || ids.has(s.id)) throw new Error("ID server tidak valid atau duplikat.");
    ids.add(s.id);
    if (!s.host || !s.username || !s.keyFile) throw new Error("Konfigurasi server belum lengkap.");
    if (!/^keys\\/[a-zA-Z0-9_.-]{1,80}$/.test(s.keyFile)) throw new Error("keyFile harus menunjuk file di folder keys/.");
  }
  return list;
}
function saveServers(list) {
  if (!Array.isArray(list)) throw new Error("Data server tidak valid.");
  fs.writeFileSync(FILE, JSON.stringify(list, null, 2) + "\\n", { mode: 0o600 });
}
module.exports = { loadServers, saveServers };
