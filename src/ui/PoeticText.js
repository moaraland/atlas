// Frases poéticas ambiente, exibidas em eventos do jogo.
// Tom: melancólico-contemplativo, sempre minúsculas, como na referência.

const PHRASES = {
  collect: [
    'algo que era seu voltou para perto.',
    'o brilho aceitou sua companhia, em silêncio.',
    'você guardou o que o vazio esqueceu.',
    'uma pequena luz escolheu ficar com você.',
    'o que estava perdido descansa agora.',
    'nem tudo que flutua está à deriva.',
  ],
  disoriented: [
    'por um momento você foi muitos pedaços. cansativo, não era.',
    'algo passou por dentro de você e levou o norte junto.',
    'o espaço dobrou-se, e você dobrou-se com ele.',
    'as direções mentiram gentilmente, e você acreditou.',
  ],
  recovered: [
    'devagar, o mundo voltou a apontar para onde sempre apontou.',
    'você se lembrou de si, uma borda de cada vez.',
    'o silêncio recolocou cada direção no lugar.',
  ],
  milestone: [
    'você já veio mais longe do que a luz esperava.',
    'a distância não pergunta por que você continua.',
    'aqui o escuro é antigo, e mesmo assim abre passagem.',
    'nenhum mapa lembra deste lugar, mas você está nele.',
  ],
  idle: [
    'flutuar também é um jeito de chegar.',
    'o vazio não tem pressa, e hoje você também não.',
    'as estrelas não olham de volta, mas não se importam que você olhe.',
  ],
};

const VISIBLE_MS = 7000;
const IDLE_EVERY_MS = [50000, 90000];

export class PoeticText {
  constructor(root, bus) {
    this.el = document.createElement('div');
    this.el.className = 'poetic-text';
    root.appendChild(this.el);

    this.hideTimer = null;
    this.lastShownAt = 0;

    bus.on('relic-collected', () => {
      // nem toda coleta merece uma frase; espaçar mantém o peso delas
      if (Math.random() < 0.4) this.show('collect');
    });
    bus.on('disoriented-start', () => this.show('disoriented', true));
    bus.on('disoriented-end', () => {
      if (Math.random() < 0.7) this.show('recovered');
    });
    bus.on('veil-changed', () => this.show('milestone'));

    this._scheduleIdle();
  }

  _scheduleIdle() {
    const delay = IDLE_EVERY_MS[0] + Math.random() * (IDLE_EVERY_MS[1] - IDLE_EVERY_MS[0]);
    setTimeout(() => {
      if (Date.now() - this.lastShownAt > 30000) this.show('idle');
      this._scheduleIdle();
    }, delay);
  }

  show(category, force = false) {
    if (!force && Date.now() - this.lastShownAt < 9000) return;
    const pool = PHRASES[category];
    if (!pool) return;
    this.lastShownAt = Date.now();

    this.el.textContent = pool[Math.floor(Math.random() * pool.length)];
    this.el.classList.add('visible');

    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.el.classList.remove('visible'), VISIBLE_MS);
  }
}
