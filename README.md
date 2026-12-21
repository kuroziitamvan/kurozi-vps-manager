# Kurozi VPS Manager

Private Telegram bot untuk mengelola beberapa VPS melalui SSH key, termasuk dashboard gambar dan PM2 manager.

## Fitur
- Whitelist satu Telegram owner ID.
- Multi VPS melalui `servers.json`.
- SSH key authentication; tidak menyimpan password.
- Dashboard server berupa PNG yang dirender dengan JavaScript + Sharp.
- PM2 list/status, start, stop, restart, dan logs.
- Tidak menyediakan arbitrary shell terminal dari Telegram; aksi dibatasi untuk mengurangi risiko.

## Setup
1. Install Node.js 18+ pada mesin bot.
2. Jalankan `npm install`.
3. Salin `.env.example` menjadi `.env`, lalu isi BOT_TOKEN dan OWNER_ID.
4. Masukkan private SSH key tiap VPS ke folder `keys/`. Jangan commit key ke Git.
5. Edit `servers.json` sesuai detail VPS.
6. Pasang public key pasangannya ke `~/.ssh/authorized_keys` pada tiap VPS.
7. Pastikan PM2 terpasang pada VPS tujuan.
8. Jalankan `npm start`.

## Membuat SSH key
Contoh: `ssh-keygen -t ed25519 -f keys/vps-utama_ed25519`. Simpan private key hanya di mesin bot. Pasang isi file `.pub` ke server tujuan. Jangan kirim private key melalui Telegram atau mengunggahnya ke GitHub.

## Konfigurasi server
Setiap objek di `servers.json` memerlukan `id` unik, `name`, `host`, `port`, `username`, dan `keyFile`. Tambahkan objek baru ke array untuk VPS tambahan.

## Keamanan
- Jadikan repository **Private**.
- Jangan pernah commit `.env`, private key, token, atau credential.
- Gunakan akun Linux terbatas dengan izin seperlunya; hindari root jika tidak dibutuhkan.
- Bot membatasi aksi ke Telegram OWNER_ID.
- Fitur remote arbitrary shell sengaja tidak disediakan.
- Batasi akses jaringan SSH server hanya dari IP mesin bot bila memungkinkan.

## Catatan
Dashboard memakai utilitas Linux standar (`top`, `free`, `df`). PM2 harus sudah terpasang pada setiap VPS tujuan.
