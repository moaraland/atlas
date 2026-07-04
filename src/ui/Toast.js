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

    this.el.className = `toast rarity-${relic.rarity} visible`;
    this.el.innerHTML = `
      <span class="name">◆ ${relic.name}</span>
      <span class="rarity">${relic.config.label}</span>
      <span class="new-find">novo achado</span>
    `;

    setTimeout(() => {
      this.el.classList.remove('visible');
      setTimeout(() => {
        this.busy = false;
        this._processQueue();
      }, 900);
    }, VISIBLE_DURATION);
  }
}
