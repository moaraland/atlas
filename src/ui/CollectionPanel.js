import { RARITY } from '../constants.js';

export class CollectionPanel {
  constructor(root, bus, state) {
    this.state = state;
    this.visible = false;

    this.el = document.createElement('div');
    this.el.className = 'collection-panel';
    root.appendChild(this.el);

    bus.on('action-collection', () => this.toggle());
  }

  toggle() {
    this.visible = !this.visible;
    if (this.visible) this._render();
    this.el.classList.toggle('visible', this.visible);
  }

  _render() {
    const log = this.state.collectedLog;
    let items;
    if (log.length === 0) {
      items = '<li class="empty">nada foi recolhido ainda. o vazio segue inteiro.</li>';
    } else {
      items = log
        .slice(-40)
        .reverse()
        .map(
          (item) => `
            <li>
              <span style="color:${RARITY[item.rarity].color}">◆ ${item.name}</span>
              <span>${RARITY[item.rarity].label}</span>
            </li>`,
        )
        .join('');
    }
    this.el.innerHTML = `
      <h2>COLEÇÃO</h2>
      <ul>${items}</ul>
    `;
  }
}
