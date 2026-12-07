// Efeitos sonoros curtos, todos sintetizados na hora.

const CHIME_BASE_HZ = { comum: 660, raro: 880, epica: 1174 };

export class Sfx {
  constructor(engine, bus) {
    this.engine = engine;

    bus.on('relic-collected', (relic) => this.chime(relic.rarity));
    bus.on('disoriented-start', () => this.shockImpact());
    bus.on('veil-changed', (veil) => this.veilTransition(veil));
    bus.on('light-stage-changed', ({ stage }) => this.lightStageAwaken(stage));
  }

  _ready() {
    return Boolean(this.engine.ctx && this.engine.ctx.state === 'running' && !this.engine.muted);
  }

  // Sino suave de coleta: dois parciais em quinta, decaimento longo no reverb.
  chime(rarity) {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const base = CHIME_BASE_HZ[rarity] ?? 660;
    const now = ctx.currentTime;

    [[base, 0.14], [base * 1.5, 0.07], [base * 2, 0.035]].forEach(([freq, gain], i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0;
      osc.connect(g);
      g.connect(this.engine.master);
      g.connect(this.engine.reverb);

      const start = now + i * 0.04;
      g.gain.linearRampToValueAtTime(gain, start + 0.02);
      g.gain.setTargetAtTime(0, start + 0.02, 0.9);
      osc.start(start);
      osc.stop(start + 4);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
    });
  }

  // Impacto de shockwave: ruído filtrado + pitch sweep descendente.
  shockImpact() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    const noiseDur = 1.4;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * noiseDur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(900, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(120, now + noiseDur);
    noiseFilter.Q.value = 1.2;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.4;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.engine.master);
    noiseGain.connect(this.engine.reverb);
    noise.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 1.1);
    const og = ctx.createGain();
    og.gain.value = 0.28;
    og.gain.setTargetAtTime(0, now + 0.1, 0.5);
    osc.connect(og);
    og.connect(this.engine.master);
    og.connect(this.engine.reverb);
    osc.start(now);
    osc.stop(now + 1.6);
    osc.onended = () => {
      osc.disconnect();
      og.disconnect();
    };
  }

  // Whoosh sutil ao entrar em surge.
  surgeWhoosh() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    const dur = 0.9;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t) * 0.6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + dur * 0.7);
    filter.Q.value = 2;

    const g = ctx.createGain();
    g.gain.value = 0.12;
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.engine.master);
    noise.start(now);
  }

  // Eco harmônico lento ao atravessar um novo Véu.
  veilTransition(veil) {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const bases = [196, 220, 246.94, 261.63, 293.66];
    const root = bases[(Math.max(1, veil) - 1) % bases.length];

    [[root, 0.06], [root * 1.5, 0.04], [root * 2, 0.025]].forEach(([freq, peak], i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0;
      osc.connect(g);
      g.connect(this.engine.master);
      g.connect(this.engine.reverb);

      const start = now + i * 0.14;
      g.gain.linearRampToValueAtTime(peak, start + 0.65);
      g.gain.setTargetAtTime(0, start + 0.65, 1.4);
      osc.start(start);
      osc.stop(start + 5.5);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
    });
  }

  // Acorde delicado ao despertar um Estágio de Luz (1..4).
  lightStageAwaken(stage) {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const stageRoots = [440, 493.88, 523.25, 587.33, 659.25];
    const root = stageRoots[Math.min(stageRoots.length - 1, Math.max(0, stage))];

    [[root, 0.075], [root * 1.25, 0.05], [root * 1.5, 0.04], [root * 2, 0.025]].forEach(
      ([freq, peak], i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = 0;
        osc.connect(g);
        g.connect(this.engine.master);
        g.connect(this.engine.reverb);

        const start = now + i * 0.09;
        g.gain.linearRampToValueAtTime(peak, start + 0.16);
        g.gain.setTargetAtTime(0, start + 0.16, 1.15);
        osc.start(start);
        osc.stop(start + 4.8);
        osc.onended = () => {
          osc.disconnect();
          g.disconnect();
        };
      },
    );
  }
}
