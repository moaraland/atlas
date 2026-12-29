import {
  SOUNDTRACK,
  findLoopRegion,
  getSoundtrackUrl,
  isLikelyAudioResponse,
} from './soundtrackConfig.js';

function decodeAudioData(ctx, arrayBuffer) {
  const copy = arrayBuffer.slice(0);
  return new Promise((resolve, reject) => {
    const result = ctx.decodeAudioData(copy, resolve, reject);
    if (result && typeof result.then === 'function') {
      result.then(resolve, reject);
    }
  });
}

// Trilha principal em arquivo: fade-in suave, loop com crossfade e saída
// ligada ao master do AudioEngine (mute / hush / volume passam a valer).
export class Soundtrack {
  constructor(engine, options = {}) {
    this.engine = engine;
    this.url = options.url || getSoundtrackUrl();
    this.fetchFn = options.fetchFn || ((input, init) => fetch(input, init));
    this.started = false;
    this.playing = false;
    this.buffer = null;
    this.loop = null;
    this.output = null;
    this.current = null;
    this.following = null;
    this._encoded = null;
    this._preloadPromise = null;
    this._loopTimer = null;
  }

  preload() {
    if (this._encoded) return Promise.resolve(this._encoded);
    if (this._preloadPromise) return this._preloadPromise;
    this._preloadPromise = this._fetchEncoded()
      .then((encoded) => {
        this._encoded = encoded;
        return encoded;
      })
      .catch(() => {
        this._preloadPromise = null;
        return null;
      });
    return this._preloadPromise;
  }

  async start() {
    if (this.playing) return true;
    if (!this.engine?.ctx || !this.engine.master) return false;

    try {
      const encoded = this._encoded || (await this.preload());
      if (!encoded) return false;
      if (!this.buffer) {
        this.buffer = await decodeAudioData(this.engine.ctx, encoded);
      }
      if (!this.buffer || !this.buffer.length) return false;

      const channel = this.buffer.getChannelData(0);
      this.loop = findLoopRegion(channel, this.buffer.sampleRate);
      // `playing` precisa estar verdadeiro antes de `_beginPlayback`, senão
      // `_watchLoop` sai na primeira chamada e a faixa para após o 1º repeat.
      this.started = true;
      this.playing = true;
      this._beginPlayback();
      return true;
    } catch {
      this._teardownPlayback();
      return false;
    }
  }

  async _fetchEncoded() {
    const response = await this.fetchFn(this.url);
    if (!isLikelyAudioResponse(response)) {
      throw new Error('soundtrack-unavailable');
    }
    const encoded = await response.arrayBuffer();
    if (!encoded || encoded.byteLength < 16) {
      throw new Error('soundtrack-empty');
    }
    return encoded;
  }

  _beginPlayback() {
    const ctx = this.engine.ctx;
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(this.engine.master);

    const now = ctx.currentTime;
    this.current = this._startVoice({
      offset: 0,
      when: now,
      fadeIn: 0,
      playDuration: this.loop.loopEnd,
    });
    this.output.gain.setTargetAtTime(SOUNDTRACK.gain, now, SOUNDTRACK.fadeTau);
    this._queueFollowingLoop();
    this._watchLoop();
  }

  _crossfadeSec() {
    const span = Math.max(0.5, this.loop.loopEnd - this.loop.loopStart);
    return Math.min(SOUNDTRACK.crossfadeSec, span / 4);
  }

  _startVoice({ offset, when, fadeIn, playDuration }) {
    const ctx = this.engine.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.buffer;
    const gain = ctx.createGain();
    gain.gain.value = fadeIn > 0 ? 0 : 1;
    source.connect(gain);
    gain.connect(this.output);
    source.start(when, offset);
    if (fadeIn > 0) {
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(1, when + fadeIn);
    }
    return { source, gain, offset, when, playDuration, fadeIn };
  }

  _queueFollowingLoop() {
    const ctx = this.engine.ctx;
    if (!ctx || !this.current || this.following) return;

    const crossfade = this._crossfadeSec();
    const nextWhen = this.current.when + this.current.playDuration - crossfade;
    const nextDuration = this.loop.loopEnd - this.loop.loopStart;

    this.following = this._startVoice({
      offset: this.loop.loopStart,
      when: nextWhen,
      fadeIn: crossfade,
      playDuration: nextDuration,
    });

    const currentGain = this.current.gain.gain;
    currentGain.setValueAtTime(1, nextWhen);
    currentGain.linearRampToValueAtTime(0, nextWhen + crossfade);
    try {
      this.current.source.stop(nextWhen + crossfade + 0.03);
    } catch {
      // já parado
    }
  }

  _watchLoop() {
    clearTimeout(this._loopTimer);
    if (!this.playing || !this.engine.ctx) return;

    const ctx = this.engine.ctx;
    const crossfade = this._crossfadeSec();
    if (this.following && ctx.currentTime >= this.following.when) {
      this.current = this.following;
      this.following = null;
      this._queueFollowingLoop();
    }

    const nextCheckAt = this.following
      ? this.following.when
      : this.current.when + this.current.playDuration - crossfade;
    const delayMs = Math.max(80, (nextCheckAt - ctx.currentTime) * 1000);
    this._loopTimer = setTimeout(() => this._watchLoop(), Math.min(delayMs, 1000));
  }

  _teardownPlayback() {
    clearTimeout(this._loopTimer);
    this._loopTimer = null;
    for (const voice of [this.current, this.following]) {
      if (!voice) continue;
      try {
        voice.source.stop();
      } catch {
        // ignore
      }
      try {
        voice.source.disconnect();
        voice.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.current = null;
    this.following = null;
    if (this.output) {
      try {
        this.output.disconnect();
      } catch {
        // ignore
      }
    }
    this.output = null;
    this.playing = false;
  }
}
