import { RARITY } from '../constants.js';

const VISIBLE_DURATION = 3200;

export class Toast {
  constructor(root, bus) {
    this.el = document.createElement('div');
    this.el.className = 'toast';
    root.appendChild(this.el);

    this.queue = [];
    this.busy = false;

    bus.on('relic-collected', (relic) => {
      this.queue.push(relic);
      this._processQueue();
    });
  }

  _processQueue() {
    if (this.busy || this.queue.length === 0) return;
    this.busy = true;
    const relic = this.queue.shift();
    const cfg = relic.config || RARITY[relic.rarity] || RARITY.comum;
    const rarityClass = RARITY[relic.rarity] ? relic.rarity : 'comum';

    this.el.className = `toast rarity-${rarityClass} visible`;
    this.el.textContent = '';

    const nameEl = document.createElement('span');
    nameEl.className = 'name';
    nameEl.textContent = `◆ ${relic.name}`;

    const rarityEl = document.createElement('span');
    rarityEl.className = 'rarity';
    rarityEl.textContent = cfg.label;

    const newFindEl = document.createElement('span');
    newFindEl.className = 'new-find';
    newFindEl.textContent = 'novo achado';

    const metaEl = document.createElement('span');
    metaEl.className = 'meta';
    metaEl.append(rarityEl, newFindEl);

    this.el.append(nameEl, metaEl);

    setTimeout(() => {
      this.el.classList.remove('visible');
      setTimeout(() => {
        this.busy = false;
        this._processQueue();
      }, 900);
    }, VISIBLE_DURATION);
  }
}
