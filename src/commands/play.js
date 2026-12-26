import { define } from './registry.js';
import { searchAudio } from '../lavalink.js';
import { ensurePlayer } from '../ui/helpers.js';
import { replyWithPanel } from '../ui/panel.js';
import { bumpAutoplayToken } from '../playback.js';

define({
  name: 'play',
  aliases: ['p'],
  description: 'Putar lagu dari URL atau pencarian.',
  usage: '+play <judul/url>',
  category: 'musik',
  run: async ({ message, args, client }) => {
    if (!args.length) return message.reply('Masukkan judul atau URL.');
    const query = args.join(' ');
    const player = await ensurePlayer(message, client);
    if (!player) return;

    let result;
    try {
      result = await searchAudio(client, player, query, message.author);
    } catch (err) {
      return message.reply(`Gagal mencari: ${err.message}`);
    }
    if (!result.tracks.length) return message.reply('Tidak ada hasil.');

    // Pengguna mengalahkan pencarian autoplay yang mungkin sedang berjalan.
    bumpAutoplayToken(player);
    player.data.set('autoplayBusy', false);
    player.data.set('stopped', false);

    const tracks = result.type === 'PLAYLIST' ? result.tracks : [result.tracks[0]];
    for (const t of tracks) player.queue.add(t);

    if (!player.playing && !player.paused) {
      try {
        await player.play();
      } catch (err) {
        return message.reply(`Gagal memutar: ${err.message}`);
      }
      return replyWithPanel(message, player);
    }

    const msg = result.type === 'PLAYLIST'
      ? `Menambahkan playlist **${result.playlistName}** (${tracks.length} lagu) ke antrian.`
      : `Menambahkan **${tracks[0].title}** ke antrian (posisi ${player.queue.size}).`;
    return message.reply(msg);
  },
});
