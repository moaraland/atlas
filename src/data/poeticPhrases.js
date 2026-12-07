// Banco externo de frases poéticas e textos breves do diário (Milestone M1).
// Aprovado pelo Diretor em 2026-12-07 (docs/21-roteiro.md — Opção A).

export const POETIC_PHRASES = {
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
  idle: [
    'flutuar também é um jeito de chegar.',
    'o vazio não tem pressa, e hoje você também não.',
    'as estrelas não olham de volta, mas não se importam que você olhe.',
  ],
  veilTransitions: {
    2: [
      'o silêncio daqui tem outra temperatura.',
      'o vazio começou a responder mais de longe.',
      'algo mudou no escuro, mas sem fazer ruído.',
    ],
    3: [
      'aqui o espaço parece guardar segredos mais fundos.',
      'nem toda sombra nesta direção quer ser entendida.',
      'você passou da borda onde o escuro ainda era manso.',
    ],
    4: [
      'o céu abriu um espaço que não cabe no olhar.',
      'há lugares tão vastos que até a pressa esquece seu nome.',
      'você flutua agora onde o tempo prefere não contar.',
    ],
    5: [
      'tão longe assim, o escuro já não pesa.',
      'pouca coisa chegou até aqui, e nada ficou com pressa.',
      'aqui o silêncio é inteiro, como antes do primeiro nome.',
    ],
    // Ciclo VI+ incorpora as 4 frases originais de milestone da v0.1.0 (Opção A aprovada)
    cycle: [
      'o infinito dobra devagar e volta a parecer familiar.',
      'mesmo o que retorna nunca passa pelo mesmo lugar.',
      'você segue além do fim, e o espaço segue com você.',
      'você já veio mais longe do que a luz esperava.',
      'a distância não pergunta por que você continua.',
      'aqui o escuro é antigo, e mesmo assim abre passagem.',
      'nenhum mapa lembra deste lugar, mas você está nele.',
    ],
  },
  lightStages: {
    1: [
      'o que você recolheu começou a respirar junto.',
      'há um brilho pequeno acordando ao seu redor.',
    ],
    2: [
      'sua passagem agora deixa uma calma atrás de si.',
      'a luz que você carrega aprendeu o seu ritmo.',
    ],
    3: [
      'o que estava longe ficou mais fácil de ouvir.',
      'até o fundo do vazio parece mais claro daqui.',
    ],
    4: [
      'você já não procura a luz. você a leva consigo.',
      'agora o escuro reconhece você de longe.',
    ],
  },
};

export const JOURNAL_UI_TEXT = {
  title: 'COLEÇÃO',
  subtitle: 'o que ficou guardado de outras derivas.',
  empty: 'nada foi recolhido ainda. o vazio segue inteiro.',
  furthestVeilLabel: 'véu mais distante',
  groupCurrent: 'desta deriva',
  groupPrior: 'guardado antes',
  fallbackNotice: 'memória apenas desta deriva.',
  clearButton: 'limpar memória',
  clearDisabledReason: 'nada guardado ainda',
  confirmQuestion: 'apagar o que foi guardado?',
  confirmCancel: 'deixar',
  confirmAccept: 'sim, limpar',
  clearedNotice: 'a memória voltou ao silêncio.',
};
