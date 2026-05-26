# 🎵 Discord Music Bot — Powered by Spotix API

Bot musik Discord yang bisa join voice channel, putar Spotify tracks/playlist, dan kontrol via slash command + tombol interaktif.

---

## ⚡ Fitur

| Fitur | Keterangan |
|---|---|
| `/play <keyword>` | Search lagu, muncul 5 hasil, pilih 1 atau "All" |
| `/play <spotify url>` | Langsung putar track atau seluruh playlist |
| `/queue` | Lihat antrian + pagination, shuffle, clear |
| `/skip` | Skip ke track berikutnya |
| `/pause` | Pause / resume |
| `/volume <0-150>` | Atur volume |
| `/stop` | Stop dan bot keluar dari voice |
| `/nowplaying` | Lihat track yang lagi main |
| `/remove <posisi>` | Hapus track dari queue |
| `/loop <track/queue/off>` | Toggle mode loop |
| **Tombol interaktif** | Pause, Skip, Vol±10, Stop, Loop — langsung dari embed |

---

## 🛠️ Setup

### 1. Install dependencies

```bash
npm install
```

> **Windows?** Kalau `@discordjs/opus` gagal build, install dulu:
> ```bash
> npm install --global --production windows-build-tools
> ```
> Atau pakai `mediaplex` sebagai alternatif opus.

### 2. Buat Discord Application & Bot

1. Buka [Discord Developer Portal](https://discord.com/developers/applications)
2. **New Application** → beri nama
3. Masuk ke tab **Bot** → klik **Add Bot**
4. Di bagian **Privileged Gateway Intents**, aktifkan:
   - ✅ `SERVER MEMBERS INTENT`
   - ✅ `VOICE STATES` (wajib)
5. Klik **Reset Token** → copy token-nya

### 3. Isi .env

```bash
cp .env.example .env
```

Edit `.env`:
```
DISCORD_TOKEN=token_bot_kamu_disini
CLIENT_ID=application_id_kamu_disini
```

> `CLIENT_ID` ada di tab **General Information** → Application ID.

### 4. Invite bot ke server

Buka URL ini (ganti `CLIENT_ID`):
```
https://discord.com/oauth2/authorize?client_id=CLIENT_ID&permissions=3147776&scope=bot+applications.commands
```

Permission yang dibutuhkan:
- `Connect` (join voice)
- `Speak` (putar audio)
- `Send Messages`
- `Use Slash Commands`

### 5. Deploy slash commands

Jalanin **sekali** sebelum start bot:
```bash
npm run deploy
```

> Slash commands global butuh ~1 jam untuk muncul di semua server.
> Kalau mau instan untuk testing, tambahkan guild ID ke deploy script.

### 6. Jalankan bot

```bash
npm start
```

---

## 📁 Struktur Project

```
discord-music-bot/
├── src/
│   ├── index.js          # Entry point, event handler
│   ├── commands.js       # Logic semua slash command
│   ├── MusicQueue.js     # Queue + audio player manager
│   ├── embeds.js         # Semua embed & button builder
│   ├── spotix.js         # Spotix API wrapper
│   ├── commandDefs.js    # Definisi slash commands
│   └── deploy-commands.js # Script deploy commands
├── .env.example
├── package.json
└── README.md
```

---

## 🔧 Troubleshooting

**Bot tidak mau join voice:**
- Pastikan bot punya permission `Connect` dan `Speak` di voice channel

**Musik tidak keluar suara:**
- Pastikan `ffmpeg-static` dan `@discordjs/opus` terinstall dengan benar
- Cek log error di terminal

**Slash command tidak muncul:**
- Pastikan sudah `npm run deploy`
- Tunggu maksimal 1 jam untuk propagasi global

**Rate limit dari Spotix API:**
- `/play` playlist besar mungkin lambat karena rate limit 10 req/menit untuk `/api/download`
- Bot otomatis antri resolve satu per satu

---

## 📝 Catatan

- Spotix API **tidak memerlukan API key** — semua public
- Rate limit per IP: max 20 req/menit untuk `/api/download`
- Bot auto-disconnect jika sendirian di voice channel >3 menit
- Volume support 0–150% (100% = normal, >100% boost)
