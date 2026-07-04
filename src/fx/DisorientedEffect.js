import { DISORIENT } from '../constants.js';
import { damp, clamp } from '../utils/MathUtils.js';

const WAVE_SPEED = 0.5; // uv/s — velocidade do anel de impacto pela tela
const WAVE_ECHO_EVERY = 2.2; // s — ecos mais fracos enquanto desorientado

export class DisorientedEffect {
  constructor(bus) {
    this.bus = bus;
    this.active = false;
    this.timer = 0;
    this.flash = 0;
    this.waveTime = 999; // tempo desde o último anel disparado
    this.waveStrength = 0; // força do anel atual (ecos são mais fracos)
    this.echoTimer = 0;
  }

  trigger() {
    if (this.active) return;
    this.active = true;
    this.timer = DISORIENT.duration;
    this.flash = 1;
    this.waveTime = 0;
    this.waveStrength = 1;
    this.echoTimer = 0;
    this.bus.emit('disoriented-start');
  }

  update(dt) {
    this.flash = damp(this.flash, 0, 9, dt);
    this.waveTime += dt;

    if (this.active) {
      this.timer -= dt;

      // ecos: ondas menores continuam passando enquanto o jogador está zonzo
      this.echoTimer += dt;
      if (this.echoTimer >= WAVE_ECHO_EVERY) {
        this.echoTimer = 0;
        this.waveTime = 0;
        this.waveStrength = 0.35 * (this.timer / DISORIENT.duration);
      }

      if (this.timer <= 0) {
        this.timer = 0;
        this.active = false;
        this.bus.emit('disoriented-end');
      }
    }
  }

  getIntensity() {
    const base = this.active ? (this.timer / DISORIENT.duration) * 0.6 : 0;
    return clamp(base + this.flash, 0, 1.4) * DISORIENT.aberrationPeak;
  }

  // Anel de impacto para o shader: raio cresce com o tempo, amplitude decai.
  getShockRipple() {
    const radius = this.waveTime * WAVE_SPEED;
    const amplitude = this.waveStrength * Math.exp(-this.waveTime * 1.4);
    return { radius, amplitude };
  }
}
