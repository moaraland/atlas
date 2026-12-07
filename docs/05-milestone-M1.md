# Milestone M1: Arco Contemplativo (Véus, Luz e Memória)

> **Status:** Aprovado pelo Diretor em 2026-12-07 (`P-009`: `1A + 2A`) — **pronto para iniciar o fluxo da equipe**.

- **Objetivo:** Transformar o protótipo `v0.1.0` em uma experiência completa de **5 a 10 minutos** que sustenta o encanto além dos primeiros 2 minutos — entregando o sistema [Véus e Luz](sistemas/veus-e-luz.md), o **diário local da sessão** em `localStorage` (com início fresco a cada visita) e a **base técnica mínima** de verificação (`build`, `test`, `lint`/formatação e auditoria de console) sem inflar o escopo.

- **Hipótese testada** *(o que queremos descobrir)*:
  Em uma sessão livre de **5 a 10 minutos** sem portões, metas obrigatórias ou punição, transições lentas de atmosfera/harmonia entre **Véus (I → V)** combinadas com a evolução sutil da sonda por **Luz (`✦`, Estágios 0 → 4)** e um **diário persistente (`localStorage`)** são suficientes para manter curiosidade, dar senso de viagem completa e criar motivo calmo para voltar em uma segunda visita?

- **Entra:** *(ordenado pelo fluxo da equipe em `docs/00-equipe-de-agentes.md`)*
  1. **Direção visual, texto curto e UI (`diretor-de-arte` + `ui-designer`, com apoio pontual de `roteirista` se necessário para frases):**
     - Definir paletas de cor/névoa/luz e humor sonoro-visual dos **Véus I → V** (e variação de ciclo **VI+**) + evolução visual da sonda (halo, `probeLight`, trilha e anéis nos **Estágios 0 → 4**, respeitando `Q` silêncio e fallback com `probe.glb`).
     - Definir layout silencioso do **diário local** dentro do painel `C` (coleção persistida, véus já alcançados, descobertas e ação discreta para limpar memória), inclusão de `Tab — carta` nas legendas da `StartScreen` e do `Hud` (decisão `P-009 / 1A`), destaque sutil na **Carta Estelar (`Tab`)** no Estágio 3 e validação de que nenhum indicador novo de estágio polui o HUD (decisão `P-010 / 3A`).
     - Revisar/completar frases poéticas curtas e em minúsculas para transições de Véus e despertar dos Estágios de Luz (Pilar 2).
  2. **Implementação e base de qualidade (`programador`):**
     - **Base técnica mínima (`P-006`, `P-007`, `P-008`, `P-005`):** instalar/validar build (`npm run build`), corrigir ou racionalizar scripts `lint`/`format`, criar `npm test` com suíte mínima de lógica pura (`src/core/`, `Rng`, `ZoneNaming` + funções puras de Véus/Luz e persistência) e alinhar `README.md` com o estado real do projeto.
     - **Dados externos:** centralizar todos os parâmetros ajustáveis de `veus-e-luz.md` (`VEILS`, `LIGHT_STAGES` e perfis dos arquétipos) fora da lógica.
     - **Eixo A — Véus:** progressão monotônica por `state.driftDistance`, interpolação suave (`~10s`) de cor/névoa/iluminação/bloom e harmonia em `AmbientPad` (sempre respeitando `Q` e `M`), geração de novos chunks com pesos de raridade/anomalias do véu atual (tetos no Véu V e ciclo harmônico em VI+).
     - **Eixo B — Luz (`✦`):** estágios 0 → 4 ampliando alcance do radar, `E` comungar, `Tab` Carta Estelar, atração magnética e presença visual da sonda; registro em memória na sessão de relíquias coletadas (`chunkKey:relicIndex`) para evitar re-coleta ao revisitar chunks.
     - **Diário local (`localStorage`):** persistir coleção (`C`), véus já alcançados e descobertas entre visitas; cada nova visita começa fresca no **Véu I / Estágio 0**; incluir botão discreto de limpar memória e fallback silencioso em memória caso `localStorage` falhe ou esteja bloqueado.
     - **Legendas de controles (`StartScreen` / `Hud`):** incluir `Tab — carta` nas legendas da `StartScreen` e do `Hud` (decisão `P-009 / 1A`).
  3. **Auditoria de console e runtime (`analista-de-log`):**
     - Auditar sessão real no navegador desktop (baseline + pós-M1), incluindo transições Véu I → VI, Estágios 0 → 4, `Q`/`M` ativos durante transições, recarregamento de aba com `localStorage` ativo/bloqueado e fallback sem assets em `public/`.
  4. **Revisão visual final (`diretor-de-arte`):**
     - Aprovar leitura atmosférica dos Véus I → V, presença da sonda nos Estágios 0 → 4, ausência de estouro de bloom e coerência silenciosa da UI (`C`, `Tab`, HUD).

- **Fica de fora:**
  - Combate, vida, morte/game over, cronômetros, loja, gasto de luz, crafting ou inventário (fora do escopo do projeto).
  - Novos tipos de anomalias ou fenômenos além dos já existentes (`shockwave`, `blackHole`, `magnetar`).
  - Assets externos pagos ou pacote obrigatório em `public/` (o M1 deve fechar 100% no núcleo procedural, apenas preservando compatibilidade com `probe.glb` opcional).
  - Suporte mobile, gamepad, VR, multiplayer ou backend/nuvem.
  - Cooldown/rework profundo de `E` (comungar) e rework amplo da Carta Estelar (`Tab`) além do alcance/destaque sutil do Estágio 3.
  - Refatoração arquitetural fora do necessário para extrair dados externos e testar lógica pura.
  - Comportamento específico no centro do Buraco Negro (`BlackHole.isInDangerZone`) — movido para M2 / backlog (decisão `P-009 / 2A`).

- **Critério de saída em playtest** *(observável, com número ou comportamento)*:
  - **Playtest humano real (sessão desktop de 5 a 10 minutos + reabertura da aba):**
    1. **Ritmo inicial (1–2 min):** em deriva calma, o jogador alcança o **Véu II** e o **Estágio 1 de Luz (`60 ✦`)** e relata perceber mudança de clima/som e resposta da sonda **sem explicação externa**.
    2. **Arco completo (5–10 min):** o jogador atravessa ao menos **3 transições de Véu (chegando ao Véu IV ou V)** e atinge **Estágio 2 ou 3 de Luz**, descrevendo diferença clara de atmosfera entre o começo e o trecho final (sem sensação de "tudo igual").
    3. **Sem atrito nem punição:** zero relatos de bloqueio, sensação de grind obrigatório ou excesso punitivo de anomalias mesmo no Véu V; nenhum elemento novo quebra o silêncio do HUD.
    4. **Conforto sensorial:** alternar `Q` (silêncio) e `M` (mudo) durante transições de Véu ou Estágio mantém brilho e áudio contidos, sem saltos bruscos de cor, cortes secos de som ou quedas perceptíveis de fluidez.
    5. **Memória entre sessões:** ao fechar/recarregar a aba, a nova visita inicia limpa no **Véu I / Estágio 0**, mas abrir `C` exibe a coleção e os véus já alcançados; acionar "limpar memória" zera o diário sem erro.
  - **Evidências técnicas obrigatórias para fechar o M1:**
    - `npm run build` verde sem erros.
    - `npm test` verde cobrindo lógica pura (`src/core/`, `Rng`, `ZoneNaming`, `getVeilForDistance`, `getVeilProfile`, `getLightStage`, deduplicação `chunkKey:relicIndex` e persistência/fallback de `localStorage`).
    - `npm run lint` verde (ou decisão documentada sobre os scripts de `P-006`).
    - Relatório do `analista-de-log` confirmando **zero erros não tratados no console** em sessão real (incluindo fallback sem `localStorage` e sem assets em `public/`).
    - Aprovação visual registrada pelo `diretor-de-arte` após teste no navegador.

- **Riscos:**
  - **Transições sutis demais:** se a mudança entre Véus I → V for tímida em cor ou harmonia, o jogador pode não sentir o arco de 5–10 min (maior risco do brief). *Mitigação:* validar paletas/áudio cedo com `diretor-de-arte` e manter números em dado externo para ajuste fino pós-playtest.
  - **Estouro de bloom ou queda de FPS em Véus altos:** maior densidade de anomalias + aumento do halo/luz da sonda pode saturar brilho ou pesar em GPUs modestas. *Mitigação:* respeitar estritamente os tetos do Véu V e Estágio 4 e validar com `Q` ativo e inativo.
  - **Inflação de escopo técnico:** tentar polir lint/arquitetura de todos os 39 arquivos além do mínimo trava a entrega do gameplay. *Mitigação:* limitar `P-006`/`P-007` ao mínimo necessário para manter o projeto saudável e testável.
  - **Conflito de estado entre sessão atual e diário salvo:** misturar contadores da visita atual com o histórico persistido em `localStorage` pode quebrar o início fresco no Véu I / Estágio 0. *Mitigação:* separar explicitamente `sessionState` (resetado a cada visita) de `journalStorage` (acumulado e limpável).

- **Data-alvo:** A definir pelo Diretor (sugestão: fechar em **1 ciclo focado** após concluir `P-008` baseline).

---

## Decisões de escopo fechadas pelo Diretor (P-009 — 2026-12-07)

O escopo do M1 foi oficializado e aprovado em **2026-12-07** (`Opção 1: 1A + 2A`):

1. **Legenda de `Tab` (Carta Estelar) na `StartScreen` e no `Hud` (`1A` — Aprovado):** **Incluir `Tab — carta` nas legendas já no M1**, garantindo descoberta da Carta Estelar em playtest cego de 5–10 min e validando a evolução do Estágio 3 de Luz (Pilar 3).
2. **Comportamento no centro do Buraco Negro (`BlackHole.isInDangerZone`) (`2A` — Aprovado):** **Deixar fora do M1 (movido para M2 / backlog)**, mantendo o M1 focado exclusivamente em Véus, Luz e Diário local; o puxão gravitacional já cumpre o Pilar 1.

*Perguntas abertas de escopo: nenhuma — pronto para iniciar o fluxo da equipe (`diretor-de-arte`, `ui-designer`, `programador` e `analista-de-log`).*
