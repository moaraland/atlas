// Pad ambiente generativo, estilo "Music for Airports":
// - um bordão (drone) de osciladores desafinados sobre uma nota-raiz que
//   muda muito lentamente;
// - notas esparsas de uma escala pentatônica, escolhidas por passeio
//   aleatório, com ataque/decaimento longos, banhadas no reverb.

const ROOTS_HZ = [55, 61.74, 49, 41.2]; // A1, B1, G1, E1 — centros calmos
const PENTATONIC_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];

const PAD = {
  rootChangeEvery: [45, 75], // s
  rootGlide: 12, // s de portamento entre raízes
  droneGain: 0.16,
  filterBase: 320,
  filterLfoDepth: 140,
  filterLfoRate: 0.045, // Hz — respiração lenta
  noteEvery: [4, 11], // s entre notas da melodia
  noteAttack: 2.2,
  noteRelease: 5.5,
  noteGain: 0.12,
};

export class AmbientPad {
  constructor(engine) {
    this.engine = engine;
    this.started = false;
    this.rootIndex = 0;
    this.melodyDegree = 2;
    this._noteTimer = null;
    this._rootTimer = null;
  }

  start() {
    if (this.started || !this.engine.ctx) return;
    this.started = true;
    const ctx = this.engine.ctx;

    this.padBus = ctx.createGain();
    this.padBus.gain.value = 0;
    this.padBus.connect(this.engine.master);
    this.padBus.connect(this.engine.reverb);

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = PAD.filterBase;
    this.filter.Q.value = 0.7;
    this.filter.connect(this.padBus);

    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = PAD.filterLfoRate;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = PAD.filterLfoDepth;
    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.filter.frequency);
    this.lfo.start();

    const root = ROOTS_HZ[this.rootIndex];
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
    const og = ctx.createGain();
    og.gain.value = 0.05;
    this.octaveOsc.connect(og);
    og.connect(this.filter);
    this.octaveOsc.start();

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
    let next = Math.floor(Math.random() * ROOTS_HZ.length);
    if (next === this.rootIndex) next = (next + 1) % ROOTS_HZ.length;
    this.rootIndex = next;
    const root = ROOTS_HZ[next];
    for (const osc of this.droneOscs) {
      osc.frequency.setTargetAtTime(root, ctx.currentTime, PAD.rootGlide / 3);
    }
    this.octaveOsc.frequency.setTargetAtTime(root * 2, ctx.currentTime, PAD.rootGlide / 3);
  }

  _scheduleMelodyNote() {
    const delay = this._rand(...PAD.noteEvery) * 1000;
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

    const root = ROOTS_HZ[this.rootIndex] * 4; // duas oitavas acima do bordão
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
    const peak = PAD.noteGain * this._rand(0.6, 1);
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
