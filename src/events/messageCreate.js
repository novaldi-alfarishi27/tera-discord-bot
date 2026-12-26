import { routeCommand } from '../rotation.js';

// Routing per jenis command:
// - create  : play/join (butuh sesi baru atau lanjutkan sesi di voice channel yang sama)
// - active  : stop/leave/autoplay (boleh dipakai walau user sudah keluar voice)
// - session : sisanya (pause/skip/queue/volume/loop/dll, wajib ada bot di voice channel user)
// - any     : help (cukup satu bot yang menjawab)
const ROUTING = {
  help: 'any',
  play: 'create',
  join: 'create',
  stop: 'active',
  leave: 'active',
  autoplay: 'active',
};

function voiceIdOf(message) {
  return (
    message.member?.voice?.channelId ??
    message.member?.voice?.channel?.id ??
    message.guild?.voiceStates?.cache?.get?.(message.author.id)?.channelId ??
    null
  );
}

function routeNotice(reason, voiceId) {
  if (reason === 'all-busy') {
    return 'Semua bot sedang dipakai di voice channel lain. Tunggu salah satu selesai atau masuk ke voice channel yang sudah ada botnya.';
  }
  if (reason === 'ambiguous-session') {
    return 'Ada beberapa sesi aktif. Masuk ke voice channel yang ingin dihentikan, atau jalankan command di channel teks tempat panel sesi tersebut berada.';
  }
  if (reason === 'no-session') {
    return voiceId
      ? 'Tidak ada player aktif di voice channel kamu.'
      : 'Masuk ke voice channel yang ada botnya dulu.';
  }
  return null;
}

export function attachMessageHandler(client, clients, prefix, registry) {
  client.on('messageCreate', async (message) => {
    if (!message.content || message.author.bot || !message.guild) return;
    const currentPrefix = typeof prefix === 'function' ? prefix() : prefix;
    if (!currentPrefix || !message.content.startsWith(currentPrefix)) return;

    const [raw, ...args] = message.content.slice(currentPrefix.length).trim().split(/\s+/);
    const cmd = registry.resolve(raw);
    if (!cmd) return;

    const routing = cmd.routing ?? ROUTING[cmd.name] ?? 'session';
    const voiceId = voiceIdOf(message);
    const route = routeCommand(clients, message.guild.id, {
      routing,
      voiceId,
      channelId: message.channel.id,
    });

    // Hanya satu bot (target route) yang memproses command ini.
    if (!route.client || route.client !== client) return;

    const notice = routeNotice(route.reason, voiceId);
    if (notice) {
      await message.reply(notice).catch(() => {});
      return;
    }

    try {
      await cmd.run({ message, args, client, clients, commands: registry });
    } catch (err) {
      console.error(`[cmd:${cmd.name}] ${err.stack ?? err.message}`);
      message.reply(`Error: ${err.message}`).catch(() => {});
    }
  });
}
