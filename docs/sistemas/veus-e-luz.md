# Sistema: Véus e Luz (Arco de 5 a 10 minutos)

> **Status:** Aprovado pelo Diretor em 2026-12-07 (P-002, P-003 e P-010 fechados) — **pronto para handoff** para `diretor-de-arte`, `ui-designer` e `programador`.

---

## 1. Objetivo e experiência desejada

### Sensação alvo
Sentir que o cosmos **responde e se aprofunda** conforme você se afasta e carrega mais luz — não como quem "sobe de nível" ou destrava portas trancadas, mas como quem atravessa camadas de um oceano noturno onde a cor, o som e a própria lucidez dos sentidos se transformam devagar.

### Comportamento que queremos cultivar
- Alternar livremente entre **derivar longe** (curiosidade pelo próximo véu) e **desviar da rota para recolher relíquias** (curiosidade pela luz e pela coleção).
- Perceber a mudança de região/véu pelos sentidos (cor do vazio, névoa, respiração musical, silhuetas de fenômenos) antes mesmo de olhar o HUD.
- Usar `E` (escutar) e `Tab` (Carta Estelar) com prazer crescente à medida que a sonda desperta sua percepção.

### Ligação com os Pilares e necessidades do jogador
- **Pilar 1 (Deriva sem punição, com presença):** nenhum véu exige quantidade mínima de luz, nada é perdido ao ser desorientado e não há falha.
- **Pilar 2 (Silêncio que fala):** transições de véu acontecem por interpolação lenta (`8–12s`) de paleta, iluminação e música; estágios de luz se anunciam por presença visual/sonora e frases curtas, nunca por pop-ups arcade.
- **Pilar 3 (Curiosidade no infinito, não lista de tarefas):** véus e luz correm em paralelo sem portões nem checklists; o jogador escolhe se quer ir fundo ou colher com calma.
- **Pilar 4 (Entrada imediata e leveza procedural):** tudo é dirigido por parâmetros leves em shaders, luzes, Web Audio e geração de chunks — zero dependência de assets pesados.
- **Autonomia, competência e relação:** autonomia total de rumo; competência perceptível ao ler e navegar regiões com mais anomalias e alcance crescente; relação afetiva com a sonda (que ganha presença) e com um espaço vivo que muda de humor.

---

## 2. Regras do sistema

O sistema tem **dois eixos paralelos e independentes** (sem portão entre eles):

### Eixo A — Véus (transformação do cosmos pela deriva)
- **Entrada:** distância de deriva percorrida acumulada pela sonda (`state.driftDistance`, alimentada por `player.update(dt)` — progressão monotônica que não regride no voo 3D livre, conforme P-010 / 1A).
- **Ritmo de transição (calibrado para 5–10 min):**
  - Na `v0.1.0`, a sonda voa a até `34 u/s` (normal) e `70 u/s` (impulso); em deriva calma com pausas e desvios, a média observada fica em **~25–32 u/s** (~1.500–1.900 u/min).
  - O ritmo atual (`900 u` por véu) troca de véu a cada ~30s — rápido demais para cada camada respirar.
  - **Nova regra:** cada véu usa um limiar progressivo suave (`baseDistance + (v - 1) * stepIncrease`, com teto `maxStepDistance`), gerando a primeira transição perto de **1,2–1,5 min** (quebrando a monotonia cedo) e completando os **5 arquétipos principais (Véus I → V)** em **6 a 9 minutos** de deriva calma.
- **Saídas ao mudar de Véu:**
  1. **Atmosfera visual (interpolação suave em `transitionSec`):** cor de fundo/fog, densidade da névoa, paleta das novas nebulosas, tonalidade da `HemisphereLight`/`rimLight` e intensidade relativa de bloom (sempre respeitando o redutor de `Q` silêncio).
  2. **Harmonia musical (`AmbientPad`):** transposição gradual do conjunto de raízes/modos musicais, abertura do filtro passa-baixa (`filterBase`), cadência das notas melódicas e profundidade do reverb — sempre via `setTargetAtTime` longo (sem cortes secos).
  3. **Geração de novos chunks (`ChunkManager`):** novos chunks gerados após a entrada no véu usam os pesos de raridade (`comum`/`raro`/`épica`) e chances de fenômenos (`shockwave`, `blackHole`, `magnetar`) do véu atual. Chunks já carregados não "piscam" nem se regeneram abruptamente.
  4. **Retorno ao jogador:** transição de cor e som + atualização do algarismo romano no HUD + frase poética de marco (`milestone`) + acorde/eco sutil em `Sfx`.
- **Além do Véu V (Véu VI em diante):** os perfis atmosféricos e musicais entram em **ciclo harmônico** sobre os arquétipos II–V (com variações sutis de matiz), enquanto raridades e chances de anomalias ficam travadas no teto seguro do Véu V.

#### Arquétipos iniciais dos Véus (proposta de design — refinamento visual/sonoro com `diretor-de-arte`)

| Véu | Arquétipo provisório | Humor visual (alvo) | Humor musical (`AmbientPad`) | Raridades (C / R / É) | Anomalias (SW / BH / Mag) |
|---|---|---|---|---|---|
| **I** | Limiar Azul *(base v0.1.0)* | Azul-noite profundo (`#03040a`), nebulosas azuladas suaves | Raízes calmas (`A1/B1/G1/E1`), filtro `320 Hz` | `0.65 / 0.25 / 0.10` | `0.50 / 0.07 / 0.07` |
| **II** | Bruma Turquesa | Tons turquesa e mais cometas no meio-campo | Filtro mais aberto (`380 Hz`), melodia um pouco mais presente | `0.60 / 0.28 / 0.12` | `0.54 / 0.08 / 0.09` |
| **III** | Fendas Violeta | Nebulosas escuras, restos de supernova e mais buracos negros | Raízes mais graves/misteriosas, LFO mais lento | `0.54 / 0.31 / 0.15` | `0.58 / 0.11 / 0.11` |
| **IV** | Maré Dourada | Poeira dourada e aglomerados estelares | Melodia espaçada e cristalina, reverb mais amplo | `0.48 / 0.34 / 0.18` | `0.62 / 0.12 / 0.13` |
| **V** | Horizonte Antigo *(ápice 5–10m)* | Galáxias mais presentes e os Pilares da Criação | Harmonia expansiva e solene, oitava aérea mais clara | `0.42 / 0.36 / 0.22` | `0.65 / 0.12 / 0.15` |
| **VI+** | Ecos do Infinito | Cicla arquétipos II–V com leve deslocamento de matiz | Cicla perfis harmônicos II–V | Teto do Véu V | Teto do Véu V |

---

### Eixo B — Luz (`✦`) (evolução sutil da sonda, sem gasto nem loja)
- **Economia (fontes e destinos):**
  - **Fontes:** exclusivamente coleta de relíquias (`comum = 8 ✦`, `raro = 22 ✦`, `épica = 60 ✦`). Valor médio no Véu I: `~16,7 ✦/relíquia`; no Véu V: `~24,5 ✦/relíquia`. Relíquias já coletadas permanecem coletadas ao revisitar um chunk na mesma sessão (chave determinística `chunkKey:relicIndex`, conforme P-010 / 2A).
  - **Destinos:** **não há gasto/subtração** (zero loja, zero perda). A luz acumulada na viagem aciona **estágios cumulativos de ressonância** da sonda de forma automática; conforme P-003, cada nova visita recomeça no Estágio 0 (preservando o arco de 5–10 min), enquanto coleção, véus já alcançados e descobertas persistem no diário local (`localStorage`).
- **Saídas ao atingir um estágio de Luz:**
  1. **Percepção:** aumento gradual e contido do alcance do radar, do alcance/duração de `E` (escutar), do raio de atração magnética das relíquias e do alcance da Carta Estelar (`Tab`).
  2. **Presença visual da sonda:** crescimento sutil do halo, da luz local (`probeLight`), do brilho dos anéis giroscópicos e da cauda (`PlayerTrail`), respeitando `Q` (silêncio) e funcionando tanto no modelo procedural quanto em `probe.glb` externo.
  3. **Retorno emocional:** apenas presença audiovisual na sonda (pulso luminoso suave + acorde harmônico delicado) e frase poética curta dedicada ao despertar do estágio — sem modal, sem pausa e sem texto/indicador novo fixo no HUD (conforme P-010 / 3A).

#### Estágios de Ressonância da Sonda (calibrados para 5–10 min)

| Estágio | Limiar (`✦`) | Tempo típico (calmo) | Radar base | Comungar (`E`) alcance / duração | Carta Estelar (`Tab`) | Atração magnética | Presença da sonda |
|---|---|---|---|---|---|---|---|
| **0** *(base v0.1.0)* | `0` | `0 min` | `260` | `700` / `6,0 s` | `1800` | `30` | Halo/trilha/luz padrão |
| **1** | `60` | `~1,5–2 min` | `280` | `800` / `6,5 s` | `1950` | `32` | Halo +12%, `probeLight` +10% |
| **2** | `160` | `~3,5–5 min` | `300` | `920` / `7,0 s` | `2150` | `34` | Trilha mais longa/nítida, anéis +brilho |
| **3** | `320` | `~6–8 min` | `320` | `1050` / `7,5 s` | `2400` | `36` | Carta destaca épicas/anomalias com halo sutil |
| **4** *(teto funcional)* | `550` | `~9–12 min` | `340` | `1200` / `8,0 s` | `2600` | `38` | Aura harmônica completa + marco poético final |

> **Regra de teto:** acima de `550 ✦`, a luz segue acumulando no contador, mas todos os multiplicadores visuais e de alcance param no Estágio 4 para preservar legibilidade e desempenho.

---

## 3. Números iniciais (dado externo)

Todos os números abaixo devem morar em dado externo (ex.: `src/data/veilsAndLight.js` ou blocos `VEILS` e `LIGHT_STAGES` em `src/constants.js`), nunca espalhados na lógica.

| Parâmetro | Valor inicial | Faixa sugerida | Onde atua |
|---|---:|---|---|
| `VEILS.baseDistance` | `2200` u | `1600 – 2800` | Distância do Véu I → II |
| `VEILS.stepIncrease` | `400` u | `0 – 600` | Incremento por véu subsequente |
| `VEILS.maxStepDistance` | `4200` u | `3000 – 5000` | Teto de distância entre véus altos |
| `VEILS.transitionDurationSec` | `10.0` s | `6.0 – 15.0` | Interpolação visual/sonora entre véus |
| `VEILS.maxShockwaveChance` | `0.65` | `0.50 – 0.75` | Teto de chance de shockwave/chunk |
| `VEILS.maxBlackHoleChance` | `0.12` | `0.06 – 0.18` | Teto de chance de buraco negro/chunk |
| `VEILS.maxMagnetarChance` | `0.15` | `0.08 – 0.22` | Teto de chance de magnetar/chunk |
| `VEILS.maxEpicWeight` | `0.22` | `0.15 – 0.30` | Teto do peso de relíquia épica |
| `LIGHT_STAGES[].threshold` | `[0, 60, 160, 320, 550]` | `±25%` cada | Limiares dos estágios 0–4 |
| `LIGHT_STAGES[].radarRange` | `[260, 280, 300, 320, 340]` | `240 – 400` | Alcance normal do radar |
| `LIGHT_STAGES[].communeRange` | `[700, 800, 920, 1050, 1200]` | `650 – 1400` | Alcance do radar em `E` |
| `LIGHT_STAGES[].communeDurationMs` | `[6000, 6500, 7000, 7500, 8000]` | `5000 – 10000` | Duração de `E` (escutar) |
| `LIGHT_STAGES[].starChartRange` | `[1800, 1950, 2150, 2400, 2600]` | `1600 – 3000` | Alcance da Carta Estelar (`Tab`) |
| `LIGHT_STAGES[].magnetRadius` | `[30, 32, 34, 36, 38]` | `28 – 45` | Raio de atração magnética das relíquias |
| `LIGHT_STAGES[].haloScaleMult` | `[1.0, 1.12, 1.24, 1.36, 1.48]` | `1.0 – 1.65` | Escala do halo da sonda |
| `LIGHT_STAGES[].probeLightMult` | `[1.0, 1.10, 1.22, 1.35, 1.50]` | `1.0 – 1.70` | Intensidade da luz local da sonda |

---

## 4. Estratégia dominante, exploração e casos extremos

### Estratégia dominante e prevenção
- **Correr em linha reta com `Shift` sem coletar nada:** leva ao Véu V em ~3,5–4 min, mas o jogador perde a evolução de luz/percepção (continua com radar curto no meio de mais anomalias). Não punimos, apenas deixamos a coleta atraente por curiosidade e conforto sensorial.
- **Ficar no Véu I coletando só relíquias próximas:** permite acumular luz, porém mais devagar (menor chance de raras/épicas) e sem descobrir novas paletas/harmonias. O ganho natural de novidade convida a seguir adiante.

### Explorações (exploits) conhecidas
1. **Girar em círculos no mesmo lugar para subir de Véu:** mantemos `driftDistance` acumulada (P-010 / 1A) para preservar liberdade total no 3D sem regressão. Como não há competição nem portão — e relíquias do mesmo chunk não renascem na sessão (P-010 / 2A) — a própria curiosidade por novos chunks e relíquias desestimula girar parado.
2. **Sair e voltar de um chunk para re-coletar a mesma relíquia:** **mitigado (P-010 / 2A)** — `ChunkManager` registra em memória na sessão as relíquias já coletadas por chave determinística (`chunkKey:relicIndex`) e omite essas entradas caso o chunk seja recarregado.
3. **Spam de `E` (escutar):** não gera luz nem véu, apenas mantém o alcance ampliado indefinidamente; será tratado junto da revisão de `Tab`/`E` (fora deste doc).

### Casos extremos
- **Zero (`0` distância, `0 ✦`):** Véu I, Estágio 0 — comportamento idêntico ao início limpo da `v0.1.0`; nenhum cálculo divide por zero ou lê índice negativo.
- **Máximo / Infinito (Véu XX+, `10.000+ ✦`):**
  - Índice de arquétipo visual/musical usa módulo sobre os perfis II–V (nunca `undefined`).
  - Chances de anomalias e peso épico ficam clampados no teto do Véu V (evita tela poluída ou queda de FPS).
  - Estágio de luz trava no índice máximo (`4`); `haloScaleMult` e `probeLightMult` nunca estouram bloom nem cegam a câmera.
  - Exibição do Véu no HUD: manter conversão romana estendida ou número legível acima de X sem quebrar layout.
- **Jogador parado:** `moved = 0` → distância não cresce, Véu não avança, qualquer interpolação de Véu já iniciada termina suavemente até `t = 1`.
- **Retorno para trás (voar de volta à origem):** o Véu não regride (progressão monotônica por distância percorrida acumulada, conforme P-010 / 1A). Relíquias já recolhidas nos chunks revisitados não reaparecem durante a mesma sessão (P-010 / 2A).
- **Desconectado / recarregar aba / perder Pointer Lock:**
  - Perder Pointer Lock limpa teclas (`pressed.clear()`), a sonda desacelera até parar e as interpolações visuais/sonoras em curso concluem sem erro.
  - Recarregar ou fechar a aba encerra a deriva atual: a próxima visita inicia fresca no Véu I e Estágio 0 de Luz (preservando o arco de 5–10 min, conforme P-003), enquanto coleção (`C`), véus já alcançados e descobertas permanecem salvos em `localStorage` (com opção discreta para limpar memória e fallback silencioso em memória caso `localStorage` esteja indisponível).
- **Conflito com `Q` (silêncio) e `M` (mudo):**
  - Se o jogador trocar de Véu ou subir estágio de Luz com `Q` ativo, o bloom alvo deve multiplicar/respeitar o modo `hushed` (nunca "acordar" o brilho de surpresa).
  - Se `M` (mudo) estiver ativo, a mudança harmônica atualiza os parâmetros silenciosamente, sem emitir som.
- **Asset externo `probe.glb` ativo:**
  - `PlayerController` zera `coreMat`/`innerRing`/`outerRing` quando carrega `probe.glb`. A evolução visual da Luz deve atuar prioritariamente em elementos sempre presentes (`halo`, `probeLight`, `PlayerTrail`) e só modular `coreMat`/anéis quando existirem.

---

## 5. Como testar

### Critérios observáveis em playtest humano (sessão de 5 a 10 min)
1. **Minuto 1–2:** em deriva calma (sem abusar de `Shift`), o jogador atinge o **Véu II** e o **Estágio 1 de Luz (`60 ✦`)** e consegue notar, sem explicação externa, que a cor/som do espaço mudou e que a sonda respondeu à luz.
2. **Minuto 5–8:** o jogador atravessa pelo menos **3 transições de Véu (até Véu IV/V)** e atinge **Estágio 2–3 de Luz**, descrevendo diferença de clima entre o começo e o momento atual (não parece "tudo igual").
3. **Sem atrito/punição:** em nenhum momento o jogador relata se sentir bloqueado, obrigado a farmar ou "punido" por excesso de anomalias, mesmo no Véu V.
4. **Conforto sensorial:** ativar `Q` (silêncio) durante uma transição de Véu mantém brilho e volume contidos; nenhuma transição causa salto brusco de cor, corte de áudio ou queda perceptível de FPS.

### Verificações automatizadas sugeridas (para `programador`)
- Testes unitários puros das funções de cálculo:
  - `getVeilForDistance(d)` para `d = 0`, limiares exatos, valores negativos (clamp a Véu I) e valores enormes (`1e7`).
  - `getVeilProfile(veil)` garantindo retorno válido para `veil = 1..100` e respeito aos tetos de anomalias/raridade.
  - `getLightStage(light)` para `0`, limiares exatos, valores intermediários e `light = 1e6` (clamp no Estágio 4).
  - Persistência em sessão de relíquias coletadas (`chunkKey:relicIndex`): sair do `loadRadius` e retornar ao chunk não recria relíquias já recolhidas (P-010 / 2A).
  - Respeito a `hushed`/`muted` durante `veil-changed` e `light-stage-changed`, e ausência de novo texto/indicador no HUD ao subir estágio de Luz (P-010 / 3A).
- Teste de fumaça em navegador (`npm run dev` + console limpo via `analista-de-log`) forçando transições de Véu I → VI e Estágios 0 → 4 (inclusive com e sem `Q` ativo).

---

## 6. Decisões fechadas pelo Diretor (P-010 — 2026-12-07)

Todas as perguntas de design deste sistema foram fechadas em **2026-12-07** (`Opção 1: 1A + 2A + 3A`):

1. **Cálculo do Véu (`1A` — Aprovado):** **Distância percorrida acumulada** (`state.driftDistance`). Progressão monotônica que não regride no voo 3D livre.
2. **Revisita de chunks na mesma sessão (`2A` — Aprovado):** **Relíquias já coletadas permanecem coletadas** na sessão atual (registro em memória por chave determinística `chunkKey:relicIndex`).
3. **Sinalização de Estágio de Luz (`3A` — Aprovado):** **Apenas presença audiovisual na sonda + frase poética curta**, sem adicionar texto ou indicador fixo novo no HUD.

*Perguntas abertas de design: nenhuma — pronto para handoff para `diretor-de-arte` (paletas/luz dos Véus e aura dos Estágios), `ui-designer` (validação de silêncio no HUD e destaque sutil da Carta no Estágio 3) e `programador` (dados externos + implementação).*
