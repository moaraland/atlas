import { VEILS } from '../data/veils.js';
import { getVeilProfile } from '../core/VeilsAndLight.js';

// Pad ambiente generativo, estilo "Music for Airports":
// - um bordão (drone) de osciladores desafinados sobre uma nota-raiz que
//   muda muito lentamente;
// - notas esparsas de uma escala pentatônica, escolhidas por passeio
//   aleatório, com ataque/decaimento longos, banhadas no reverb.
// - adapta harmonia, abertura de filtro, respiração do LFO e reverb por Véu.

const PENTATONIC_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];

const PAD = {
  rootChangeEvery: [45, 75], // s
  rootGlide: 12, // s de portamento entre raízes
  droneGain: 0.16,
  noteAttack: 2.2,
  noteRelease: 5.5,
};

export class AmbientPad {
  constructor(engine, bus = null) {
    this.engine = engine;
    this.started = false;
    this.rootIndex = 0;
    this.melodyDegree = 2;
    this._noteTimer = null;
    this._rootTimer = null;
    this.profile = getVeilProfile(1).audio;

    bus?.on('veil-changed', (veil) => this.setVeil(veil));
  }

  setVeil(veil) {
    const nextAudio = getVeilProfile(veil).audio;
    this.profile = nextAudio;
    if (!this.started || !this.engine.ctx) return;

    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const tau = Math.max(1, VEILS.transitionDurationSec / 3);

    this.filter.frequency.setTargetAtTime(nextAudio.filterBase, now, tau);
    this.lfo.frequency.setTargetAtTime(nextAudio.filterLfoRate, now, tau);
    this.lfoGain.gain.setTargetAtTime(nextAudio.filterLfoDepth, now, tau);
    if (this.octaveGain) {
      this.octaveGain.gain.setTargetAtTime(nextAudio.octaveGain, now, tau);
    }
    if (this.engine.reverbGain) {
      this.engine.reverbGain.gain.setTargetAtTime(nextAudio.reverbGain, now, tau);
    }

    const roots = nextAudio.rootsHz;
    this.rootIndex = this.rootIndex % roots.length;
    const targetRoot = roots[this.rootIndex];
    for (const osc of this.droneOscs) {
      osc.frequency.setTargetAtTime(targetRoot, now, tau);
    }
    this.octaveOsc.frequency.setTargetAtTime(targetRoot * 2, now, tau);
  }

  start() {
    if (this.started || !this.engine.ctx) return;
    this.started = true;
    const ctx = this.engine.ctx;
    const p = this.profile;

    this.padBus = ctx.createGain();
    this.padBus.gain.value = 0;
    this.padBus.connect(this.engine.master);
    this.padBus.connect(this.engine.reverb);

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = p.filterBase;
    this.filter.Q.value = 0.7;
    this.filter.connect(this.padBus);

    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = p.filterLfoRate;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = p.filterLfoDepth;
    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.filter.frequency);
    this.lfo.start();

    const roots = p.rootsHz;
    this.rootIndex = this.rootIndex % roots.length;
    const root = roots[this.rootIndex];
    this.droneOscs = [];
    const detunes = [-7, -2, 3, 9];
    for (const detune of detunes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = root;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = PAD.droneGain / detunes.length;
      osc.connect(g);
      g.connect(this.filter);
      osc.start();
      this.droneOscs.push(osc);
    }

    // camada de oitava, mais suave, dá "ar"
    this.octaveOsc = ctx.createOscillator();
    this.octaveOsc.type = 'sine';
    this.octaveOsc.frequency.value = root * 2;
    this.octaveGain = ctx.createGain();
    this.octaveGain.gain.value = p.octaveGain;
    this.octaveOsc.connect(this.octaveGain);
    this.octaveGain.connect(this.filter);
    this.octaveOsc.start();

    if (this.engine.reverbGain) {
      this.engine.reverbGain.gain.setTargetAtTime(p.reverbGain, ctx.currentTime, 1);
    }

    // fade-in geral bem lento
    this.padBus.gain.setTargetAtTime(1, ctx.currentTime, 6);

    this._scheduleRootChange();
    this._scheduleMelodyNote();
  }

  _rand(min, max) {
    return min + Math.random() * (max - min);
  }

  _scheduleRootChange() {
    const delay = this._rand(...PAD.rootChangeEvery) * 1000;
    this._rootTimer = setTimeout(() => {
      this._changeRoot();
      this._scheduleRootChange();
    }, delay);
  }

  _changeRoot() {
    const ctx = this.engine.ctx;
    if (!ctx) return;
    const roots = this.profile.rootsHz;
    let next = Math.floor(Math.random() * roots.length);
    if (next === this.rootIndex) next = (next + 1) % roots.length;
    this.rootIndex = next;
    const root = roots[next];
    for (const osc of this.droneOscs) {
      osc.frequency.setTargetAtTime(root, ctx.currentTime, PAD.rootGlide / 3);
    }
    this.octaveOsc.frequency.setTargetAtTime(root * 2, ctx.currentTime, PAD.rootGlide / 3);
  }

  _scheduleMelodyNote() {
    const delay = this._rand(...this.profile.noteEvery) * 1000;
    this._noteTimer = setTimeout(() => {
      this._playMelodyNote();
      this._scheduleMelodyNote();
    }, delay);
  }

  _playMelodyNote() {
    const ctx = this.engine.ctx;
    if (!ctx || ctx.state !== 'running') return;

    // passeio aleatório pela escala: passos pequenos soam mais "cantados"
    const step = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
    this.melodyDegree = Math.max(0, Math.min(PENTATONIC_RATIOS.length - 1, this.melodyDegree + step));

    const roots = this.profile.rootsHz;
    const root = roots[this.rootIndex % roots.length] * 4; // duas oitavas acima do bordão
    const freq = root * PENTATONIC_RATIOS[this.melodyDegree];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const g = ctx.createGain();
    g.gain.value = 0;
    osc.connect(g);
    g.connect(this.engine.master);
    g.connect(this.engine.reverb);

    const now = ctx.currentTime;
    const peak = this.profile.noteGain * this._rand(0.6, 1);
    g.gain.linearRampToValueAtTime(peak, now + PAD.noteAttack);
    g.gain.setTargetAtTime(0, now + PAD.noteAttack, PAD.noteRelease / 3);

    osc.start(now);
    osc.stop(now + PAD.noteAttack + PAD.noteRelease + 2);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }
}
