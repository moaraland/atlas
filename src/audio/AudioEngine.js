import { AUDIO } from '../constants.js';

// Envolve o AudioContext e a cadeia master (gain -> compressor -> destino).
// O contexto só pode ser criado após um gesto do usuário; chame start() no
// clique da tela inicial.
export class AudioEngine {
  constructor(bus) {
    this.bus = bus;
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.hushed = false;

    bus.on('action-sound', () => this.toggleMute());
    bus.on('action-hush', () => this.toggleHush());
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        const res = this.ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    } catch {
      this.ctx = null;
      return;
    }

    this.master = this.ctx.createGain();
    let initialVol = this.muted ? 0 : AUDIO.masterVolume;
    if (!this.muted && this.hushed) initialVol *= 0.35;
    this.master.gain.value = initialVol;
    this._applyVolume();

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 24;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.02;
    compressor.release.value = 0.4;

    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    // Reverb compartilhado: resposta ao impulso gerada em código
    // (ruído com decaimento exponencial) — nenhum arquivo de áudio.
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this._buildImpulseResponse(5.5, 2.4);
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = 0.55;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);

    this.bus.emit('audio-started');
  }

  _buildImpulseResponse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  _applyVolume() {
    if (!this.master) return;
    let target = this.muted ? 0 : AUDIO.masterVolume;
    if (!this.muted && this.hushed) target *= 0.35;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.6);
  }

  toggleMute() {
    this.muted = !this.muted;
    this._applyVolume();
    this.bus.emit('mute-changed', this.muted);
  }

  toggleHush() {
    this.hushed = !this.hushed;
    this._applyVolume();
    this.bus.emit('hush-changed', this.hushed);
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }
}
