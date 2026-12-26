import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { config } from '../config.js';
import { initSession } from '../playback.js';

export function voiceTarget(message) {
  const vc = message.member?.voice?.channel;
  if (!vc) return null;
  return vc;
}

export function sameChannel(message, player) {
  const voiceId =
    message.member?.voice?.channelId ??
    message.member?.voice?.channel?.id ??
    message.guild?.voiceStates?.cache?.get?.(message.author?.id)?.channelId ??
    null;
  return Boolean(voiceId && player && player.voiceId === voiceId);
}

export async function requirePlayer(message, client) {
  const guildId = message.guild.id;
  const player = client.kazagumo.players.get(guildId);
  if (!player) {
    await message.reply('Tidak ada player aktif di voice channel ini.');
    return null;
  }
  if (!sameChannel(message, player)) {
    await message.reply('Kamu harus berada di voice channel yang sama dengan bot.');
    return null;
  }
  initSession(player);
  return player;
}

// Untuk stop/leave/autoplay: tetap bisa dipakai walau user sudah keluar voice.
export async function requireActivePlayer(message, client) {
  const player = client.kazagumo.players.get(message.guild.id);
  if (!player) {
    await message.reply('Tidak ada player aktif di server ini.');
    return null;
  }
  initSession(player);
  return player;
}

export async function ensurePlayer(message, client) {
  const guildId = message.guild.id;
  const vc = voiceTarget(message);
  if (!vc) {
    await message.reply('Masuk voice channel dulu.');
    return null;
  }
  const perms = vc.permissionsFor(message.guild.members.me);
  if (!perms?.has('Connect') || !perms?.has('Speak')) {
    await message.reply('Aku tidak punya izin Connect/Speak di voice channel itu.');
    return null;
  }
  let player = client.kazagumo.players.get(guildId);
  if (player && (player.data.get('stopped') || !player.voiceId)) {
    client.kazagumo.players.delete(guildId);
    player = null;
  }
  if (!client.kazagumo.shoukaku.getIdealNode() || (player && player.shoukaku.node.state !== 1)) {
    await message.reply('Koneksi audio sedang dipulihkan. Coba lagi sebentar.');
    return null;
  }
  if (!player) {
    player = await client.kazagumo.createPlayer({
      guildId,
      voiceId: vc.id,
      textId: message.channel.id,
      deaf: true,
      volume: config.defaultVolume,
    });
  } else if (player.voiceId !== vc.id) {
    await message.reply(`Sesi aktif di <#${player.voiceId}>. Masuk ke sana dulu.`);
    return null;
  }
  initSession(player);
  player.setTextChannel(message.channel.id);
  return player;
}

export function parseTime(str) {
  if (!str) return NaN;
  if (/^\d+$/.test(str)) return Number(str) * 1000;
  const parts = str.split(':').map(Number);
  if (parts.some(isNaN)) return NaN;
  let s = 0;
  for (const p of parts) s = s * 60 + p;
  return s * 1000;
}

export { ActionRowBuilder, ButtonBuilder, ButtonStyle };
