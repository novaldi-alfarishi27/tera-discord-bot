# Music Bot (Jockie-style, multi-client + Components V2)

Satu backend Node.js menjalankan **N Discord bot ID** (default 3) di atas **satu node Lavalink v4**. Tiap bot punya `Client` + `Kazagumo` sendiri. **Satu guild bisa punya hingga N sesi musik bersamaan**: tiap voice channel dilayani bot yang berbeda, dan bot dipilih otomatis dari yang masih free. Sesi voice tetap dipegang bot yang sama sampai dihentikan.

Contoh: di 1 server ada 3 voice channel.
- User di **Voice 1** ketik `+play` → dilayani **tera 1**
- User di **Voice 2** ketik `+play` → dilayani **tera 2** (karena tera 1 sedang di Voice 1)
- User di **Voice 3** ketik `+play` → dilayani **tera 3**
- User di Voice 2 ketik `+skip` → otomatis diarahkan ke **tera 2**

Prefix: `+` (message command) + tombol interaktif. Tidak ada slash command.

Tersedia juga **web dashboard** di folder `web/` (siap deploy ke Vercel) untuk mengundang ketiga bot ke server dan mengubah konfigurasi tampilan/perilaku bot secara live tanpa restart.

## Fitur baru

- **Multi-sesi per guild**: routing berbasis voice channel (`routeCommand`). Bot yang sudah ada di voice channel user dipakai untuk command di channel itu; kalau belum ada, bot yang masih free otomatis dipilih untuk join. Kalau semua bot sedang dipakai di channel lain, bot membalas bahwa semua bot sibuk (tidak mencuri/mengganggu sesi lain).
- **Autoplay** aktif secara default. Saat antrian habis, bot mencari lagu terkait dari YouTube/Lavalink; kalau pencarian gagal, bot memutar ulang riwayat lagu. Pemutaran berhenti hanya saat `+stop`, `+leave`, atau tombol **Stop**.
- **24/7 voice**: bot tidak keluar dari voice channel saat channel kosong. Tidak ada idle disconnect. Bot tetap di voice sampai dihentikan manual.
- **Menu `+help`** memakai Components V2: banner header, deskripsi, statistik, thumbnail avatar, select kategori, dan tombol Website/Support di bagian paling bawah.
- **Now Playing player** memakai Components V2: thumbnail, progress bar 14 blok, timestamp, status, metadata, serta 3 baris tombol (transport, queue/lyrics/filters/volume/like, autoplay/stop/close). Progress bar diperbarui otomatis sesuai `PLAYER_UPDATE_MS`.
- **Konfigurasi `.env`**: nama, deskripsi, banner, avatar, warna aksen, label tombol player, tombol Website/Support, activity, autoplay, volume awal, dan interval panel.
- **Web dashboard**: halaman overview menampilkan status 3 bot, node Lavalink, jumlah server/sesi, dan tombol **Invite ke Server** per bot; halaman Konfigurasi menyediakan form lengkap + preview Components V2, simpan live, dan reset ke `.env`. Detail di bagian [Dashboard Web](#dashboard-web).

## Architecture

```
src/
  index.js          entry: baca .env + runtime config, buat N client, start API dashboard, bootstrap
  config.js         parsing .env (validasi URL, JSON tombol, warna, volume) + applyEditableConfig
  runtimeConfig.js  validasi, simpan/muat/hapus override dashboard (data/dashboard-config.json)
  dashboardServer.js HTTP API dashboard (Bearer auth): /api/status, /api/config, /api/health
  client.js         buildClient(token): discord.js Client + Kazagumo
  bootstrap.js      pasang event per client, login semua token
  rotation.js       routeCommand per voice channel (owner / free / all-busy), clientFor
  playback.js       autoplay, riwayat lagu, pencarian terkait, stopPlayer
  commands/         registry + satu file per command + autoplay.js
  events/
    ready.js        log ready + set activity
    messageCreate.js  routing prefix + pemilihan satu bot per command sesuai voice channel
    interactionCreate.js  tombol player, queue, select kategori help
    kazagumo.js     playerStart, playerEmpty (autoplay), error/stuck/closed
    index.js        pemasangan event (tanpa voiceStateUpdate)
  ui/
    format.js       track key, fmt waktu, progress bar, escape markdown
    helpers.js      requirePlayer, ensurePlayer, parseTime
    playerView.js   Container player/idle/stopped + 3 baris tombol
    queueView.js    Container queue + pagination
    helpView.js     Container help + select kategori + link buttons
    panel.js        simpan referensi panel, update, ticker progress
    embed lama (embeds.js) sudah dihapus
web/
  index.html        dashboard SPA (tanpa build step, aset statis)
  assets/app.js     logika overview, invite, form konfigurasi, preview, toast
  assets/styles.css styling dashboard (tema gelap, responsif)
  api/status.js     Vercel Function: proxy GET /api/status ke bot API
  api/config.js     Vercel Function: proxy GET/PUT/POST/DELETE /api/config ke bot API
  lib/botApi.js     pemanggil bot API server-side (BOT_API_URL + BOT_API_KEY)
  vercel.json       konfigurasi function maxDuration
test/
  selftest.js       assert command, autoplay, rotation, UI V2, runtime config, HTTP API
```

- **Rotation per voice channel**: `routeCommand()` adalah inti routing multi-bot:
  - `play`/`join` di voice channel yang sudah punya bot → bot itu yang dipakai.
  - `play`/`join` di voice channel baru → pilih bot di guild yang belum memegang player (paling sedikit beban player).
  - `pause`/`skip`/`queue`/`volume`/`loop`/`seek`/`shuffle`/`previous`/`nowplaying` → hanya bot yang ada di voice channel user.
  - `stop`/`leave`/`autoplay` → owner voice channel user; kalau user sudah keluar voice, pakai satu-satunya sesi aktif atau sesi yang panel/channel teksnya cocok.
  - `help` → hanya satu bot yang menjawab (tidak 3x).
  - Semua bot terpakai di channel lain → balasan "Semua bot sedang dipakai..." tanpa mengganggu sesi yang berjalan.
- **Batas sesi**: 1 bot hanya bisa berada di 1 voice channel per guild (batasan Discord/Kazagumo), jadi 3 bot = maksimal 3 sesi musik bersamaan di 1 server. Ketiga bot harus di-invite ke guild yang sama.
- **Shared Lavalink**: node default sudah diarahkan ke `freelavalinkvinster.in:9018`. Tambah node lain dengan menambah entri di array `nodes` pada `client.js`.

## Requirements

- Node.js >= 20 (butuh `fetch` dan `AbortSignal.timeout`)
- Node Lavalink v4 (default `.env.example` sudah diisi node shared; untuk produksi sebaiknya node sendiri)
- Tiap bot: **Message Content** + **Server Members** intent aktif, permission **Connect** + **Speak** di voice channel

## Setup

```bash
cp .env.example .env
# edit .env: TOKENS=token1,token2,token3 dan nilai branding
npm install
npm start
```

## Konfigurasi `.env`

| Key | Fungsi |
|---|---|
| `TOKENS` | Token bot dipisah koma (3 token = 3 bot ID) |
| `PREFIX` | Prefix command, default `+` |
| `BOT_NAME` | Nama yang ditampilkan di menu help |
| `BOT_DESCRIPTION` | Deskripsi bot di menu help |
| `BOT_ACTIVITY` | Activity/presence Discord, default `+help \| Music` |
| `HEADER_URL` | URL gambar banner (http/https); kosong = tanpa banner |
| `AVATAR_URL` | URL avatar untuk thumbnail help; kosong = avatar Discord bot |
| `ACCENT_COLOR` | Warna aksen container (hex tanpa `#`), default `e4addb` |
| `WEBSITE_BUTTON` / `WEBSITE_URL` | Label + URL tombol Website (ditaruh paling bawah) |
| `SUPPORT_BUTTON` / `SUPPORT_URL` | Label + URL tombol Support (ditaruh paling bawah) |
| `PLAYER_BUTTONS` | JSON label tombol player. Key: `previous`, `pause`, `resume`, `skip`, `loop`, `shuffle`, `queue`, `lyrics`, `filters`, `volume`, `like`, `autoplay`, `stop`, `close` |
| `AUTOPLAY` | `true`/`false`; default `true` |
| `DEFAULT_VOLUME` | Volume awal 0–200, default `100` |
| `PLAYER_UPDATE_MS` | Interval refresh panel player (ms), default `5000`, minimal `2000` |
| `LAVA_NAME` | Nama node |
| `LAVA_URL` | `host:port` |
| `LAVA_AUTH` | Password node |
| `LAVA_SECURE` | `true` jika memakai TLS |
| `DASHBOARD_API_KEY` | API key acak panjang untuk web dashboard. Kosong = API dashboard nonaktif |
| `DASHBOARD_PORT` | Port HTTP API dashboard (samakan dengan allocation Pterodactyl). Kosong = `SERVER_PORT` / `PORT` / `3001` |
| `DASHBOARD_CONFIG_PATH` | Opsional, lokasi file override config dashboard (default `data/dashboard-config.json`) |

Contoh `PLAYER_BUTTONS` ada di `.env.example`. Tombol Website/Support hanya muncul jika URL-nya valid `http://` atau `https://`.

Token ketiga bot, `LAVA_AUTH`, dan seluruh koneksi Lavalink **hanya** diatur lewat `.env` / Environment Variables Pterodactyl, tidak bisa diubah dari dashboard.

## Dashboard Web

Dashboard terdiri dari dua bagian:

- **Web statis + Vercel Functions** di folder `web/` (tanpa framework/build step), deploy ke Vercel dengan Root Directory `web`.
- **HTTP API kecil** yang berjalan di dalam proses bot (Pterodactyl). Vercel tidak perlu mengakses filesystem bot; Vercel Function mem-proxy request server-side memakai `BOT_API_URL` + `BOT_API_KEY`, jadi API key dan token bot tidak pernah sampai ke browser.

Fitur dashboard:

- **Overview**: status tiap bot (online/offline, server, sesi, ping, lagu yang diputar), total server unik, total sesi, status koneksi node Lavalink, uptime backend, prefix aktif, dan daftar command. Kartu tiap bot punya tombol **Invite ke Server** + **Salin** link invite (memakai client ID bot dan permission `3230720`).
- **Konfigurasi**: form untuk prefix, nama, deskripsi, activity/presence, URL header/banner, URL avatar, warna aksen, label + URL tombol Website/Support, 14 label tombol player, autoplay default, volume default, dan interval update panel. Ada **preview Components V2** yang ikut berubah saat form diedit.
- **Simpan live tanpa restart**: perubahan divalidasi di bot, disimpan atomik ke `data/dashboard-config.json`, lalu diterapkan ke objek `config` yang sedang dipakai. Prefix baru berlaku untuk pesan berikutnya, presence/activity langsung diperbarui, ticker panel membaca ulang interval baru. Sesi yang sudah berjalan tetap memakai setting autoplay/volume yang tersimpan di sesinya.
- **Kembalikan ke `.env`**: menghapus file override dan memuat ulang nilai dari environment, lalu memperbarui presence.

### Endpoint bot API

Bind default `0.0.0.0` di `DASHBOARD_PORT`. Semua endpoint `/api/*` (kecuali `/api/health`) wajib header `Authorization: Bearer <DASHBOARD_API_KEY>`.

| Method | Path | Fungsi |
|---|---|---|
| `GET` | `/api/health` | Cek murah tanpa auth untuk memastikan proses & port hidup |
| `GET` | `/api/status` | Status bot, guild, sesi, ping, node Lavalink, prefix, `commandCount`, `persisted` |
| `GET` | `/api/config` | Konfigurasi editable yang sedang aktif (`{ ok, config, meta }`) |
| `PUT` / `POST` | `/api/config` | Patch parsial (field yang tidak dikirim dipertahankan); validasi ketat, balasan `400 { ok:false, errors:[...] }` bila invalid |
| `DELETE` | `/api/config` | Hapus override dan kembali ke nilai `.env` |

Respons status tidak pernah menyertakan token bot, `LAVA_AUTH`, maupun `DASHBOARD_API_KEY`. Body request config dibatasi 64 KB. CORS tidak dibuka; hanya Vercel Function yang memanggil API ini.

### Deploy bot di Pterodactyl

1. Buat server Node.js di Pterodactyl dan pastikan ada **allocation port publik** (catat `IP:PORT` allocation). Bot tidak membuka koneksi lain selain port `DASHBOARD_PORT`, jadi 1 allocation cukup untuk bot + API dashboard (Lavalink berjalan di node eksternal).
2. Upload/clone repo ini, lalu jalankan `npm install`.
3. Isi `.env` (lihat `.env.example`), minimal:
   - `TOKENS=token1,token2,token3`
   - `DASHBOARD_API_KEY=<string acak panjang, mis. hasil openssl rand -hex 32>`
   - `DASHBOARD_PORT=<PORT allocation Pterodactyl>`
   - `LAVA_*` (default sudah ke node shared; ganti dengan node sendiri untuk produksi)
4. Start dengan `npm start`. Log akan menampilkan `[dashboard] API aktif di http://0.0.0.0:<port>`.
5. Verifikasi dari internet: `http://IP:PORT/api/health` mengembalikan `{"ok":true,...}`, dan `http://IP:PORT/api/status` tanpa Bearer mengembalikan `401`.

Catatan: jika panel memblokir akses langsung ke allocation, gunakan reverse proxy HTTPS (Nginx/Cloudflare Tunnel) di depan `IP:PORT` lalu pakai URL HTTPS itu sebagai `BOT_API_URL`. Pastikan `DASHBOARD_PORT` tidak bentrok dengan port allocation lain.

### Deploy dashboard di Vercel

1. Import repo GitHub ini di Vercel.
2. Set **Root Directory** ke `web` (Framework Preset: *Other*, tanpa build command / output directory).
3. Tambahkan Environment Variables di Vercel:
   - `BOT_API_URL` = `http://IP:PORT` allocation bot (atau `https://domain-proxy`), tanpa trailing slash.
   - `BOT_API_KEY` = nilai yang sama persis dengan `DASHBOARD_API_KEY` di bot.
4. Deploy, lalu buka URL Vercel. Jika env diubah setelah deploy, lakukan **Redeploy** agar function memakai nilai baru.
5. Di halaman Overview, klik **Invite ke Server** untuk ketiga bot dan pilih server Discord yang sama. Setelah itu atur tampilan di halaman Konfigurasi lalu **Simpan Perubahan**.

Variabel Vercel hanya `BOT_API_URL` dan `BOT_API_KEY`; jangan pernah menaruh token bot di Vercel atau di kode frontend. Semua panggilan ke bot API dilakukan dari server Vercel dengan timeout 10 detik (batas function `vercel.json`).

### Troubleshooting dashboard

- **"BOT_API_URL / BOT_API_KEY belum di-set"**: env Vercel belum diisi atau belum redeploy.
- **401 Unauthorized**: `BOT_API_KEY` di Vercel berbeda dengan `DASHBOARD_API_KEY` di bot.
- **504 / timeout / fetch failed**: bot mati, `DASHBOARD_PORT` bukan allocation yang benar, URL salah protocol (http vs https), atau firewall/Pterodactyl tidak membuka port. Cek `http://IP:PORT/api/health` dari luar.
- **Invite belum tersedia**: bot belum login (token salah / Message Content Intent belum aktif), jadi client ID belum diketahui. Perbaiki login lalu refresh dashboard.
- **Konfigurasi tidak bertahan setelah restart**: pastikan folder `data/` dapat ditulis di server bot; file override ada di `data/dashboard-config.json`.

## Commands

Prefix `+`. `+help` membuka menu; `+help <command>` menampilkan detail.

| Command | Aliases | Deskripsi |
|---|---|---|
| `help` | `h`, `commands` | Menu bantuan Components V2 |
| `play <judul/url>` | `p` | Cari/URL lalu putar (mendukung playlist) |
| `pause` | | Pause/resume |
| `skip` | `s`, `next` | Lewati lagu |
| `stop` | | Hentikan, matikan sesi, keluar dari voice |
| `queue [halaman]` | `q` | Lihat antrian (paged) |
| `nowplaying` | `np`, `current` | Tampilkan player panel |
| `volume <0-200>` | `vol` | Atur volume |
| `loop [none/track/queue]` | `repeat` | Atur mode loop |
| `shuffle` | `acak` | Acak antrian |
| `seek <detik|mm:ss>` | | Seek lagu |
| `join` | | Join voice channel kamu |
| `leave` | `dc`, `disconnect` | Keluar dari voice |
| `previous` | `prev`, `back` | Putar lagu sebelumnya |
| `autoplay [on|off|toggle]` | `ap` | Nyalakan/matikan autoplay |

## Tombol player

- **Baris 1**: `⏮` previous, `⏸/▶` pause/resume, `⏭` skip, `🔁` loop, `🔀` shuffle
- **Baris 2**: Queue, Lyrics, Filters, `🔊` volume, Like
- **Baris 3**: Autoplay, Stop, Close

Perilaku tombol:

- Pause, loop, autoplay, volume langsung mengedit panel.
- Previous/skip memakai `deferUpdate`; panel di-refresh oleh event `playerStart`/`playerEmpty`.
- Queue membuka panel antrian ephemeral dengan tombol Prev/Next/Close.
- Lyrics mengambil dari `api.lyrics.ovh` (best-effort, 6 detik timeout).
- Filters berputar `off → bassboost → nightcore → off`.
- Like saat ini hanya memberi info bahwa belum ada penyimpanan (tidak fake data).
- Close menghapus pesan panel tanpa menghentikan musik; Stop menghentikan musik dan keluar voice.

## Events

- `messageCreate` → prefix routing; hanya satu bot yang diproses per command, dipilih sesuai voice channel user dan bot yang free.
- `interactionCreate` → tombol player/queue dan select kategori help (tidak di-gate owner karena interaction hanya dikirim ke bot pemilik pesan).
- `kazagumo` → `playerStart` mencatat riwayat + update panel; `playerEmpty` menjalankan autoplay; `playerStuck` auto-skip; error lain di-log.
- **Tidak ada** `voiceStateUpdate`/idle-leave. Bot tetap di voice sampai `+stop`, `+leave`, tombol Stop, atau proses dimatikan.

## Verify

```bash
node test/selftest.js   # -> SELFTEST OK
```

Cakupan test:

- Registrasi command + alias (`p`, `np`, `ap`) + `parseTime`
- `seek` dengan player mock
- Autoplay memilih track baru dari hasil search
- Autoplay off tidak memutar dan tidak destroy player
- Fallback autoplay memutar ulang history saat search kosong
- `stopPlayer` menandai sesi berhenti, clear queue, destroy
- Routing multi-bot per voice channel: owner voice channel, pilih bot free untuk voice channel baru, `all-busy` saat semua terpakai, command sesi hanya ke owner, `help` hanya satu balasan, `stop` tanpa voice channel
- `messageCreate` dengan 3 bot mock: `+play` di voice channel baru hanya dijalankan bot free (dialihkan dari bot yang sibuk), `+skip` di channel tanpa bot dibalas sekali, `+help` dibalas tepat satu bot
- JSON Components V2: 3 baris tombol player, label default sesuai, queue ephemeral, help dengan header di atas, select kategori, thumbnail, dan tombol link di paling bawah
- Runtime config dashboard: validasi ketat (prefix, URL, warna, tombol, volume, interval), patch parsial, simpan/muat/reset `data/dashboard-config.json`, update live objek `config`, teks usage help mengikuti prefix dinamis
- HTTP API dashboard dengan mock 3 bot: `/api/health` tanpa auth, `/api/status` & `/api/config` menolak tanpa Bearer yang benar, status/totals/Lavalink benar, tidak membocorkan token/API key/`LAVA_AUTH`, `PUT`/`POST`/`DELETE` config memperbarui file + `config` live + presence, payload invalid → 400, JSON rusak → 400, body > 64 KB → 413, method salah → 405, endpoint tak dikenal → 404

## Catatan

- Multi-sesi per guild butuh **semua bot di-invite ke server yang sama** dan masing-masing punya izin Connect + Speak di voice channel yang dituju.
- User yang berada di voice channel yang sama dengan sebuah bot akan memakai bot itu untuk `+play`; user di voice channel lain yang belum ada botnya akan dialihkan ke bot yang masih free.
- Autoplay memakai pencarian YouTube via Lavalink. Kalau hasil pencarian tidak ada, riwayat lagu diputar ulang supaya tidak berhenti. Kualitas rekomendasi tergantung node Lavalink/source.
- `+stop`, `+leave`, dan `+autoplay` tetap bisa dipakai walau kamu sudah keluar dari voice channel. Kalau hanya ada satu sesi aktif di guild, command diarahkan ke sesi itu; kalau ada beberapa sesi dan kamu tidak di voice channel, command diarahkan ke sesi yang panel/channel teksnya sama dengan tempat command diketik.
- Node shared publik bisa lag/down dan rate-limited. Untuk produksi, jalankan node Lavalink sendiri lalu ganti `LAVA_*`.
- Username/avatar akun bot tetap diatur dari Discord Developer Portal; `BOT_NAME`, `AVATAR_URL`, dan `HEADER_URL` mengatur tampilan pesan/menu bot.
- Setelah `+stop`, pemain dihapus. `+play` berikutnya membuat sesi baru (bisa ditangani bot yang sama atau bot lain yang lebih ringan).
- Override dashboard disimpan di `data/dashboard-config.json` (folder `data/` di-ignore git). Hapus file itu atau tekan **Kembalikan ke .env** untuk reset. Setting `DEFAULT_VOLUME` dan `AUTOPLAY` hanya dipakai saat sesi player baru dibuat; sesi yang sedang berjalan tidak berubah.
- Dashboard hanya bisa mengundang bot yang sudah login (butuh client ID dari Discord). Selalu undang ketiga bot ke server yang sama agar 3 sesi musik paralel bisa berjalan.
