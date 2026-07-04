export class Hud {
  constructor(root, bus, state) {
    this.state = state;
    this.el = document.createElement('div');
    this.el.className = 'hud-top';
    this.el.innerHTML = `
      <div class="hud-left">
        <span class="hud-title">ATLAS DRIFT</span>
        <span class="hud-legend">
          <span><b>WASD</b> deriva</span>
          <span><b>shift</b> impulso</span>
          <span><b>E</b> comungar</span>
          <span><b>Q</b> silêncio</span>
          <span><b>C</b> coleção</span>
          <span><b>M</b> som</span>
        </span>
      </div>
      <div class="hud-right">
        <span class="hud-zone" data-zone></span>
        <span class="hud-counters">
          <span class="c-comum" data-comum></span>
          <span class="c-raro" data-raro></span>
          <span class="c-epica" data-epica></span>
          <span class="c-light" data-light></span>
          <span data-veil></span>
        </span>
      </div>
    `;
    root.appendChild(this.el);

    this.zoneEl = this.el.querySelector('[data-zone]');
    this.comumEl = this.el.querySelector('[data-comum]');
    this.raroEl = this.el.querySelector('[data-raro]');
    this.epicaEl = this.el.querySelector('[data-epica]');
    this.lightEl = this.el.querySelector('[data-light]');
    this.veilEl = this.el.querySelector('[data-veil]');

    bus.on('relic-collected', () => this.render());
    bus.on('veil-changed', () => this.render());
    this.render();
  }

  setZoneLabel(text) {
    this.zoneEl.textContent = text;
  }

  render() {
    this.comumEl.textContent = `◆ ${this.state.counts.comum}`;
    this.raroEl.textContent = `◆ ${this.state.counts.raro}`;
    this.epicaEl.textContent = `◆ ${this.state.counts.epica}`;
    this.lightEl.textContent = `✦ ${this.state.light} luz`;
    this.veilEl.textContent = `véu ${toRoman(this.state.veil)}`;
  }

  show() {
    this.el.classList.add('visible');
  }
}

function toRoman(n) {
  if (n < 1) return `${n}`;
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return n <= numerals.length ? numerals[n - 1] : `${n}`;
}
