// src/embeds.js
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { formatDuration } from './spotix.js';

const COLOR_MAIN  = 0x1DB954; // spotify green
const COLOR_ERROR = 0xFF4444;
const COLOR_INFO  = 0x5865F2;
const COLOR_WARN  = 0xFFA500;

// ── Now Playing embed + buttons ─────────────────────────────────────────────
export function nowPlayingEmbed(queue) {
  const t = queue.current;
  if (!t) return null;

  const bar = progressBar(queue);

  const embed = new EmbedBuilder()
    .setColor(COLOR_MAIN)
    .setAuthor({ name: '♪ Now Playing' })
    .setTitle(t.name)
    .setURL(t.url || null)
    .setThumbnail(t.thumbnail || null)
    .addFields(
      { name: 'Artist', value: t.artist || t.artists?.[0]?.name || 'Unknown', inline: true },
      { name: 'Duration', value: formatDuration(t.duration_ms || 0), inline: true },
      { name: 'Volume', value: `${queue.volume}%`, inline: true },
      { name: 'Source', value: t.dl_source || '—', inline: true },
      { name: 'Loop', value: queue.looping ? '🔂 Track' : queue.loopQueue ? '🔁 Queue' : 'Off', inline: true },
      { name: 'Queue', value: `${queue.tracks.length} track(s) left`, inline: true },
    )
    .setFooter({ text: bar });

  return embed;
}

export function playerButtons(queue) {
  const isPaused = queue.paused;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_pause')
      .setLabel(isPaused ? '▶ Resume' : '⏸ Pause')
      .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('btn_skip')
      .setLabel('⏭ Skip')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('btn_vol_down')
      .setLabel('🔉 -10')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('btn_vol_up')
      .setLabel('🔊 +10')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('btn_stop')
      .setLabel('⏹ Stop')
      .setStyle(ButtonStyle.Danger),
  );
  return row;
}

export function loopButtons(queue) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_loop_track')
      .setLabel('🔂 Loop Track')
      .setStyle(queue.looping ? ButtonStyle.Success : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('btn_loop_queue')
      .setLabel('🔁 Loop Queue')
      .setStyle(queue.loopQueue ? ButtonStyle.Success : ButtonStyle.Secondary),
  );
  return row;
}

function progressBar(queue) {
  // simple text bar karena kita ga bisa track realtime posisi
  return `Vol: ${queue.volume}%  |  Source: ${queue.current?.dl_source || '—'}`;
}

// ── Search result embed ──────────────────────────────────────────────────────
export function searchEmbed(tracks, query) {
  const desc = tracks
    .map((t, i) => {
      const dur = formatDuration(t.duration_ms || 0);
      const artist = t.artists?.[0]?.name || 'Unknown';
      return `\`${i + 1}.\` **${t.name}** — ${artist} \`[${dur}]\``;
    })
    .join('\n');

  return new EmbedBuilder()
    .setColor(COLOR_INFO)
    .setAuthor({ name: `🔍 Search: ${query}` })
    .setDescription(desc)
    .setFooter({ text: 'Klik tombol di bawah buat pilih track, atau "All" buat antri semua' });
}

export function searchButtons(tracks) {
  // max 5 tracks → 1 row
  const row = new ActionRowBuilder();
  tracks.slice(0, 5).forEach((_, i) => {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`search_pick_${i}`)
        .setLabel(`${i + 1}`)
        .setStyle(ButtonStyle.Primary),
    );
  });
  row.addComponents(
    new ButtonBuilder()
      .setCustomId('search_all')
      .setLabel('All ➕')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('search_cancel')
      .setLabel('✖ Cancel')
      .setStyle(ButtonStyle.Danger),
  );
  return row;
}

// ── Queue embed ──────────────────────────────────────────────────────────────
export function queueEmbed(queue, page = 0) {
  const PER_PAGE = 10;
  const all = queue.tracks;
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
  const start = page * PER_PAGE;
  const slice = all.slice(start, start + PER_PAGE);

  const current = queue.current;
  let desc = '';

  if (current) {
    desc += `**▶ Now:** ${current.name} — ${current.artist || current.artists?.[0]?.name || '?'} \`[${formatDuration(current.duration_ms || 0)}]\`\n\n`;
  }

  if (slice.length === 0 && !current) {
    desc = '_Queue kosong._';
  } else {
    desc += slice
      .map((t, i) => {
        const n = start + i + 1;
        const dur = formatDuration(t.duration_ms || 0);
        const artist = t.artist || t.artists?.[0]?.name || 'Unknown';
        return `\`${n}.\` ${t.name} — ${artist} \`[${dur}]\``;
      })
      .join('\n');
  }

  return new EmbedBuilder()
    .setColor(COLOR_MAIN)
    .setTitle(`🎵 Queue — ${total} track(s)`)
    .setDescription(desc)
    .setFooter({ text: `Page ${page + 1}/${totalPages}  |  Vol: ${queue.volume}%  |  Loop: ${queue.looping ? 'Track' : queue.loopQueue ? 'Queue' : 'Off'}` });
}

export function queueButtons(queue, page, totalPages) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`queue_prev_${page}`)
      .setLabel('◀ Prev')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0),
    new ButtonBuilder()
      .setCustomId(`queue_next_${page}`)
      .setLabel('Next ▶')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1),
    new ButtonBuilder()
      .setCustomId('queue_shuffle')
      .setLabel('🔀 Shuffle')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('queue_clear')
      .setLabel('🗑 Clear')
      .setStyle(ButtonStyle.Danger),
  );
  return row;
}

// ── Simple helpers ───────────────────────────────────────────────────────────
export function errorEmbed(msg) {
  return new EmbedBuilder().setColor(COLOR_ERROR).setDescription(`❌ ${msg}`);
}

export function successEmbed(msg) {
  return new EmbedBuilder().setColor(COLOR_MAIN).setDescription(`✅ ${msg}`);
}

export function infoEmbed(msg) {
  return new EmbedBuilder().setColor(COLOR_INFO).setDescription(`ℹ️ ${msg}`);
}
