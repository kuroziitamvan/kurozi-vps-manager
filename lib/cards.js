const sharp = require("sharp");

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c =>
    ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;" }[c]));
}

async function makeServerCard(server, stats, pm2Count) {
  const svg = `<svg width="1000" height="560" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#111827"/><stop offset="1" stop-color="#202b3d"/>
  </linearGradient></defs>
  <rect width="1000" height="560" rx="34" fill="url(#bg)"/>
  <rect x="48" y="48" width="904" height="464" rx="24" fill="#ffffff" opacity=".045"/>
  <text x="85" y="120" fill="#94a3b8" font-size="25" font-family="Arial">KUROZI VPS MANAGER</text>
  <text x="85" y="190" fill="#ffffff" font-size="48" font-weight="bold" font-family="Arial">${esc(server.name)}</text>
  <text x="85" y="235" fill="#aab8ca" font-size="23" font-family="Arial">${esc(server.host)}</text>
  <circle cx="880" cy="115" r="12" fill="#34d399"/>
  <text x="850" y="160" text-anchor="end" fill="#6ee7b7" font-size="21" font-family="Arial">CONNECTED</text>
  <text x="85" y="320" fill="#94a3b8" font-size="22" font-family="Arial">CPU LOAD</text>
  <text x="85" y="375" fill="#ffffff" font-size="38" font-family="Arial">${esc(stats.cpu)}</text>
  <text x="390" y="320" fill="#94a3b8" font-size="22" font-family="Arial">MEMORY</text>
  <text x="390" y="375" fill="#ffffff" font-size="38" font-family="Arial">${esc(stats.ram)}</text>
  <text x="700" y="320" fill="#94a3b8" font-size="22" font-family="Arial">PM2 APPS</text>
  <text x="700" y="375" fill="#ffffff" font-size="38" font-family="Arial">${esc(pm2Count)}</text>
  <text x="85" y="465" fill="#64748b" font-size="18" font-family="Arial">Private server overview • Kurozi</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
module.exports = { makeServerCard };