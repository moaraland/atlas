export class StartScreen {
  constructor(root, onStart) {
    this.started = false;
    this.el = document.createElement('div');
    this.el.className = 'start-screen';
    this.el.tabIndex = 0;
    this.el.setAttribute('role', 'button');
    this.el.setAttribute('aria-label', 'clique ou pressione Enter para começar');
    this.el.innerHTML = `
      <div class="start-title">ATLAS DRIFT</div>
      <div class="start-sub">flutue por um espaço sem destino. colete o que ainda brilha.</div>
      <div class="start-controls">
        <span><b>mouse</b> — olhar</span>
        <span><b>WASD</b> — deriva</span>
        <span><b>shift</b> — impulso</span>
        <span><b>E</b> — escutar</span>
        <span><b>tab</b> — carta</span>
        <span><b>C</b> — coleção</span>
        <span><b>Q</b> — silêncio</span>
        <span><b>M</b> — som</span>
      </div>
      <div class="start-loader hidden"></div>
      <div class="start-hint">clique para começar</div>
      <div class="start-credit">trilha: “Ultra Deep Field” — Stellardrone · Light Years · CC BY<br />mapas planetários: NASA / JPL-Caltech / USGS</div>
    `;
    root.appendChild(this.el);
    this.loaderEl = this.el.querySelector('.start-loader');

    const startOnce = () => {
      if (this.started) return;
      this.started = true;
      this.hide();
      onStart();
    };

    this.el.addEventListener('click', startOnce);
    this.el.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startOnce();
      }
    });
  }

  setLoadingProgress(progress, loadedCount, totalFound) {
    if (!this.loaderEl) return;
    if (totalFound === 0 || progress >= 1) {
      this.loaderEl.classList.add('hidden');
      return;
    }
    const pct = Math.round(progress * 100);
    this.loaderEl.textContent = `carregando assets (${loadedCount}/${totalFound}) · ${pct}%`;
    this.loaderEl.classList.remove('hidden');
  }

  hide() {
    this.el.classList.add('hidden');
    this.el.blur();
    this.el.tabIndex = -1;
    this.el.setAttribute('aria-hidden', 'true');
  }

  show() {
    this.el.classList.remove('hidden');
    this.el.tabIndex = 0;
    this.el.removeAttribute('aria-hidden');
  }
}
