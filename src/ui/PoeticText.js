import { POETIC_PHRASES } from '../data/poeticPhrases.js';

// Frases poéticas ambiente, exibidas em eventos do jogo.
// Tom: melancólico-contemplativo, sempre minúsculas (docs/21-roteiro.md — Opção A).

const VISIBLE_MS = 7000;
const MILESTONE_GAP_MS = 2500;
const REPLACE_BREATH_MS = 450;
const POST_DISORIENT_BREATH_MS = 1600;
const LOW_PRIORITY_COOLDOWN_MS = 9000;
const IDLE_EVERY_MS = [50000, 90000];

export class PoeticText {
  constructor(root, bus) {
    this.el = document.createElement('div');
    this.el.className = 'poetic-text';
    root.appendChild(this.el);

    this.hideTimer = null;
    this.nextTimer = null;
    this.lastShownAt = 0;
    this.currentPriority = null; // null | 'low' | 'disoriented' | 'milestone'
    this.disoriented = false;
    this.milestoneQueue = [];
    this.seenStages = new Set();
    this.lastIndexByPool = new Map();
    this.idleStarted = false;

    bus.on('relic-collected', () => {
      // nem toda coleta merece uma frase; espaçar mantém o peso delas
      if (Math.random() < 0.4) this.showAmbient('collect');
    });
    bus.on('disoriented-start', () => {
      this.disoriented = true;
      this._showDisoriented();
    });
    bus.on('disoriented-end', () => {
      this.disoriented = false;
      if (this.milestoneQueue.length > 0) {
        this._scheduleQueueDrain(POST_DISORIENT_BREATH_MS);
      } else if (Math.random() < 0.7) {
        this.showAmbient('recovered');
      }
    });
    bus.on('veil-changed', (veil) => {
      if (veil < 2) return;
      const poolKey = veil <= 5 ? `veil${veil}` : 'veilCycle';
      const pool =
        veil <= 5 ? POETIC_PHRASES.veilTransitions[veil] : POETIC_PHRASES.veilTransitions.cycle;
      this.enqueueMilestone(poolKey, pool);
    });
    bus.on('light-stage-changed', ({ stage }) => {
      if (stage < 1 || stage > 4 || this.seenStages.has(stage)) return;
      this.seenStages.add(stage);
      const pool = POETIC_PHRASES.lightStages[stage];
      this.enqueueMilestone(`stage${stage}`, pool);
    });

    bus.on('game-started', () => {
      this.lastShownAt = Date.now();
      if (!this.idleStarted) {
        this.idleStarted = true;
        this._scheduleIdle();
      }
    });
  }

  _scheduleIdle() {
    const delay = IDLE_EVERY_MS[0] + Math.random() * (IDLE_EVERY_MS[1] - IDLE_EVERY_MS[0]);
    setTimeout(() => {
      if (Date.now() - this.lastShownAt > 30000) this.showAmbient('idle');
      this._scheduleIdle();
    }, delay);
  }

  _pickPhrase(poolKey, pool) {
    if (!Array.isArray(pool) || pool.length === 0) return null;
    if (pool.length === 1) return pool[0];
    const lastIdx = this.lastIndexByPool.get(poolKey);
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === lastIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }
    this.lastIndexByPool.set(poolKey, idx);
    return pool[idx];
  }

  showAmbient(category) {
    // Nunca interrompe um marco ativo ou pendente, nem aparece durante desorientação
    if (this.disoriented) return;
    if (this.currentPriority === 'milestone' || this.milestoneQueue.length > 0) return;
    if (Date.now() - this.lastShownAt < LOW_PRIORITY_COOLDOWN_MS) return;

    const text = this._pickPhrase(category, POETIC_PHRASES[category]);
    if (!text) return;
    this._display(text, 'low');
  }

  _showDisoriented() {
    const text = this._pickPhrase('disoriented', POETIC_PHRASES.disoriented);
    if (!text) return;
    clearTimeout(this.nextTimer);
    this._display(text, 'disoriented');
  }

  enqueueMilestone(poolKey, pool) {
    const text = this._pickPhrase(poolKey, pool);
    if (!text) return;
    this.milestoneQueue.push(text);

    // Se desorientado ou já exibindo outro marco, aguarda na fila curta sem descartar
    if (this.disoriented || this.currentPriority === 'milestone') return;

    // Se uma frase comum estiver na tela, substitui após um breve respiro suave
    if (this.currentPriority === 'low') {
      clearTimeout(this.hideTimer);
      clearTimeout(this.nextTimer);
      this.el.classList.remove('visible');
      this.currentPriority = null;
      this.nextTimer = setTimeout(() => this._drainMilestoneQueue(), REPLACE_BREATH_MS);
      return;
    }

    this._drainMilestoneQueue();
  }

  _scheduleQueueDrain(delayMs) {
    clearTimeout(this.nextTimer);
    this.nextTimer = setTimeout(() => this._drainMilestoneQueue(), delayMs);
  }

  _drainMilestoneQueue() {
    if (this.disoriented || this.currentPriority === 'milestone') return;
    if (this.milestoneQueue.length === 0) return;
    const text = this.milestoneQueue.shift();
    this._display(text, 'milestone');
  }

  _display(text, priority) {
    this.lastShownAt = Date.now();
    this.currentPriority = priority;
    this.el.textContent = text;
    this.el.classList.add('visible');

    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      this.el.classList.remove('visible');
      const finishedPriority = this.currentPriority;
      this.currentPriority = null;

      if (this.milestoneQueue.length > 0 && !this.disoriented) {
        const gap = finishedPriority === 'milestone' ? MILESTONE_GAP_MS : POST_DISORIENT_BREATH_MS;
        this._scheduleQueueDrain(gap);
      }
    }, VISIBLE_MS);
  }
}
