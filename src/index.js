// src/index.js
import { Client, GatewayIntentBits, Events } from 'discord.js';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

// ── Load .env manual ──────────────────────────────────────────────────────────
try {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(__dirname, '../.env');
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...vals] = trimmed.split('=');
    process.env[key.trim()] = vals.join('=').trim();
  }
} catch {}

import {
  handlePlay,
  handleQueue,
  handleSkip,
  handlePause,
  handleVolume,
  handleStop,
  handleNowPlaying,
  handleRemove,
  handleLoop,
  handleButton,
} from './commands.js';

// ── Bot init ──────────────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
  ],
});

client.once(Events.ClientReady, () => {
  console.log(`✅ Bot online sebagai ${client.user.tag}`);
  client.user.setActivity('🎵 /play untuk mulai', { type: 2 }); // type 2 = Listening
});

// ── Slash command router ──────────────────────────────────────────────────────
client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      switch (interaction.commandName) {
        case 'play':       return await handlePlay(interaction);
        case 'queue':      return await handleQueue(interaction);
        case 'skip':       return await handleSkip(interaction);
        case 'pause':      return await handlePause(interaction);
        case 'volume':     return await handleVolume(interaction);
        case 'stop':       return await handleStop(interaction);
        case 'nowplaying': return await handleNowPlaying(interaction);
        case 'remove':     return await handleRemove(interaction);
        case 'loop':       return await handleLoop(interaction);
      }
    }

    if (interaction.isButton()) {
      const id = interaction.customId;

      // Button dari search result (handled by collector di handlePlay)
      // — tidak perlu handle di sini, collector sudah handle

      // Button dari now-playing / loop
      if (
        id.startsWith('btn_') ||
        id.startsWith('btn_loop_') ||
        id.startsWith('queue_')
      ) {
        return await handleButton(interaction);
      }
    }
  } catch (err) {
    console.error('[InteractionCreate Error]', err);
    const errMsg = { embeds: [{ color: 0xFF4444, description: `❌ Error: ${err.message}` }], ephemeral: true };
    try {
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errMsg);
      } else {
        await interaction.reply(errMsg);
      }
    } catch {}
  }
});

// ── Auto-disconnect kalau sendirian di voice >3 menit ────────────────────────
import { getVoiceConnection } from '@discordjs/voice';
import { queues } from './commands.js';

setInterval(() => {
  for (const [guildId, queue] of queues) {
    const conn = getVoiceConnection(guildId);
    if (!conn) { queues.delete(guildId); continue; }

    const channel = client.channels.cache.get(conn.joinConfig.channelId);
    if (!channel) continue;

    const members = channel.members?.filter((m) => !m.user.bot).size ?? 1;
    if (members === 0) {
      console.log(`[AutoLeave] Sendirian di guild ${guildId}, disconnect.`);
      queue.destroy();
      queues.delete(guildId);
    }
  }
}, 3 * 60 * 1000);

// ── Login ─────────────────────────────────────────────────────────────────────
const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('❌ DISCORD_TOKEN tidak ditemukan di .env!');
  process.exit(1);
}

client.login(token);
