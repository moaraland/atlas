# Bíblia Visual e Direção de Arte — Atlas Drift

> **Status:** **Aprovado pelo Diretor em 2026-12-07** (Etapa 1 do Milestone M1 — Opção A para Véus IV–V; pronto para implementação).
> Baseado na identidade visual real já ativa na `v0.1.0` (`src/constants.js`, `SceneSetup.js`, `PlayerController.js`, `PlayerTrail.js`, `PostFX.js`, `Relics.js`, `Shockwaves.js`, `BlackHole.js`, `Magnetar.js`, `NebulaClouds.js`, `SpaceEnvironment.js`) e nos pilares aprovados em `docs/03-pilares.md`.

---

## 1. Bíblia visual base

### 1.1 Silhueta e leitura em miniatura / P&B

Regra de ouro: **toda peça precisa ser reconhecida em preto e branco e em tamanho pequeno (<= 32 px de altura na tela)** pela silhueta antes da cor. Se virar "bolinha brilhante genérica", não passa.

| Elemento | Silhueta definidora (v0.1.0) | Escala relativa | Leitura instantânea em P&B |
|---|---|---|---|
| **Sonda (jogador)** | Fuso aerodinâmico hexagonal pontudo (proa longa `0.62` + popa curta `0.32`) envolto por **2 anéis giroscópicos cruzados** (`r=0.32` e `r=0.46`) e **fita contínua** atrás (`PlayerTrail`). | `~1.1 u` | Seta/agulha delicada com giroscópio + rastro fluido; nunca confundir com nave armada ou bloco quadrado. |
| **Relíquia Comum** | **Astrolábio duplo** (`r=1.0` e `0.66`) com semente octaédrica pequena no centro. | `~2.0 u` | Dois aros limpos concêntricos inclinados (instrumento antigo). |
| **Relíquia Rara** | **Cristal octaédrico** sólido grande (`r=0.64`) engastado em **gaiola de 2 meridianos cruzados** (`r=0.92`). | `~1.9 u` | Losango facetado denso no centro + cruzamento de meridianos finos. |
| **Relíquia Épica** | **Orbe central** (`r=0.46`) + **2 coroas orbitais assimétricas** (`r=0.84` / `0.99`) + **7 fragmentos orbitantes** em nuvem. | `~2.4 u` | Núcleo redondo rodeado de constelação viva de fragmentos (silhueta mais rica e espalhada). |
| **Onda de Choque (`Shockwave`)** | **2 anéis toroidais volumétricos largos** (`baseRadius 4–8 u`) + núcleo icosaédrico instável/pontiagudo pulsante. | `8 – 16 u` | Anel duplo orgânico e trêmulo, muito maior que qualquer relíquia. |
| **Magnetar** | Estrela central compacta (`r=1.55`) com **2 jatos polares cônicos longos** (`24 u` cada lado) + 3 arcos de campo magnético + pulsos em anéis suaves e translúcidos (`r` até `80 u`). | `~48 u` (eixo) | Cruz/fuso polar alongado e simétrico; inconfundível de longe. |
| **Buraco Negro (`BlackHole`)** | **Esfera negra absoluta** (`r=6 u`) com borda incandescente fina + **disco espiral inclinado** (`42 u`) + anel de lente gravitacional (`30 u`). | `~42 u` | Vacuidade negra cortada por disco luminoso (única massa puramente preta sobre o espaço). |

> **Regra para assets opcionais (`public/models/*.glb`):** qualquer `.glb` externo normalizado pelo `AssetLoader` deve preservar a mesma família de silhueta (sonda = fuso/instrumento silencioso, nunca caça espacial; relíquias = artefatos astronômicos/cristalinos escalando complexidade de comum → rara → épica).

---

### 1.2 Paleta base (6 cores âncora)

Toda cor da cena e da UI deriva destas **6 cores base** (mais neutros estelares frios `#eaf3ff` / `#b9cde6` para estrelas e metal).

| # | Papel | Hex | Uso na `v0.1.0` e regra semântica |
|---|---|---|---|
| 1 | **Vazio Abissal** | `#03040a` | Fundo e névoa base (Véu I). Mantém luminosidade <= 7% em todos os Véus para o espaço nunca parecer cinza leitoso. |
| 2 | **Azul da Sonda** | `#7fc4ff` | Identidade exclusiva do jogador (`playerGlow`, `trail #6fb8ff`, `playerCore #cfeaff`). Nenhuma anomalia usa azul-celeste como cor dominante de alerta. |
| 3 | **Ouro Antigo** | `#d8c37a` | Relíquia **comum** (`8 ✦`), liga metálica dos anéis da sonda (`#e2d4b7`) e calor contido do disco de acreção. |
| 4 | **Turquesa Etéreo** | `#5fe0c9` | Relíquia **rara** (`22 ✦`), iridescência cristalina e acentos de bruma fria. |
| 5 | **Violeta Astral** | `#c98bff` | Relíquia **épica** (`60 ✦`) e contra-luz cósmica profunda. |
| 6 | **Magenta de Perturbação** | `#c04fe0` | Anomalias desorientadoras (`shockwave`, núcleo `#3a1250`, e alerta discreto derivado `#e0748a`). |

**Invariante semântica:** independente do Véu ativo, as 3 cores de relíquia (`#d8c37a`, `#5fe0c9`, `#c98bff`), o azul da sonda (`#7fc4ff`) e o magenta de onda de choque (`#c04fe0`) **não sofrem shift de matiz**, garantindo reconhecimento imediato.

---

### 1.3 Formas e proporções

- **Linguagem geométrica:** encontro entre **precisão astronômica** (astrolábios, toros finos, octaedros, cones sextavados, meridianos) e **escala cósmica fluida** (nebulosas FBM em múltiplas camadas, discos turbulentos, fitas gaussianas).
- **Proporção de escala (assombro silencioso):**
  - Sonda (`1.1 u`) < Relíquia (`~2 u`) << Onda de Choque (`8–16 u`) < Buraco Negro / Magnetar (`42–48 u`) << Nebulosa (`190–430 u`) << Chunk (`600 u`).
  - A câmera em 3ª pessoa (`followDistance: 8.2`, `fov: 62°`, `+6.5°` em `Shift`) mantém a sonda pequena no quadro (~6–9% da altura da tela), reforçando a vastidão.
- **Ritmo de movimento:** rotações lentas e contínuas (`0.22–1.3 rad/s`), inclinação lateral amortecida (`banking`) e aceleração inercial; nada vibra rápido exceto o núcleo instável da onda de choque.

---

### 1.4 Materiais, iluminação e pós-processamento

- **Pipeline real (`v0.1.0`):**
  - Renderização linear HDR → `UnrealBloomPass` seletivo em meia resolução (`threshold: 0.85`, `radius: 0.52`, `strength: 0.68`, `hushed: 0.32`) → `ACESFilmicToneMapping` (`exposure: 1.08`) → `SMAAPass` → `ChromaticAberrationShader` (somente durante desorientação + vinheta/grão sutis).
- **Materiais PBR:**
  - **Metais da sonda e relíquias:** `metalness 0.88–0.94`, `roughness 0.16–0.24`, refletindo o IBL procedural (`SpaceEnvironment`, `environmentIntensity: 1.05`) ou HDRI externo em `public/env/`.
  - **Cristais e núcleos:** `MeshPhysicalMaterial` com `roughness 0.08–0.12`, `clearcoat: 1.0` e `iridescence` (raras/épicas), com emissivo controlado para acionar bloom seletivo sem virar mancha branca.
  - **Volumétricos e trilhas:** `AdditiveBlending` + `depthWrite: false` + perfil radial/gaussiano suave (zero borda dura poligonal).
- **Iluminação 3-pontos móvel (`SceneSetup.js`):**
  - `HemisphereLight` (preenchimento frio zênite vs. contra-luz escura nadir).
  - `keyLight` direcional acompanhando a sonda com `PCFSoftShadowMap` (`1024×1024`) para dar volume e auto-sombreamento ao casco e anéis.
  - `rimLight` oposta para recortar a silhueta metálica da sonda contra o vazio.

---

### 1.5 Dentro do estilo vs. Proibido

| Dentro do estilo | Proibido |
|---|---|
| Vazio realmente escuro com profundidade atmosférica e pontos luminosos cirúrgicos. | Fundo cinza-lavado, névoa densa leitosa ou céu diurno/pastel saturado. |
| Instrumentos astronômicos minimalistas (anéis finos, metais acetinados, cristais limpos). | Estética sci-fi militar, armamento, painéis pesados com rebites, "cyberpunk neon". |
| Bloom seletivo apenas em núcleos HDR e bordas Fresnel, preservando silhueta. | Bloom global estourando branco, halos que engolem a sonda ou ofuscam a câmera. |
| Transições lentas de cor/luz (`~10 s`) que o jogador sente antes de racionalizar. | Cortes secos de cor, flashes de tela cheia, alertas vermelhos piscando. |
| Partículas/fitas suaves e contínuas (`PlayerTrail` em ribbon gaussiano). | Faíscas frenéticas, explosões arcade, texto flutuante de pontuação (`+60!`). |
| Leveza procedural funcional a 60 fps com fallback completo sem `public/`. | Efeitos pesados dependentes de texturas 4K obrigatórias ou shaders que derrubam iGPU. |

---

### 1.6 Referências estéticas (abstratas, sem PI de terceiros)

1. **Instrumentos astronômicos antigos (astrolábios e esferas armilares em latão e prata):**
   - *Pegar:* anéis finos concêntricos, precisão geométrica, contraste entre metal polido e um único ponto luminoso central.
   - *Não pegar:* ornamentos barrocos carregados, oxidação pesada ou aspecto de museu empoeirado.
2. **Astrofotografia de céu profundo em longa exposição (nebulosas de emissão e lentes gravitacionais):**
   - *Pegar:* preto cósmico real, nuvens gasosas translúcidas de baixa opacidade (`0.11–0.22`) em gradiente frio/quente e estrelas de tamanhos variados.
   - *Não pegar:* falsa cor ultrassaturada ou poluição visual que compita com objetos navegáveis.
3. **Bioluminescência de águas abissais e vidro soprado sob foco único:**
   - *Pegar:* decaimento radial suave da luz, iridescência delicada, ritmo respiratório lento e sensação de flutuação silenciosa.
   - *Não pegar:* excesso de tentáculos/ruído orgânico ou brilho fosforescente agressivo.

---

## 2. Especificação M1 — Véus I → V e ciclo VI+

### Decisão estética para o Diretor: direção cromática dos Véus IV–V

O maior risco do brief é o arco de 5–10 minutos parecer "tudo igual". Abaixo, **3 opções** para o clímax cromático nos Véus IV e V (Véus I–III já são consenso natural a partir da `v0.1.0` e de `docs/sistemas/veus-e-luz.md`):

- **Opção A *(Recomendada)* — "Maré Abissal Âmbar → Horizonte Cristalino Prata-Índigo":**
  - Véu IV entra em verde-abissal escuro com nébulas esmeralda/ouro velho e `rimLight` dourada; Véu V abre para um vazio azul-noite cristalino com névoa mais fina (`0.00078`) e luz prata-gelo solene.
  - *Por quê:* entrega arco térmico completo (azul profundo → turquesa → violeta → abismo dourado → clareza solene), alinha 100% com `veus-e-luz.md` e preserva alto contraste para todas as relíquias e anomalias.
- **Opção B — "Crepúsculo Quente Contínuo":**
  - Véu IV em ameixa/sépia escuro (`#0b050b`) e Véu V em bronze-abissal (`#0c0805`) com nébulas cobre/ouro.
  - *Trade-off:* mais calor dramático, mas reduz o destaque das relíquias comuns (`#d8c37a`) e do disco do buraco negro.
- **Opção C — "Frio Monocromático Crescente":**
  - Véu IV em azul-prússia (`#030812`) e Véu V em ardósia acromática com nébulas prata/gelo (`#05070d`).
  - *Trade-off:* silêncio máximo, porém alto risco de Véus I, IV e V parecerem próximos demais entre si.

> *As tabelas abaixo adotam a **Opção A (recomendada)** como baseline de implementação; se o Diretor escolher B ou C, apenas os blocos dos Véus IV–V serão atualizados.*

---

### 2.1 Tabela de paletas, iluminação e bloom (Véus I → V)

Todos os valores devem morar em dado externo (ex.: bloco `VEILS.profiles` em `src/data/veilsAndLight.js`).
*Nota de implementação (sem alterar código aqui):* `SceneSetup.js` precisa expor `hemiLight` e `rimLight` junto de `keyLight` para permitir interpolação suave.

| Parâmetro | Véu I — Limiar Azul *(v0.1.0)* | Véu II — Bruma Turquesa | Véu III — Fendas Violeta | Véu IV — Maré Dourada *(Op. A)* | Véu V — Horizonte Antigo *(Op. A)* |
|---|---|---|---|---|---|
| **Humor visual** | Noite calma e familiar; ponto de partida sereno | Bruma fria oceânica com toques âmbar sutis | Profundidade dramática e mistério eletrostático | Águas abissais verdes sob reflexo ouro velho | Vazio cristalino, solene e de alcance imenso |
| **`background` / `fog`** | `#03040a` | `#030a0f` | `#070412` | `#040b0c` | `#02050c` |
| **`fogDensity`** (`FogExp2`) | `0.00110` | `0.00120` | `0.00115` | `0.00100` | `0.00078` |
| **`hemiSky`** / **`hemiGround`** | `#9ec0ff` / `#1c1433` | `#8ee4e0` / `#12232c` | `#b49cff` / `#201038` | `#9ed4c4` / `#261d12` | `#cfe4ff` / `#14192b` |
| **`hemiIntensity`** | `0.65` | `0.68` | `0.64` | `0.70` | `0.72` |
| **`keyColor`** / **`keyIntensity`** | `#fff1dc` / `2.10` | `#ffebd0` / `2.05` | `#f6e8ff` / `2.15` | `#ffe4b5` / `2.20` | `#fff6e8` / `2.25` |
| **`rimColor`** / **`rimIntensity`** | `#5fb8ff` / `0.85` | `#5fe0c9` / `0.90` | `#a478ff` / `0.95` | `#d4b172` / `0.90` | `#a8d4ff` / `1.00` |
| **`nebula[4]`** *(novos chunks)* | `#3d6ea8`, `#caa15e`, `#7a5cc0`, `#2f8f86` | `#237c82`, `#3d6ea8`, `#b89458`, `#44a89d` | `#5d42a8`, `#8c52b8`, `#355396`, `#b876c9` | `#256e6a`, `#b88d4c`, `#3c7a76`, `#8f6b3e` | `#4f77ad`, `#c8b48a`, `#7c6fb8`, `#8ab4d6` |
| **`bloomStrength`** *(normal)* | `0.68` | `0.70` | `0.72` | `0.74` | `0.76` *(teto `<= 0.78`)* |
| **`bloomHushed`** *(com `Q`)* | `0.32` | `0.33` | `0.34` | `0.34` | `0.35` *(teto `<= 0.36`)* |

### 2.2 Regras de transição e segurança de bloom

1. **Interpolação contínua (`transitionDurationSec = 10.0 s`):** `scene.background`, `scene.fog.color`, `scene.fog.density`, cores/intensidades de `hemiLight`/`keyLight`/`rimLight` e `bloomTarget` interpolam suavemente via `lerp` com curva `smoothstep` (nunca troca instantânea).
2. **Novos chunks vs. chunks ativos:** a paleta `nebula[4]` do novo Véu é aplicada aos **novos chunks gerados** (sem regenerar nem piscar os chunks já visíveis). A mudança imediata de `fog` + `background` + `rimLight` + `AmbientPad` garante percepção orgânica já nos primeiros 3–4 segundos.
3. **Contrato rígido com `Q` (silêncio):**
   - Com `Q` ativo, `PostFX` sempre usa `profile.bloomHushed` (máx. `0.35`, nunca `bloomStrength`).
   - Entrar em um novo Véu com `Q` ativo interpola apenas de `bloomHushed(anterior)` para `bloomHushed(novo)` — diferença de no máximo `+0.01`, imperceptível como "clarão".
   - `exposure` permanece fixo em `1.08` e `bloomThreshold` em `0.85` em todos os Véus (protege o preto do espaço e evita estourar estrelas).

### 2.3 Ciclo VI+ — Ecos do Infinito

A partir do **Véu VI** (`veil >= 6`):
- **Seleção de arquétipo base:** cicla sobre os perfis **II → V** (`cycleIndex = (veil - 2) % 4` → arquétipos II, III, IV, V).
- **Variação sutil de matiz (`hueShift`):** a cada volta completa (`cycleLap = Math.floor((veil - 2) / 4)`), aplica deslocamento determinístico em HSL de **`±10°` alternado** (`+10°`, `-10°`, `+14°`, `-14°`, clampado a `±15°`) apenas em `background`/`fog`, `rimColor` e `nebula[]`, preservando:
  - Luminosidade de `background`/`fog` estritamente `<= 7%` (nunca clareia o vazio).
  - Saturação de `nebula[]` clampada `<= 55%` (nunca vira neon).
  - `bloomStrength` (`<= 0.76`) e `bloomHushed` (`<= 0.35`) travados no teto do Véu V.
  - Cores semânticas de relíquias, sonda e anomalias **intocadas**.

---

## 3. Especificação M1 — Presença visual da sonda nos Estágios de Luz (0 → 4)

A evolução da sonda precisa ser **sentida de costas em 3ª pessoa** (`followDistance: 8.2`) sem precisar de barra ou ícone no HUD (decisão `P-010 / 3A`). Os multiplicadores `haloScaleMult` e `probeLightMult` seguem exatamente `docs/sistemas/veus-e-luz.md`.

### 3.1 Tabela de parâmetros por Estágio (normal — `Q` inativo)

#### A. Elementos universais *(sempre ativos, inclusive com `probe.glb` externo)*

| Estágio (`✦`) | `halo` escala base (`haloScaleMult`) | `halo` opacidade base / pico `Shift` | `halo` cor tint | `probeLight` intens. base (`probeLightMult`) / alcance | `PlayerTrail` lifetime base / `Shift` | `PlayerTrail` largura base (`uBaseWidth`) / `alphaMult` | `PlayerTrail` cores (`uHot` / `uTail`) |
|---|---|---|---|---|---|---|---|
| **0** (`0 ✦`) | `1.05` (`×1.00`) | `0.24` / `0.62` | `#7fc4ff` | `2.20` (`×1.00`) / `28` | `0.85 s` / `1.55 s` | `0.22` / `×1.00` | `#dff4ff` / `#6fb8ff` |
| **1** (`60 ✦`) | `1.18` (`×1.12`) | `0.27` / `0.64` | `#7fc4ff` | `2.42` (`×1.10`) / `30` | `0.92 s` / `1.67 s` | `0.23` / `×1.04` | `#e3f6ff` / `#72bcff` |
| **2** (`160 ✦`) | `1.30` (`×1.24`) | `0.31` / `0.67` | `#8aceff` | `2.68` (`×1.22`) / `32` | `1.02 s` / `1.85 s` | `0.25` / `×1.10` | `#e8f8ff` / `#7bc3ff` |
| **3** (`320 ✦`) | `1.43` (`×1.36`) | `0.35` / `0.70` | `#9cd8ff` | `2.97` (`×1.35`) / `34` | `1.11 s` / `2.00 s` | `0.26` / `×1.16` | `#f0faff` / `#85cbff` |
| **4** (`550 ✦`) | `1.55` (`×1.48`) | `0.39` / `0.72` | `#b8e4ff` | `3.30` (`×1.50`) / `36` | `1.19 s` / `2.15 s` | `0.28` / `×1.22` | `#fff6e0` / `#8fd2ff` |

- **Tetos absolutos com `Shift` ativo (impulso):**
  - `halo.scale` máximo `<= 2.55` (fórmula sugerida: `baseScale + surgeGlow * (0.75 + (haloScaleMult - 1) * 0.45)`), mantendo a silhueta metálica da sonda legível dentro da aura.
  - `probeLight.intensity` máximo `<= 5.40` (`clamp(baseIntensity + surgeGlow * 2.4, 0, 5.4)`), evitando que relíquias a 3–5 u estourem para branco puro.
  - `PlayerTrail`: `SURGE_LIFETIME <= 2.20 s` (evita corte brusco no limite de `NODE_COUNT = 84` nós) e `alpha` final clampado `<= 0.92`.

#### B. Reforço do corpo procedural *(aplicado somente quando `coreMat` / `ringMat` existem — i.e., sem `probe.glb`)*

| Estágio (`✦`) | `coreMat.emissiveIntensity` base (teto `Shift`) | `ringMat.emissiveIntensity` | `ringMat.emissive` cor | Giro dos anéis (`spinMult`) |
|---|---|---|---|---|
| **0** (`0 ✦`) | `2.10` (`4.30`) | `0.25` | `#4a7bb8` | `×1.00` |
| **1** (`60 ✦`) | `2.22` (`4.38`) | `0.35` | `#5689c7` | `×1.05` |
| **2** (`160 ✦`) | `2.35` (`4.45`) | `0.55` | `#6ca8e6` | `×1.12` |
| **3** (`320 ✦`) | `2.50` (`4.52`) | `0.70` | `#8bc4f5` | `×1.18` |
| **4** (`550 ✦`) | `2.65` (`4.60`) | `0.88` | `#c8d6ee` *(toque ouro-prata)* | `×1.25` |

### 3.2 Pulso de despertar de Estágio (feedback silencioso)

Ao cruzar `60 / 160 / 320 / 550 ✦`:
- Dispara um **pulso de ressonância suave** de **`1.8 s`** (subida em `0.25 s`, decaimento exponencial em `1.55 s`) exclusivamente na sonda:
  - `halo.scale` recebe `+35%` momentâneo e `halo.opacity` `+0.18` (clampado `<= 0.78`).
  - `probeLight.intensity` recebe `+25%` momentâneo (respeitando o teto `5.4`).
  - `PlayerTrail` aquece brevemente `uHotColor` em direção a `#fff6e0` durante o pulso.
- **Proibido:** flash de tela cheia, shake de câmera ou partículas explosivas.

### 3.3 Compatibilidade com `probe.glb` externo e modo `Q` (silêncio)

1. **Com `probe.glb` carregado:** `PlayerController` zera `coreMat`, `innerRing` e `outerRing`. A evolução dos Estágios 0 → 4 continua 100% legível pelos **3 elementos universais** (`halo`, `probeLight` e `PlayerTrail`) e pelo pulso de despertar; o código só toca `coreMat`/`ringMat` sob guarda explícita (`if (this.coreMat)`).
2. **Com `Q` (silêncio) ativo:**
   - Todos os patamares acima são atenuados continuamente (interpolação suave `~0.8 s`, sem corte seco):
     - `halo.material.opacity` × **`0.65`**
     - `probeLight.intensity` × **`0.72`**
     - `coreMat.emissiveIntensity` e `ringMat.emissiveIntensity` × **`0.75`**
     - `PlayerTrail` `alphaMult` × **`0.78`**
     - Amplitude do pulso de despertar × **`0.50`**
   - Combinado ao `bloomHushed` (`0.32 – 0.35`), a sonda continua mostrando evolução de Estágio (tamanho da aura, comprimento da trilha e harmonia dos anéis) sem jamais gerar clarão incômodo.

---

## 4. Critérios verificáveis de revisão visual do M1

Para receber **APROVADO** do `diretor-de-arte` no navegador desktop (testando `npm run dev` com o núcleo procedural e, quando aplicável, fallback `probe.glb`):

1. **Silhueta e leitura em P&B / miniatura:** sonda, 3 raridades de relíquia e 3 anomalias distinguíveis sem depender de cor, mesmo com a sonda no Estágio 4 + `Shift`.
2. **Arco perceptível nos Véus I → V:** comparando capturas estáticas de cada Véu lado a lado, há mudança clara de humor cromático e profundidade de névoa entre todos os 5 Véus (especialmente I vs. III vs. IV vs. V), mantendo o fundo sempre escuro (`L <= 7%`).
3. **Transição contínua (~10 s):** cruzar de um Véu para o seguinte não gera salto de cor, flicker em `fog` nem regeneração abrupta de chunks visíveis.
4. **Ciclo VI+ seguro:** forçar Véus VI a X mantém variedade sutil sem cores neon, sem clarear o vazio e sem ultrapassar o teto de bloom do Véu V.
5. **Evolução legível da sonda (Estágios 0 → 4):** comparando Estágio 0 vs. Estágio 2 vs. Estágio 4 em câmera normal de 3ª pessoa, percebe-se claramente maior aura, trilha mais longa/nítida e brilho dos anéis (e continua legível apenas por halo + luz + trilha sem anéis procedurais).
6. **Zero estouro de bloom e respeito total a `Q`:** em Véu V + Estágio 4 + `Shift` próximo a uma relíquia épica, o núcleo da sonda e da relíquia preservam forma/cor (não viram bola branca estourada). Ativar `Q` durante transições de Véu ou Estágio mantém brilho contido sem clarão.
7. **Semântica intacta:** em todos os Véus, relíquias (`#d8c37a`, `#5fe0c9`, `#c98bff`) e ondas de choque (`#c04fe0`) mantêm contraste claro contra o fundo e as nebulosas.
8. **Silêncio visual coerente com a UI:** nenhuma adição do M1 introduz poluição visual, ícones gritantes ou indicadores de Estágio fixos no HUD (Pilar 2).

---

## UI

> **Status:** **Aprovado pelo Diretor em 2026-12-07** (Etapa 1 do Milestone M1 — Opção A: bloco único silencioso no painel `C`; pronto para implementação).
> Baseado nos componentes reais da `v0.1.0` (`src/style.css`, `StartScreen.js`, `Hud.js`, `Radar.js`, `CollectionPanel.js`, `StarChart.js`, `StatusBadge.js`, `Toast.js`, `PoeticText.js`), na bíblia visual acima e nos textos de `docs/21-roteiro.md`.

---

### 5. Padrão de interface base

#### 5.1 Grade, bordas e zonas da tela (desktop)
- **Unidade de espaçamento:** múltiplos de `0.25rem` (`4 px`).
- **Regra de ocupação:** o espaço 3D é sempre o protagonista; o HUD fixo mora exclusivamente nas bordas e nunca cria barras sólidas opacas.
  - **Borda superior (`padding: 0.9rem 1.2rem`):** `.hud-top` em flex (`hud-left` à esquerda, `hud-right` à direita).
  - **Topo-centro (`top: 3.1rem`):** `.radar-wrap` (`128 × 128 px`) centralizado, mantendo folga vertical de pelo menos `12 px` abaixo da linha do `.hud-top`.
  - **Borda inferior-centro:** `.toast` (`bottom: 4.2rem`) e `.poetic-text` (`bottom: 1.6rem`), sem nunca sobrepor um ao outro.
  - **Borda inferior-esquerda:** `.status-badge` (`bottom: 1.6rem`, `left: 1.4rem`) — livre de colisão com `.poetic-text` (`max-width: 34rem`).
  - **Camadas modais sob demanda (somente quando chamadas):**
    - Painel `C` (`.collection-panel`): centralizado, largura `min(26rem, 90vw)`, altura máxima `72vh`, padding interno `1.25rem 1.5rem`, raio `8 px`.
    - Carta Estelar (`Tab`, `.starchart-wrap`): tela cheia (`z-index: 20`) com legenda única na borda inferior.
- **Exclusividade e ordem de camadas:**
  - `C` (Coleção) e `Tab` (Carta Estelar) são **mutuamente exclusivos**: abrir um fecha o outro suavemente.
  - `Esc` fecha qualquer camada aberta (na confirmação de limpeza dentro de `C`, o primeiro `Esc` cancela a confirmação e o segundo fecha o painel).
  - Ao abrir `C`, o jogo libera `Pointer Lock` (`document.exitPointerLock()`, se ativo) para exibir o cursor e permitir clique/rolagem; clicar fora do painel (no canvas) fecha o painel e retoma a deriva com `Pointer Lock`.

#### 5.2 Tipografia e tamanhos mínimos
- **Família:** `'Segoe UI', system-ui, -apple-system, sans-serif` (mantida da `v0.1.0`, zero carregamento de fonte externa — Pilar 4).
- **Escala e hierarquia (por tamanho, peso e espaçamento, sem enfeite):**

| Papel | Tamanho | Peso / estilo | Tracking / caixa |
|---|---|---|---|
| Título principal (`StartScreen`) | `2.4rem` (`38.4 px`) | `300` | `0.55em` · MAIÚSCULAS |
| Título de painel (`COLEÇÃO`) / marca HUD | `0.85rem` (`13.6 px`) | `300` | `0.2em` / `0.5em` · MAIÚSCULAS |
| Texto poético / subtítulo | `0.85rem – 1rem` (`13.6 – 16 px`) | `400` *itálico* | normal · minúsculas |
| Corpo / lista / botões / toast | `0.8rem – 0.85rem` (`12.8 – 13.6 px`) | `400` / `600` (destaque) | `0.02em – 0.04em` · minúsculas |
| HUD topo / legendas / metadados | `0.75rem` (`12 px`) *(mínimo útil)* | `400` / `600` (tecla) | `0.04em` · minúsculas |
| Micro-rótulo passivo (`.starchart-label`, distância no radar) | `0.72rem` (`11.5 px`) *(piso absoluto de UI DOM; `9 px` só no número auxiliar do canvas do radar)* | `400` | `0.10em` |

- **Tamanhos mínimos obrigatórios (desktop):**
  - **Texto interativo e de leitura ativa:** `>= 12 px` (`0.75rem`).
  - **Área clicável de qualquer botão, aba ou fechar:** altura mínima `32 px` (`min-height: 2rem`), largura mínima `32 px` e padding horizontal `>= 0.75rem` (`12 px`).

#### 5.3 Paleta de UI, superfícies e contraste
Todas as cores derivam da paleta base da Seção 1.2:

| Token / uso | Valor | Contraste sobre `#060912` | Regra de uso |
|---|---|---|---|
| Fundo de overlay (`C`, toast) | `rgba(6, 9, 18, 0.88)` + `backdrop-filter: blur(6px)` | — | Superfície silenciosa sem bloquear totalmente a profundidade atrás. |
| Borda fina de superfície | `rgba(169, 191, 224, 0.20)` (divisores internos `0.09`) | — | Contorno astronômico de `1 px`; nunca sombra pesada. |
| Texto principal (`--hud-text`) | `#a9bfe0` | `~10.8:1` | Títulos, teclas em negrito, valores ativos, rótulos de ação em hover. |
| Texto secundário legível (`--hud-muted` *novo token*) | `#8fa7c9` | `~7.9:1` | Texto de botões em repouso, resumo de memória, subtítulos clicáveis (garante AA >= 4.5:1). |
| Texto terciário passivo (`--hud-dim`) | `#5c6f92` | `~4.0:1` | Legendas fixas do HUD, separadores, rótulos não interativos, aviso de fallback. |
| Texto poético (`--poetic-text`) | `#8ea0c9` | `~7.4:1` | Frases poéticas e subtítulo calmo do diário em itálico. |
| Zona atual | `#c9b46a` | `~9.6:1` | Nome e distância da zona no HUD. |
| Semântica de raridade | `#d8c37a` (comum) · `#5fe0c9` (raro) · `#c98bff` (épica) | `>= 8.0:1` | Invariantes em todos os Véus. |
| Foco de teclado (`:focus-visible`) | `1px solid rgba(127, 196, 255, 0.75)` + `outline-offset: 2px` | — | Usa o Azul da Sonda (`#7fc4ff`); nunca suprimir o foco de teclado. |
| Ação destrutiva contida (`--accent-warn`) | `#e0748a` (borda `0.35`, hover fundo `0.10`) | `~6.9:1` | Exclusivo para `'sim, limpar'` e `● desorientado`. Nunca vermelho neon/sólido. |

#### 5.4 Estados padrão de elementos interativos e regra de `Q` (silêncio)
- **Normal:** fundo transparente, texto `#8fa7c9`, borda `1px solid rgba(169, 191, 224, 0.16)` (ou sem borda em ações terciárias).
- **Hover:** texto `#a9bfe0`, fundo `rgba(169, 191, 224, 0.08)`, borda `rgba(169, 191, 224, 0.30)`, transição `0.2s ease`.
- **Foco (teclado):** anel `:focus-visible` em `rgba(127, 196, 255, 0.75)` (mantém o mesmo destaque de legibilidade do hover).
- **Pressionado (`:active`):** fundo `rgba(169, 191, 224, 0.14)`, leve queda de opacidade para `0.88`.
- **Desligado (`disabled`):** opacidade `0.38`, `cursor: default`, sem alteração no hover e acompanhado de motivo discreto (texto/tooltip curto acessível, ex.: `'nada guardado ainda'`).
- **Carregando / Erro / Vazio:** sem spinner barulhento nem caixa de erro vermelha; carregamento opcional da `StartScreen` continua em linha única discreta; erro de armazenamento degrada silenciosamente para fallback em memória; vazio usa frase contemplativa em itálico.
- **Regra de `Q` (silêncio) na UI:** quando `hushed` está ativo (ex.: classe `.is-hushed` em `#hud-root`), animações pulsantes da UI (`.status-badge`, `.start-hint` e realce do Estágio 3 na Carta Estelar) reduzem opacidade/amplitude ou pausam em estado estático calmo; `.poetic-text` mantém opacidade contida (`<= 0.72`) e nenhuma transição pisca.

---

### 6. Especificação UI do Milestone M1

#### 6.1 HUD e Tela Inicial (`StartScreen` + `Hud`)
1. **Validação de silêncio para Estágios de Luz (decisão `P-010 / 3A`):**
   - **Zero elementos novos de Estágio de Luz no HUD.** Não adicionar número de estágio, barra de progresso, ícone de nível nem texto extra perto de `✦ {n} luz`.
   - Os contadores em `.hud-right` permanecem estritamente: zona (`{nome} · {dist} al`), `◆ {comum}`, `◆ {raro}`, `◆ {épica}`, `✦ {luz} luz`, `véu {romano}`.
   - **Véus altos (`> X`):** manter algarismos romanos até `X` e, acima de `X`, exibir número arábico limpo (`véu 11`, `véu 12`) ou conversão romana válida até `XX` sem aumentar largura a ponto de empurrar a linha.
2. **Inclusão discreta de `Tab — carta` (decisão `P-009 / 1A`):**
   - **`StartScreen` (`.start-controls`):** incluir `<span><b>tab</b> — carta</span>`, formando **8 itens equilibrados** (2 linhas de 4 em desktop `max-width: 40rem`):
     `mouse — olhar` · `WASD — deriva` · `shift — impulso` · `E — escutar` · `tab — carta` · `C — coleção` · `Q — silêncio` · `M — som`.
   - **Ação principal única da `StartScreen`:** o clique em qualquer área (ou `Enter`/`Space` no container focável) inicia a deriva, sinalizado pelo pulso suave `'clique para começar'` — nenhum botão secundário compete com o início.
   - **`Hud` (`.hud-legend`):** incluir `<span><b>tab</b> carta</span>` na mesma ordem lógica (`WASD deriva`, `shift impulso`, `E escutar`, `tab carta`, `C coleção`, `Q silêncio`, `M som`), preservando `white-space: nowrap` por item e `gap` limpo para nunca colidir com `.radar-wrap` nem comprimir `.hud-right` em `1280×720`.
3. **Encenação de frases (`PoeticText`):** manter posição única em `.poetic-text` (`bottom: 1.6rem`), sem caixa/borda atrás, respeitando a fila de prioridade e silêncio durante `disoriented` definida em `docs/21-roteiro.md` (Seção 5).

---

#### 6.2 Diário local no painel `C` (`CollectionPanel`)

##### Decisão de UX para o Diretor: organização de "deriva atual" vs. "memória persistida"
Como cada visita recomeça fresca no **Véu I / Estágio 0** enquanto o diário guarda o histórico em `localStorage` (`P-003`), há **2 opções** para estruturar o painel `C`:

- **Opção A *(Recomendada)* — Bloco único silencioso com cabeçalho de memória + grupos discretos na lista (`desta deriva` / `guardado antes`):**
  - **Como funciona:** ao apertar `C`, o jogador vê imediatamente no topo o resumo persistido (`véu mais distante · IV` + totais guardados por raridade) e, logo abaixo na mesma lista rolável, os achados da visita atual sob o micro-divisor `desta deriva` seguidos pelos achados de visitas anteriores sob `guardado antes` (omitindo qualquer grupo vazio).
  - **Por quê:** zero cliques extras (crucial com `Pointer Lock`), preserva a sensação poética de caderno aberto (Pilar 2) e garante que, ao reabrir o navegador e apertar `C`, a memória persistida aparece imediatamente na tela (critério de playtest do M1).
- **Opção B — Duas abas discretas (`esta deriva` / `diário`):**
  - **Como funciona:** barra minimalista de 2 abas abaixo do título `COLEÇÃO`, separando completamente os achados da sessão atual (aba `esta deriva`) do histórico acumulado com véu mais distante e totais (aba `diário`, aberta por padrão quando já houver memória salva de visitas anteriores).
  - **Trade-off:** separação mais rígida entre sessão e histórico, porém adiciona mais um controle clicável/navegável em uma tela que deveria ser apenas um respiro rápido.

> *A especificação abaixo segue a **Opção A (recomendada)** como baseline; caso o Diretor escolha a **Opção B**, o cabeçalho e o rodapé permanecem idênticos e apenas o corpo central recebe as 2 abas de altura `32 px` com sublinhado fino de `1 px` em `--hud-text`.*

##### Estrutura do painel `C` (layout em 3 faixas, cabeçalho e rodapé fixos)
```text
┌──────────────────────────────────────────────────────────┐
│ COLEÇÃO                                            [ × ] │  <- cabeçalho fixo
│ o que ficou guardado de outras derivas.                  │  <- subtítulo (PoeticText tone)
│                                                          │
│ véu mais distante · IV        ◆ 12   ◆ 5   ◆ 2  (19)     │  <- faixa de memória (1 linha)
├──────────────────────────────────────────────────────────┤
│ desta deriva                                             │  <- micro-divisor (se houver)
│ ◆ Semente de Órion                                comum  │
│ ◆ Prisma de Vespera                                raro  │
│                                                          │  <- lista com scroll interno
│ guardado antes                                           │  <- micro-divisor (se houver)
│ ◆ Coroa do Limiar                                 épica  │
│ ◆ Lente de Caelum                                 comum  │
├──────────────────────────────────────────────────────────┤
│ memória apenas desta deriva.          [ limpar memória ] │  <- rodapé fixo
└──────────────────────────────────────────────────────────┘
```
- **Largura e rolagem:** `width: min(26rem, 90vw)`, `max-height: 72vh`, `display: flex; flex-direction: column`. Apenas a lista central (`<ul>` / container de grupos) rola (`overflow-y: auto`), mantendo cabeçalho e rodapé sempre visíveis e nunca cortados.
- **Cabeçalho:**
  - Título `COLEÇÃO` (esquerda) + botão discreto de fechar `×` (`aria-label="fechar coleção"`, `title="fechar (C ou Esc)"`, área clicável `32 × 32 px`) à direita.
  - Subtítulo em itálico `--poetic-text` (`0.78rem`): `'o que ficou guardado de outras derivas.'` *(sincronizado com a decisão aberta de `docs/21-roteiro.md`)*.
  - Faixa de resumo persistido (`border-bottom: 1px solid rgba(169, 191, 224, 0.10)`): à esquerda `'véu mais distante · {roman}'` (em `#8fa7c9`, com `{roman}` em `--hud-text`); à direita contadores acumulados `◆ {c}`, `◆ {r}`, `◆ {e}` nas cores semânticas de raridade.
- **Lista de descobertas:**
  - Micro-divisores (`0.72rem`, `--hud-dim`, minúsculas, `letter-spacing: 0.08em`): `'desta deriva'` e `'guardado antes'`. Se o jogador só tiver itens em um dos grupos (ex.: primeira sessão ou acabou de reabrir a aba sem coletar nada ainda), o micro-divisor é omitido para evitar ruído.
  - Cada item mantém a linha limpa da `v0.1.0`: `◆ {nome}` na cor da raridade à esquerda (com `text-overflow: ellipsis` em `min-width: 0` para nunca quebrar/estourar) e `{raridade}` (`comum` / `raro` / `épica`) em `--hud-dim` à direita (`flex-shrink: 0`).
  - Limite visual de exibição confortável (ex.: até `60` registros mais recentes ordenados do mais novo para o mais antigo, enquanto os contadores do cabeçalho refletem sempre o total real acumulado).
- **Rodapé (ação secundária e status silencioso):**
  - Alinhado em flex (`justify-content: space-between`, `align-items: center`, `min-height: 2.25rem`, borda superior fina `rgba(169, 191, 224, 0.10)`).
  - **Esquerda:** vazio no estado normal com `localStorage` ativo; exibe `'memória apenas desta deriva.'` no fallback sem `localStorage`; ou `'a memória voltou ao silêncio.'` por `~3 s` logo após limpar.
  - **Direita:** botão `'limpar memória'` (`min-height: 32 px`, texto `0.75rem`, estilo discreto sem ícone nem vermelho).

##### Matriz completa de estados do painel `C`

| Estado | Aparência e comportamento | Mouse / Teclado |
|---|---|---|
| **Normal (com histórico)** | Exibe resumo persistido (`véu mais distante · {roman}` + totais `◆`) e lista com `desta deriva` / `guardado antes`. Botão `'limpar memória'` ativo no rodapé. | Cursor livre (Pointer Lock liberado). Roda do mouse rola lista. `Tab` navega `×` → `'limpar memória'`; `C` ou `Esc` fecha. |
| **Vazio** *(1ª visita ou pós-limpeza)* | Cabeçalho mostra `véu mais distante · I` e `◆ 0 ◆ 0 ◆ 0`. Lista mostra apenas `'nada foi recolhido ainda. o vazio segue inteiro.'` (itálico, `--hud-dim`). Botão `'limpar memória'` fica **desligado** (`disabled`, opacidade `0.38`, `title="nada guardado ainda"`, `aria-disabled="true"`). | Botão desligado não dispara confirmação nem hover. `C`, `Esc` ou `×` fecha. |
| **Fallback sem `localStorage`** | Funciona normalmente usando apenas memória da aba. Rodapé esquerdo mostra permanentemente `'memória apenas desta deriva.'` (`--hud-dim`, sem alerta ou borda de erro). Se houver itens nesta deriva, `'limpar memória'` continua operando sobre o diário em memória. | Idêntico ao estado normal. |
| **Confirmação inline de limpeza** | Clique 1 em `'limpar memória'` troca a área do rodapé (no próprio lugar, sem modal nem `window.confirm`) por: texto `'apagar o que foi guardado?'` (`--hud-text`) + botão `'deixar'` (estilo neutro, **recebe foco inicial**) + botão `'sim, limpar'` (texto `--accent-warn` `#e0748a`, borda `rgba(224, 116, 138, 0.35)`). | `Tab` alterna `'deixar'` ↔ `'sim, limpar'`. `Enter`/`Space` confirma o botão focado. 1º `Esc` cancela e volta ao rodapé normal; fechar com `C` também cancela a confirmação. |
| **Pós-limpeza** | Zera o diário salvo (`localStorage` + cache do diário), **sem interromper a deriva 3D nem resetar o voo atual**. Lista entra imediatamente no estado vazio (`'nada foi recolhido ainda...'`), `véu mais distante` volta ao véu atual (`I` se não avançou) e rodapé esquerdo exibe `'a memória voltou ao silêncio.'` em `--poetic-text` (fade-out suave após `3 s`). | Foco retorna de forma segura ao painel / botão `×` (nunca perde foco em elemento removido). |
| **Erro de leitura/escrita** *(JSON corrompido / quota)* | Captura erro silenciosamente, limpa entrada inválida ou cai no modo em memória e exibe o estado de **Fallback sem `localStorage`**. Zero erro no console não tratado, zero caixa de erro técnica. | Idêntico ao fallback. |

---

#### 6.3 Carta Estelar (`Tab` / `StarChart`) — Destaque sutil no Estágio 3+ de Luz

- **Escala de alcance (`veus-e-luz.md`):** o `RANGE` da Carta deixa de ser fixo em `1800` e acompanha `LIGHT_STAGES[stage].starChartRange` (`1800 → 1950 → 2150 → 2400 → 2600`), expandindo o horizonte silenciosamente sem mostrar números ou rótulo de estágio.
- **Correção visual base (Estágios 0 → 4):** em `StarChart._drawRelic`, desenhar o halo translúcido usando `ctx.globalAlpha = 0.16` sobre a cor hex da raridade (evitando o bug atual de `.replace('rgb', 'rgba')` em cor hex, que deixava o halo opaco).
- **Destaque sutil ativado no Estágio 3 e mantido no Estágio 4 (`lightStage >= 3`, `>= 320 ✦`):**
  Mantém exatamente a estética de mapa astronômico minimalista, diferenciando prioridades por **geometria + halo fino** (legível inclusive em P&B e para daltonismo), **sem rótulos de texto sobre o mapa**:

| Objeto na Carta | Estágios 0 – 2 *(base)* | Estágio 3 – 4 *(lucidez ampliada — normal)* | Com `Q` (silêncio) ativo |
|---|---|---|---|
| **Relíquia Comum** (`#d8c37a`) | Ponto + halo translúcido `0.16` | **Inalterada** (recua naturalmente na hierarquia visual). | Inalterada. |
| **Relíquia Rara** (`#5fe0c9`) | Ponto + halo translúcido `0.16` | +1 anel fino concêntrico estático (`r = size + 3.5 px`, `lineWidth: 0.7`, `rgba(95, 224, 201, 0.30)`). | Anel em `0.20` de opacidade. |
| **Relíquia Épica** (`#c98bff`) | Ponto + halo translúcido `0.16` | +1 anel orbital fino em respiração lenta (`0.35 Hz`, `r = size + 6..7.5 px`, `lineWidth: 1.0`, `rgba(201, 139, 255, 0.38..0.58)`) + **4 micro-traços cardinais** (`2.5 px` fora do anel, estilo astrolábio). | Respiração congelada (estático em `r = size + 6.5 px`, opacidade `0.30`); micro-traços mantidos em `0.25`. |
| **Buraco Negro** | Disco negro + 2 anéis âmbar | +1 anel externo de atração **tracejado fino** (`r = 15 px`, `setLineDash([3, 4])`, `lineWidth: 0.8`, `rgba(255, 233, 201, 0.24)`). | Tracejado em `0.15` de opacidade. |
| **Magnetar** | Núcleo pulsante + 2 anéis azuis | +**2 micro-eixos polares** cruzando o anel (`±11 px`, `lineWidth: 0.8`, `rgba(159, 184, 255, 0.32)`), espelhando os jatos 3D. | Micro-eixos estáticos em `0.20` de opacidade; pulso do núcleo atenuado. |
| **Onda de Choque** (`#c04fe0`) | 2 anéis magenta pulsantes | Sem adorno extra (evita poluir o mapa no Véu V, onde são frequentes); apenas mantém `0.65` de opacidade no anel externo. | Pulso atenuado (`0.45` de opacidade). |

- **Rodapé da Carta (`.starchart-label`):** mantém o texto limpo `'CARTA ESTELAR · TAB para fechar'`, ajustando `font-size` de `0.65rem` para `0.72rem` (`11.5 px`) e `opacity: 0.65` (e `0.48` com `Q`) para leitura confortável sem distrair.

---

### 7. Critérios verificáveis de prova em captura (UI — Milestone M1)

Para aprovar a implementação de UI no navegador desktop (capturas obrigatórias em **`1280×720`** e **`1920×1080`**, mais verificação de não-quebra em **`1024×768`**):

1. **Legibilidade e toque/clique:** nenhum texto interativo `< 12 px` (`0.75rem`); nenhum botão/fechar `< 32 px` de altura; contraste legível sobre o fundo do Véu I (`#03040a`) e do Véu V (`#02050c`) com nebulosas atrás.
2. **Zero corte e zero sobreposição:**
   - `StartScreen` exibe os 8 controles incluindo `tab — carta` sem cortar nem embolar, com `'clique para começar'` como única chamada principal.
   - `Hud` exibe `tab carta` na legenda sem colidir com `.radar-wrap` nem truncar `.hud-right` (inclusive com nomes longos de zona e `véu V` / `véu 12`).
   - `.toast`, `.poetic-text` e `.status-badge` coexistem sem sobreposição quando disparados simultaneamente.
3. **HUD fiel a `P-010 / 3A`:** captura nos Estágios 0, 2 e 4 comprova ausência total de barras, ícones ou rótulos novos de Estágio de Luz no HUD.
4. **Estados completos do painel `C` (6 capturas/provas):**
   - **(a) Vazio:** frase `'nada foi recolhido ainda. o vazio segue inteiro.'`, `véu mais distante · I`, botão `'limpar memória'` desabilitado (`0.38`) sem ação.
   - **(b) Populado + memória persistida:** após recarregar a aba (nova visita no Véu I / Estágio 0) e coletar 1 relíquia, o painel mostra claramente o resumo persistido (`véu mais distante`, totais `◆`) e a separação entre `desta deriva` e `guardado antes`, com scroll interno sem esconder cabeçalho nem rodapé.
   - **(c) Foco de teclado e hover:** `:focus-visible` visível no botão fechar e em `'limpar memória'`; `Pointer Lock` liberado ao abrir `C`.
   - **(d) Confirmação inline silenciosa:** clique em `'limpar memória'` troca o rodapé por `'apagar o que foi guardado?'` + `'deixar'` (focado) + `'sim, limpar'`, sem modal externo.
   - **(e) Pós-limpeza:** clicar em `'sim, limpar'` zera o diário, entra no estado vazio e mostra `'a memória voltou ao silêncio.'` sem travar a deriva.
   - **(f) Fallback sem `localStorage`:** com `localStorage` bloqueado/lançando exceção, o painel abre normalmente com `'memória apenas desta deriva.'` no rodapé e zero erro não tratado no console.
5. **Carta Estelar (`Tab`) — Estágio 0–2 vs. Estágio 3+ (e com `Q`):**
   - Comparação lado a lado comprova que no Estágio 3+ relíquias épicas (anel + 4 micro-traços), buracos negros (anel tracejado) e magnetares (micro-eixos polares) se destacam com clareza sem poluir o mapa nem adicionar texto.
   - Com `Q` ativo, pulsações pausam/suavizam e nenhum elemento brilha demais.
   - Abrir `Tab` fecha `C` (e vice-versa); `Esc` fecha a camada ativa sem abrir outra.

---

### 8. Decisão aberta de UI para o Diretor

1. **Organização do painel `C` (Seção 6.2):** prefere a **Opção A — Bloco único silencioso com resumo de memória no topo e micro-divisores `desta deriva` / `guardado antes`** *(recomendada: zero cliques extras, memória visível de imediato ao reabrir o jogo)* ou a **Opção B — Duas abas discretas (`esta deriva` / `diário`)**?

