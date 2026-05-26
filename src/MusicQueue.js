// src/MusicQueue.js
import {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  StreamType,
} from '@discordjs/voice';

export class MusicQueue {
  constructor(guildId) {
    this.guildId = guildId;
    this.connection = null;
    this.player = createAudioPlayer();
    this.tracks = [];        // array of track objects
    this.current = null;     // track yang lagi main
    this.volume = 100;       // 0–150
    this.paused = false;
    this.looping = false;    // loop current track
    this.loopQueue = false;  // loop whole queue
    this.nowPlayingMsg = null; // message buat update embed

    this.player.on(AudioPlayerStatus.Idle, () => {
      this._playNext();
    });

    this.player.on('error', (err) => {
      console.error(`[Player Error] ${err.message}`);
      this._playNext();
    });
  }

  // ── Tambah track ke antrian ──────────────────────────────────────────
  enqueue(track) {
    this.tracks.push(track);
  }

  enqueueMany(tracks) {
    this.tracks.push(...tracks);
  }

  // ── Play track berikutnya ────────────────────────────────────────────
  async _playNext() {
    if (this.looping && this.current) {
      // loop track yang sama
      return this._startPlaying(this.current);
    }

    if (this.tracks.length === 0) {
      this.current = null;
      this.nowPlayingMsg = null;
      return;
    }

    const track = this.tracks.shift();

    if (this.loopQueue) {
      this.tracks.push(track); // taruh balik ke belakang
    }

    this.current = track;
    await this._startPlaying(track);
  }

  async _startPlaying(track) {
    try {
      const resource = createAudioResource(track.download_url, {
        inputType: StreamType.Arbitrary,
        inlineVolume: true,
      });
      resource.volume?.setVolumeLogarithmic(this.volume / 100);
      this._currentResource = resource;
      this.player.play(resource);

      // update now-playing embed kalau ada
      if (this.nowPlayingMsg && typeof this.nowPlayingMsg.update === 'function') {
        try { await this.nowPlayingMsg.update(); } catch (_) {}
      }
    } catch (err) {
      console.error(`[StartPlaying Error] ${err.message}`);
      this._playNext();
    }
  }

  // ── Controls ─────────────────────────────────────────────────────────
  async play() {
    if (this.current) {
      if (this.paused) return this.resume();
      return; // udah main
    }
    await this._playNext();
  }

  pause() {
    if (this.player.state.status === AudioPlayerStatus.Playing) {
      this.player.pause();
      this.paused = true;
      return true;
    }
    return false;
  }

  resume() {
    if (this.player.state.status === AudioPlayerStatus.Paused) {
      this.player.unpause();
      this.paused = false;
      return true;
    }
    return false;
  }

  skip() {
    this.player.stop(); // trigger Idle → _playNext
  }

  stop() {
    this.tracks = [];
    this.current = null;
    this.looping = false;
    this.loopQueue = false;
    this.player.stop();
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(150, vol));
    if (this._currentResource?.volume) {
      this._currentResource.volume.setVolumeLogarithmic(this.volume / 100);
    }
  }

  toggleLoop() {
    this.looping = !this.looping;
    if (this.looping) this.loopQueue = false;
    return this.looping;
  }

  toggleLoopQueue() {
    this.loopQueue = !this.loopQueue;
    if (this.loopQueue) this.looping = false;
    return this.loopQueue;
  }

  remove(index) {
    if (index < 0 || index >= this.tracks.length) return null;
    return this.tracks.splice(index, 1)[0];
  }

  clear() {
    this.tracks = [];
  }

  isIdle() {
    return !this.current && this.tracks.length === 0;
  }

  // Subscribe connection ke player
  subscribe(connection) {
    this.connection = connection;
    connection.subscribe(this.player);
  }

  destroy() {
    this.player.stop();
    this.connection?.destroy();
  }
}
