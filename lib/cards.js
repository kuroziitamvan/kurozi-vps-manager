const sharp = require("sharp");
function esc(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\x27/g, "&apos;");
}
function base(content, height) {
  return '<svg width="1100" height="' + height + '" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1220"/><stop offset="1" stop-color="#1d2b40"/></linearGradient></defs>' +
    '<rect width="1100" height="' + height + '" rx="38" fill="url(#bg)"/>' +
    '<rect x="35" y="35" width="1030" height="' + (height - 70) + '" rx="28" fill="#ffffff" opacity=".045"/>' +
    '<text x="82" y="105" fill="#94a3b8" font-size="24" font-family="Arial" letter-spacing="4">KUROZI / VPS CONTROL</text>' + content + "</svg>";
}
async function makeServerCard(server, stats, apps) {
  const online = apps.filter(a => a.status === "online").length;
  const content =
    '<text x="82" y="190" fill="#ffffff" font-size="54" font-weight="bold" font-family="Arial">' + esc(server.name) + "</text>" +
    '<text x="82" y="235" fill="#91a4bd" font-size="25" font-family="Arial">' + esc(server.host) + "</text>" +
    '<rect x="850" y="150" width="165" height="52" rx="26" fill="#064e3b"/><text x="932" y="184" text-anchor="middle" fill="#6ee7b7" font-size="22" font-family="Arial">ONLINE</text>' +
    '<g font-family="Arial"><text x="82" y="330" fill="#94a3b8" font-size="22">CPU LOAD</text><text x="82" y="390" fill="#fff" font-size="42">' + esc(stats.cpu) + "</text>" +
    '<text x="420" y="330" fill="#94a3b8" font-size="22">MEMORY</text><text x="420" y="390" fill="#fff" font-size="42">' + esc(stats.ram) + "</text>" +
    '<text x="760" y="330" fill="#94a3b8" font-size="22">DISK</text><text x="760" y="390" fill="#fff" font-size="36">' + esc(stats.disk) + "</text>" +
    '<text x="82" y="485" fill="#94a3b8" font-size="22">PM2 ONLINE</text><text x="82" y="535" fill="#6ee7b7" font-size="34">' + online + " / " + apps.length + "</text>" +
    '<text x="420" y="485" fill="#94a3b8" font-size="22">UPTIME</text><text x="420" y="535" fill="#fff" font-size="28">' + esc(stats.uptime) + "</text></g>";
  return sharp(Buffer.from(base(content, 590))).png().toBuffer();
}
async function makeProcessCard(server, app) {
  const color = app.status === "online" ? "#34d399" : "#fb7185";
  const content =
    '<text x="82" y="190" fill="#ffffff" font-size="52" font-weight="bold" font-family="Arial">' + esc(app.name) + "</text>" +
    '<text x="82" y="235" fill="#91a4bd" font-size="24" font-family="Arial">' + esc(server.name) + " · PM2 #" + esc(app.id) + "</text>" +
    '<rect x="850" y="150" width="165" height="52" rx="26" fill="#ffffff" opacity=".10"/><text x="932" y="184" text-anchor="middle" fill="' + color + '" font-size="22" font-family="Arial">' + esc(app.status.toUpperCase()) + "</text>" +
    '<g font-family="Arial"><text x="82" y="330" fill="#94a3b8" font-size="22">CPU</text><text x="82" y="390" fill="#fff" font-size="42">' + esc(app.cpu) + "%</text>" +
    '<text x="420" y="330" fill="#94a3b8" font-size="22">MEMORY</text><text x="420" y="390" fill="#fff" font-size="42">' + esc(app.memory) + "</text>" +
    '<text x="760" y="330" fill="#94a3b8" font-size="22">RESTARTS</text><text x="760" y="390" fill="#fff" font-size="42">' + esc(app.restarts) + "</text>" +
    '<text x="82" y="485" fill="#94a3b8" font-size="22">STARTED</text><text x="82" y="535" fill="#fff" font-size="25">' + esc(app.uptime) + "</text></g>";
  return sharp(Buffer.from(base(content, 590))).png().toBuffer();
}
module.exports = { makeServerCard, makeProcessCard };