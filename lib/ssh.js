const { Client } = require("ssh2");
const fs = require("fs");
const path = require("path");
const config = require("../config");

function quote(value) {
  return "'" + String(value).replace(/'/g, "'\\''") + "'";
}

function runSSH(server, command) {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    let stdout = "", stderr = "", done = false;
    const finish = (err, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      conn.end();
      err ? reject(err) : resolve(value);
    };
    const timer = setTimeout(() => finish(new Error("SSH timeout.")), config.SSH_TIMEOUT);
    conn.on("ready", () => conn.exec(command, (err, stream) => {
      if (err) return finish(err);
      stream.on("data", d => stdout += d.toString());
      stream.stderr.on("data", d => stderr += d.toString());
      stream.on("close", code => code === 0 ? finish(null, stdout) :
        finish(new Error((stderr || stdout || "Perintah gagal").slice(0, 1200))));
    })).on("error", err => finish(err));
    try {
      const keyPath = path.resolve(__dirname, "..", server.keyFile);
      const privateKey = fs.readFileSync(keyPath);
      conn.connect({
        host: server.host, port: Number(server.port || 22),
        username: server.username, privateKey,
        readyTimeout: config.SSH_TIMEOUT,
        hostVerifier: undefined
      });
    } catch (e) { finish(new Error("SSH key gagal dibaca: " + e.message)); }
  });
}

module.exports = { runSSH, quote };