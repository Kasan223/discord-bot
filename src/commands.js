// src/commands.js
import {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState,
  getVoiceConnection,
} from '@discordjs/voice';
import {
  searchTracks,
  getDownloadUrl,
  formatDuration,
  isSpotifyUrl,
} from './spotix.js';
import {
  nowPlayingEmbed,
  playerButtons,
  loopButtons,
  searchEmbed,
  searchButtons,
  queueEmbed,
  queueButtons,
  errorEmbed,
  successEmbed,
  infoEmbed,
} from './embeds.js';
import { MusicQueue } from './MusicQueue.js';

// Map guildId → MusicQueue
export const queues = new Map();

function getOrCreateQueue(guildId) {
  if (!queues.has(guildId)) queues.set(guildId, new MusicQueue(guildId));
  return queues.get(guildId);
}

// ── Join helper ───────────────────────────────────────────────────────────────
async function ensureVoice(interaction) {
  const member = interaction.member;
  const vc = member?.voice?.channel;
  if (!vc) {
    await interaction.reply({ embeds: [errorEmbed('Masuk dulu ke voice channel!')], ephemeral: true });
    return null;
  }

  const existing = getVoiceConnection(interaction.guildId);
  if (existing) return existing;

  const conn = joinVoiceChannel({
    channelId: vc.id,
    guildId: vc.guild.id,
    adapterCreator: vc.guild.voiceAdapterCreator,
  });

  try {
    await entersState(conn, VoiceConnectionStatus.Ready, 10_000);
  } catch {
    conn.destroy();
    await interaction.reply({ embeds: [errorEmbed('Gagal join voice channel.')], ephemeral: true });
    return null;
  }

  return conn;
}

// ── Normalize raw track dari search/playlist ke format internal ───────────────
function normalizeTrack(raw) {
  return {
    id: raw.id,
    name: raw.name,
    url: raw.url || `https://open.spotify.com/track/${raw.id}`,
    artist: raw.artists?.[0]?.name || 'Unknown',
    artists: raw.artists,
    duration_ms: raw.duration_ms || 0,
    thumbnail: raw.album?.images?.[0]?.url || raw.thumbnail || null,
    download_url: raw.mp3_url || raw.download_url || null,
    dl_source: raw.dl_source || null,
  };
}

// ── Resolve download_url kalau belum ada ─────────────────────────────────────
async function resolveDownload(track) {
  if (track.download_url) return track;
  const dl = await getDownloadUrl(track.url);
  return {
    ...track,
    download_url: dl.download_url,
    thumbnail: track.thumbnail || dl.thumbnail,
    dl_source: dl.dl_source,
  };
}

// ── /play ─────────────────────────────────────────────────────────────────────
export async function handlePlay(interaction) {
  const query = interaction.options.getString('query');
  await interaction.deferReply();

  const conn = await ensureVoice(interaction);
  if (!conn) return;

  const queue = getOrCreateQueue(interaction.guildId);
  queue.subscribe(conn);

  // ── Detect tipe input ──
  if (isSpotifyUrl(query)) {
    // Langsung resolve kalau spotify track URL
    if (query.includes('/track/')) {
      try {
        await interaction.editReply({ embeds: [infoEmbed('🔄 Resolving track...')] });
        const dl = await getDownloadUrl(query);
        const track = {
          id: query.split('/track/')[1].split('?')[0],
          name: dl.title,
          url: query,
          artist: dl.artist,
          artists: [{ name: dl.artist }],
          duration_ms: 0,
          thumbnail: dl.thumbnail,
          download_url: dl.download_url,
          dl_source: dl.dl_source,
        };
        queue.enqueue(track);
        if (!queue.current) await queue.play();

        await interaction.editReply({
          embeds: [nowPlayingEmbed(queue)],
          components: [playerButtons(queue), loopButtons(queue)],
        });
      } catch (e) {
        await interaction.editReply({ embeds: [errorEmbed(`Gagal resolve track: ${e.message}`)] });
      }
      return;
    }

    // Playlist URL
    if (query.includes('/playlist/')) {
      return handlePlaylistUrl(interaction, query, queue);
    }

    await interaction.editReply({ embeds: [errorEmbed('Hanya support Spotify track/playlist URL.')] });
    return;
  }

  // ── Keyword search → tampil hasil pilihan ──
  try {
    await interaction.editReply({ embeds: [infoEmbed(`🔍 Searching: **${query}**...`)] });
    const results = await searchTracks(query, 5);

    if (!results.length) {
      await interaction.editReply({ embeds: [errorEmbed('Tidak ada hasil ditemukan.')] });
      return;
    }

    const normalized = results.map(normalizeTrack);

    // Simpan hasil search ke state sementara (collector akan handle)
    const msg = await interaction.editReply({
      embeds: [searchEmbed(normalized, query)],
      components: [searchButtons(normalized)],
    });

    // Button collector — timeout 30 detik
    const collector = msg.createMessageComponentCollector({
      filter: (i) => i.user.id === interaction.user.id,
      time: 30_000,
    });

    collector.on('collect', async (btnInt) => {
      await btnInt.deferUpdate();
      collector.stop();

      if (btnInt.customId === 'search_cancel') {
        await interaction.editReply({ embeds: [infoEmbed('Dibatalin.')], components: [] });
        return;
      }

      let toAdd = [];
      if (btnInt.customId === 'search_all') {
        toAdd = normalized;
      } else {
        const idx = parseInt(btnInt.customId.replace('search_pick_', ''));
        toAdd = [normalized[idx]];
      }

      // Resolve download URLs
      await interaction.editReply({ embeds: [infoEmbed(`⏳ Resolving ${toAdd.length} track(s)...`)], components: [] });

      const resolved = [];
      for (const t of toAdd) {
        try {
          resolved.push(await resolveDownload(t));
        } catch (e) {
          console.error(`[Resolve] Skip ${t.name}: ${e.message}`);
        }
      }

      if (!resolved.length) {
        await interaction.editReply({ embeds: [errorEmbed('Semua track gagal di-resolve.')] });
        return;
      }

      queue.enqueue(...resolved.length === 1 ? [resolved[0]] : []);
      if (resolved.length > 1) queue.enqueueMany(resolved);

      const wasIdle = !queue.current;
      if (wasIdle) await queue.play();

      const embed = nowPlayingEmbed(queue);
      const added = resolved.length > 1
        ? `✅ **${resolved.length} tracks** ditambahkan ke queue.`
        : null;

      await interaction.editReply({
        embeds: added ? [infoEmbed(added), embed] : [embed],
        components: [playerButtons(queue), loopButtons(queue)],
      });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'time') {
        await interaction.editReply({ embeds: [infoEmbed('Timeout, pilihan dibatalin.')], components: [] }).catch(() => {});
      }
    });
  } catch (e) {
    await interaction.editReply({ embeds: [errorEmbed(`Error: ${e.message}`)] });
  }
}

// ── /play dengan playlist URL ──────────────────────────────────────────────
async function handlePlaylistUrl(interaction, url, queue) {
  const SPOTIX = process.env.SPOTIX_BASE_URL || 'https://spotix-zeta.vercel.app';
  const idMatch = url.match(/playlist\/([a-zA-Z0-9]+)/);
  if (!idMatch) {
    await interaction.editReply({ embeds: [errorEmbed('Playlist ID tidak valid.')] });
    return;
  }
  const id = idMatch[1];

  try {
    await interaction.editReply({ embeds: [infoEmbed('📋 Loading playlist...')] });

    const res = await fetch(`${SPOTIX}/api/playlist?id=${id}&dl=1`);
    const json = await res.json();

    if (!json.status) {
      await interaction.editReply({ embeds: [errorEmbed(json.message || 'Playlist tidak ditemukan.')] });
      return;
    }

    const tracks = json.data.tracks
      .filter((t) => t.download_url)
      .map((t) => ({
        id: t.id,
        name: t.name,
        url: t.url,
        artist: t.artists?.[0]?.name || 'Unknown',
        artists: t.artists,
        duration_ms: t.duration_ms || 0,
        thumbnail: null,
        download_url: t.download_url,
        dl_source: t.dl_source,
      }));

    if (!tracks.length) {
      await interaction.editReply({ embeds: [errorEmbed('Tidak ada track yang bisa di-resolve dari playlist.')] });
      return;
    }

    queue.enqueueMany(tracks);
    const wasIdle = !queue.current;
    if (wasIdle) await queue.play();

    await interaction.editReply({
      embeds: [
        infoEmbed(`✅ **${json.data.name}** — ${tracks.length}/${json.meta.total_tracks} tracks ditambahkan.`),
        nowPlayingEmbed(queue),
      ],
      components: [playerButtons(queue), loopButtons(queue)],
    });
  } catch (e) {
    await interaction.editReply({ embeds: [errorEmbed(`Gagal load playlist: ${e.message}`)] });
  }
}

// ── /queue ─────────────────────────────────────────────────────────────────
export async function handleQueue(interaction) {
  const queue = queues.get(interaction.guildId);
  if (!queue || queue.isIdle()) {
    await interaction.reply({ embeds: [infoEmbed('Queue kosong.')], ephemeral: true });
    return;
  }

  const page = 0;
  const totalPages = Math.max(1, Math.ceil(queue.tracks.length / 10));

  const msg = await interaction.reply({
    embeds: [queueEmbed(queue, page)],
    components: [queueButtons(queue, page, totalPages)],
    fetchReply: true,
  });

  const collector = msg.createMessageComponentCollector({ time: 60_000 });

  collector.on('collect', async (btnInt) => {
    await btnInt.deferUpdate();
    const id = btnInt.customId;

    let curPage = parseInt(id.split('_').pop()) || 0;

    if (id.startsWith('queue_prev_')) curPage = Math.max(0, curPage - 1);
    else if (id.startsWith('queue_next_')) curPage = Math.min(Math.ceil(queue.tracks.length / 10) - 1, curPage + 1);
    else if (id === 'queue_shuffle') {
      // Fisher-Yates shuffle
      for (let i = queue.tracks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
      }
      curPage = 0;
    } else if (id === 'queue_clear') {
      queue.clear();
      await btnInt.editReply({ embeds: [infoEmbed('Queue dihapus.')], components: [] });
      return;
    }

    const newTotal = Math.max(1, Math.ceil(queue.tracks.length / 10));
    await btnInt.editReply({
      embeds: [queueEmbed(queue, curPage)],
      components: [queueButtons(queue, curPage, newTotal)],
    });
  });
}

// ── /skip ──────────────────────────────────────────────────────────────────
export async function handleSkip(interaction) {
  const queue = queues.get(interaction.guildId);
  if (!queue?.current) {
    await interaction.reply({ embeds: [errorEmbed('Tidak ada yang diputar.')], ephemeral: true });
    return;
  }
  const skipped = queue.current.name;
  queue.skip();
  await interaction.reply({ embeds: [successEmbed(`Skipped: **${skipped}**`)] });
}

// ── /pause ─────────────────────────────────────────────────────────────────
export async function handlePause(interaction) {
  const queue = queues.get(interaction.guildId);
  if (!queue?.current) {
    await interaction.reply({ embeds: [errorEmbed('Tidak ada yang diputar.')], ephemeral: true });
    return;
  }
  if (queue.paused) {
    queue.resume();
    await interaction.reply({ embeds: [successEmbed('▶ Resumed.')] });
  } else {
    queue.pause();
    await interaction.reply({ embeds: [successEmbed('⏸ Paused.')] });
  }
}

// ── /volume ────────────────────────────────────────────────────────────────
export async function handleVolume(interaction) {
  const vol = interaction.options.getInteger('level');
  const queue = queues.get(interaction.guildId);
  if (!queue) {
    await interaction.reply({ embeds: [errorEmbed('Bot belum aktif di server ini.')], ephemeral: true });
    return;
  }
  queue.setVolume(vol);
  await interaction.reply({ embeds: [successEmbed(`🔊 Volume diset ke **${queue.volume}%**`)] });
}

// ── /stop ──────────────────────────────────────────────────────────────────
export async function handleStop(interaction) {
  const queue = queues.get(interaction.guildId);
  const conn = getVoiceConnection(interaction.guildId);
  if (queue) queue.stop();
  if (conn) conn.destroy();
  queues.delete(interaction.guildId);
  await interaction.reply({ embeds: [successEmbed('⏹ Stopped dan bot keluar dari voice.')] });
}

// ── /nowplaying ────────────────────────────────────────────────────────────
export async function handleNowPlaying(interaction) {
  const queue = queues.get(interaction.guildId);
  if (!queue?.current) {
    await interaction.reply({ embeds: [infoEmbed('Tidak ada yang diputar.')], ephemeral: true });
    return;
  }
  await interaction.reply({
    embeds: [nowPlayingEmbed(queue)],
    components: [playerButtons(queue), loopButtons(queue)],
  });
}

// ── /remove ────────────────────────────────────────────────────────────────
export async function handleRemove(interaction) {
  const queue = queues.get(interaction.guildId);
  const idx = interaction.options.getInteger('position') - 1;
  if (!queue || idx < 0 || idx >= queue.tracks.length) {
    await interaction.reply({ embeds: [errorEmbed('Posisi tidak valid.')], ephemeral: true });
    return;
  }
  const removed = queue.remove(idx);
  await interaction.reply({ embeds: [successEmbed(`Removed: **${removed.name}**`)] });
}

// ── /loop ──────────────────────────────────────────────────────────────────
export async function handleLoop(interaction) {
  const mode = interaction.options.getString('mode');
  const queue = queues.get(interaction.guildId);
  if (!queue) {
    await interaction.reply({ embeds: [errorEmbed('Bot belum aktif.')], ephemeral: true });
    return;
  }
  if (mode === 'track') {
    const on = queue.toggleLoop();
    await interaction.reply({ embeds: [successEmbed(`🔂 Loop track: **${on ? 'ON' : 'OFF'}**`)] });
  } else if (mode === 'queue') {
    const on = queue.toggleLoopQueue();
    await interaction.reply({ embeds: [successEmbed(`🔁 Loop queue: **${on ? 'ON' : 'OFF'}**`)] });
  } else {
    queue.looping = false;
    queue.loopQueue = false;
    await interaction.reply({ embeds: [successEmbed('Loop dimatiin.')] });
  }
}

// ── Button interaction handler (dari now-playing embed) ───────────────────
export async function handleButton(interaction) {
  const queue = queues.get(interaction.guildId);
  if (!queue) {
    await interaction.reply({ embeds: [errorEmbed('Queue tidak ada.')], ephemeral: true });
    return;
  }

  await interaction.deferUpdate();
  const id = interaction.customId;

  if (id === 'btn_pause') {
    queue.paused ? queue.resume() : queue.pause();
  } else if (id === 'btn_skip') {
    queue.skip();
    await new Promise((r) => setTimeout(r, 500)); // tunggu track ganti
  } else if (id === 'btn_vol_down') {
    queue.setVolume(queue.volume - 10);
  } else if (id === 'btn_vol_up') {
    queue.setVolume(queue.volume + 10);
  } else if (id === 'btn_stop') {
    const conn = getVoiceConnection(interaction.guildId);
    queue.stop();
    conn?.destroy();
    queues.delete(interaction.guildId);
    await interaction.editReply({ embeds: [successEmbed('⏹ Stopped.')], components: [] });
    return;
  } else if (id === 'btn_loop_track') {
    queue.toggleLoop();
  } else if (id === 'btn_loop_queue') {
    queue.toggleLoopQueue();
  }

  if (!queue.current) {
    await interaction.editReply({ embeds: [infoEmbed('Queue selesai.')], components: [] });
    return;
  }

  await interaction.editReply({
    embeds: [nowPlayingEmbed(queue)],
    components: [playerButtons(queue), loopButtons(queue)],
  });
}
