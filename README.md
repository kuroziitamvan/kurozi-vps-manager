# Kurozi VPS Manager

Private Telegram control bot untuk multi VPS via SSH key. Fitur: server dashboard PNG, PM2 process cards, status refresh, PM2 output/error logs, start/stop/restart dengan konfirmasi, pagination, wizard tambah VPS, dan whitelist owner.

## Setup
- Node.js 18+
- Jalankan `npm install`
- Salin `.env.example` menjadi `.env`; isi BOT_TOKEN dan OWNER_ID.
- Buat folder `keys/` dan taruh private SSH key di sana. Jangan pernah commit key atau .env.
- Edit `servers.json` atau tambah VPS melalui menu bot.
- Pasang public key ke `~/.ssh/authorized_keys` pada setiap VPS.
- Pastikan PM2 dan utilitas Linux `top`, `free`, `df`, `uptime` tersedia di VPS.
- Jalankan `npm start`.

## SSH key
Di mesin bot: `ssh-keygen -t ed25519 -f keys/id_ed25519`. Salin isi `keys/id_ed25519.pub` melalui menu Public SSH Key lalu tambahkan ke server target. Private key hanya disimpan di mesin bot.

## Tambah VPS dari Telegram
Pilih Add VPS, lalu masukkan nama, host, port, username, dan nama file private key yang sudah tersedia di folder keys/. Wizard tidak mengirim atau menyimpan private key melalui Telegram.

## Security
- Repository harus Private.
- Jangan commit `.env`, private key, atau token.
- Bot hanya menerima perintah dari OWNER_ID.
- Aksi PM2 dibatasi ke start/stop/restart dan memerlukan konfirmasi.
- Tidak ada arbitrary shell terminal dari Telegram.
- Gunakan user SSH non-root dengan hak minimum yang diperlukan dan batasi akses SSH berdasarkan IP bot bila memungkinkan.

## Limitasi
Monitoring merupakan snapshot saat tombol ditekan, bukan stream real-time. Tombol Refresh mengambil data terbaru. Log PM2 menampilkan cuplikan terakhir sesuai MAX_LOG_LINES.
