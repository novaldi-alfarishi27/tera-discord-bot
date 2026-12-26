# Music Bot (Jockie-style, multi-client + Components V2)

Satu backend Node.js menjalankan **N Discord bot ID** (default 3) di atas **satu node Lavalink v4**. Tiap bot punya `Client` + `Kazagumo` sendiri. **Satu guild bisa punya hingga N sesi musik bersamaan**: tiap voice channel dilayani bot yang berbeda, dan bot dipilih otomatis dari yang masih free. Sesi voice tetap dipegang bot yang sama sampai dihentikan.

Contoh: di 1 server ada 3 voice channel.
- User di **Voice 1** ketik `+play` → dilayani **tera 1**
- User di **Voice 2** ketik `+play` → dilayani **tera 2** (karena tera 1 sedang di Voice 1)
- User di **Voice 3** ketik `+play` → dilayani **tera 3**
- User di Voice 2 ketik `+skip` → otomatis diarahkan ke **tera 2**

Prefix: `+` (message command) + tombol interaktif. Tidak ada slash command.

## Fitur baru

- **Multi-sesi per guild**: routing berbasis voice channel (`routeCommand`). Bot yang sudah ada di voice channel user dipakai untuk command di channel itu; kalau belum ada, bot yang masih free otomatis dipilih untuk join. Kalau semua bot sedang dipakai di channel lain, bot membalas bahwa semua bot sibuk (tidak mencuri/mengganggu sesi lain).
- **Autoplay** aktif secara default. Saat antrian habis, bot mencari lagu terkait dari YouTube/Lavalink; kalau pencarian gagal, bot memutar ulang riwayat lagu. Pemutaran berhenti hanya saat `+stop`, `+leave`, atau tombol **Stop**.
- **24/7 voice**: bot tidak keluar dari voice channel saat channel kosong. Tidak ada idle disconnect. Bot tetap di voice sampai dihentikan manual.
- **Menu `+help`** memakai Components V2: banner header, deskripsi, statistik, thumbnail avatar, select kategori, dan tombol Website/Support di bagian paling bawah.
- **Now Playing player** memakai Components V2: thumbnail, progress bar 14 blok, timestamp, status, metadata, serta 3 baris tombol (transport, queue/lyrics/filters/volume/like, autoplay/stop/close). Progress bar diperbarui otomatis sesuai `PLAYER_UPDATE_MS`.
- **Konfigurasi `.env`**: nama, deskripsi, banner, avatar, warna aksen, label tombol player, tombol Website/Support, activity, autoplay, volume awal, dan interval panel.

## Architecture

```
src/
  index.js          entry: baca .env, buat N client, bootstrap
  config.js         parsing .env (validasi URL, JSON tombol, warna, volume)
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
test/
  selftest.js       assert command, autoplay, rotation, dan struktur UI V2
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

Contoh `PLAYER_BUTTONS` ada di `.env.example`. Tombol Website/Support hanya muncul jika URL-nya valid `http://` atau `https://`.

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

## Catatan

- Multi-sesi per guild butuh **semua bot di-invite ke server yang sama** dan masing-masing punya izin Connect + Speak di voice channel yang dituju.
- User yang berada di voice channel yang sama dengan sebuah bot akan memakai bot itu untuk `+play`; user di voice channel lain yang belum ada botnya akan dialihkan ke bot yang masih free.
- Autoplay memakai pencarian YouTube via Lavalink. Kalau hasil pencarian tidak ada, riwayat lagu diputar ulang supaya tidak berhenti. Kualitas rekomendasi tergantung node Lavalink/source.
- `+stop`, `+leave`, dan `+autoplay` tetap bisa dipakai walau kamu sudah keluar dari voice channel. Kalau hanya ada satu sesi aktif di guild, command diarahkan ke sesi itu; kalau ada beberapa sesi dan kamu tidak di voice channel, command diarahkan ke sesi yang panel/channel teksnya sama dengan tempat command diketik.
- Node shared publik bisa lag/down dan rate-limited. Untuk produksi, jalankan node Lavalink sendiri lalu ganti `LAVA_*`.
- Username/avatar akun bot tetap diatur dari Discord Developer Portal; `BOT_NAME`, `AVATAR_URL`, dan `HEADER_URL` mengatur tampilan pesan/menu bot.
- Setelah `+stop`, pemain dihapus. `+play` berikutnya membuat sesi baru (bisa ditangani bot yang sama atau bot lain yang lebih ringan).
