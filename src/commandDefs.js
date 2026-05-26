// src/commandDefs.js
import { SlashCommandBuilder } from 'discord.js';

export const commandDefs = [
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Putar musik — keyword pencarian atau Spotify URL (track/playlist)')
    .addStringOption((o) =>
      o.setName('query')
        .setDescription('Nama lagu, keyword, atau Spotify URL')
        .setRequired(true),
    ),

  new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Lihat antrian musik'),

  new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip ke track berikutnya'),

  new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pause atau resume musik'),

  new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Atur volume (0–150)')
    .addIntegerOption((o) =>
      o.setName('level')
        .setDescription('Level volume (0–150)')
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(150),
    ),

  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop musik dan bot keluar dari voice'),

  new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Lihat track yang sedang diputar'),

  new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Hapus track dari queue')
    .addIntegerOption((o) =>
      o.setName('position')
        .setDescription('Nomor posisi di queue (lihat /queue)')
        .setRequired(true)
        .setMinValue(1),
    ),

  new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Toggle mode loop')
    .addStringOption((o) =>
      o.setName('mode')
        .setDescription('Mode loop')
        .setRequired(true)
        .addChoices(
          { name: '🔂 Loop current track', value: 'track' },
          { name: '🔁 Loop seluruh queue', value: 'queue' },
          { name: '❌ Matiin loop', value: 'off' },
        ),
    ),
];
