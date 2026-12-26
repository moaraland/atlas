import { chooseMusicBackend } from './soundtrackConfig.js';

// Escolhe a trilha em arquivo quando ela carrega; caso contrário, mantém o
// pad procedural. Nunca deixa os dois soarem juntos.
export class MusicDirector {
  constructor({ engine, pad, soundtrack }) {
    this.engine = engine;
    this.pad = pad;
    this.soundtrack = soundtrack;
    this.backend = null;
    this._startPromise = null;
  }

  preload() {
    return this.soundtrack?.preload?.() ?? Promise.resolve(null);
  }

  start() {
    if (this._startPromise) return this._startPromise;
    this._startPromise = this._start();
    return this._startPromise;
  }

  async _start() {
    let soundtrackStarted = false;
    if (this.engine?.ctx && this.soundtrack) {
      soundtrackStarted = Boolean(await this.soundtrack.start());
    }

    this.backend = chooseMusicBackend(soundtrackStarted);
    if (this.backend === 'ambient-pad') {
      this.pad?.start();
    }
    return this.backend;
  }
}
