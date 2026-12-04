export class StartScreen {
  constructor(root, onStart) {
    this.el = document.createElement('div');
    this.el.className = 'start-screen';
    this.el.innerHTML = `
      <div class="start-title">ATLAS DRIFT</div>
      <div class="start-sub">flutue por um espaço sem destino. colete o que ainda brilha.</div>
      <div class="start-controls">
        <span><b>mouse</b> — olhar</span>
        <span><b>WASD</b> — deriva</span>
        <span><b>shift</b> — impulso</span>
        <span><b>E</b> — comungar</span>
        <span><b>Q</b> — silêncio</span>
        <span><b>C</b> — coleção</span>
        <span><b>M</b> — som</span>
      </div>
      <div class="start-loader hidden"></div>
      <div class="start-hint">clique para começar</div>
    `;
    root.appendChild(this.el);
    this.loaderEl = this.el.querySelector('.start-loader');

    this.el.addEventListener('click', () => {
      this.hide();
      onStart();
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
  }

  show() {
    this.el.classList.remove('hidden');
  }
}
