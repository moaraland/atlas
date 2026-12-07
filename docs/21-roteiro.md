# Roteiro e Voz Poética — Milestone M1 (Véus, Luz e Memória)

> **Status:** **Aprovado pelo Diretor em 2026-12-07** (Etapa 1 do M1 — Opção A: tom intimista-cósmico, frases antigas de `milestone` incorporadas ao ciclo Véus VI+, subtítulo do painel `C`: `'o que ficou guardado de outras derivas.'`; pronto para implementação).
>
> **Nota de fronteira com `worldbuilder`:** `docs/20-mundo-e-lore.md` ainda não existe. Por isso, este roteiro **não inventa nomes próprios, mitologia, facções nem história fechada**. Todos os termos partem estritamente do vocabulário já vivo na `v0.1.0` (`src/ui/PoeticText.js`, `src/world/ZoneNaming.js`, `src/ui/StartScreen.js`, `src/ui/CollectionPanel.js`) e em `docs/sistemas/veus-e-luz.md`. Os nomes provisórios dos arquétipos de Véu servem aqui apenas como referência interna de clima, nunca aparecem no texto em tela.

---

## 1. Voz e regras de escrita

Baseado no **Pilar 2 (Silêncio que fala)** e na voz já estabelecida na `v0.1.0`:

- **Tom:** melancólico-contemplativo, gentil e espaçoso. Soa como uma observação quieta nascida do próprio espaço ou da memória da sonda — nunca um narrador que explica, apressa ou julga.
- **Caixa e pontuação:** sempre **tudo em minúsculas**, incluindo início de frase, encerrado por ponto final calmo. Sem pontos de exclamação, sem reticências melodramáticas e sem aspas. *(Exceção exclusiva para títulos estruturais já existentes na UI, como `ATLAS DRIFT` e `COLEÇÃO`, e algarismos romanos dos véus no HUD.)*
- **Extensão máxima:** **1 frase curta (ou 2 micro-orações)**, entre **6 e 12 palavras** (máx. ~60 caracteres). Precisa ser lida em 2 segundos e sobrar silêncio durante os `7 s` de permanência em tela (`VISIBLE_MS`).
- **Cadência e peso:** o silêncio é a regra; o texto é exceção. Frases de evento nunca se atropelam nem disputam atenção com a cena 3D.
- **O que evitar (proibições):**
  - **Explicar mecânicas ou citar números:** nunca dizer "alcance do radar aumentou", "estágio 2 atingido", "véu IV alcançado", "+60 luz" ou "carta estelar ampliada" (P-010 / 3A).
  - **Repetir o que a imagem já mostra:** nunca descrever "o espaço ficou violeta", "sua aura brilha mais forte" ou "há mais anomalias aqui". A frase entra na *sensação* que a imagem sugere.
  - **Tom de tutorial ou UI utilitária seca:** evitar imperativos de instrução dentro das frases poéticas ("use Tab para ver mais longe").
  - **Jargão técnico/sci-fi frio:** evitar "sensores calibrados", "setor desbloqueado", "assinatura energética".
  - **Épico barulhento ou autoajuda:** evitar grandiloquência ("o destino do cosmos chama") ou lições de moral.

---

## 2. Escolha de tom (decisão para o Diretor)

Na `v0.1.0`, `src/ui/PoeticText.js` já mistura uma **2ª pessoa íntima e serena (`você`)** com **observações impessoais do vazio** (ex.: `'você guardou o que o vazio esqueceu.'` e `'a distância não pergunta por que você continua.'`). Para o M1, há duas direções possíveis:

- **Opção A *(Recomendada)* — Intimista-cósmico (2ª pessoa serena + observação do vazio):**
  Mantém exatamente a voz da `v0.1.0`, alternando o espaço observado e um `"você"` calmo que une jogador e sonda. Sustenta o vínculo afetivo com a sonda nos Estágios de Luz sem criar um narrador tagarela.
  - *Exemplos:* `'você passou da borda onde o escuro ainda era manso.'` · `'você já não procura a luz. você a leva consigo.'`
- **Opção B — Impessoal-cósmico puro (3ª pessoa / aforismos sem `"você"`):**
  Remove completamente o `"você"`, transformando todas as novas frases em observações distantes sobre o espaço e a luz. Fica mais austero e etéreo, mas esfria o arco dos Estágios de Luz e pediria revisão futura das frases existentes em `PoeticText.js` para manter unidade.
  - *Exemplos:* `'para além da borda, o escuro deixa de ser manso.'` · `'uma luz pequena, quando dura, deixa de procurar.'`

> O banco de frases na Seção 4 está redigido na **Opção A (recomendada)** para revisão direta. Caso prefira a **Opção B**, converto o banco antes da entrada do `programador`.

---

## 3. Arco emocional de 5 a 10 minutos

Atlas Drift não tem trama linear nem diálogos: o arco é uma **curva de sensação** vivida em dois fios paralelos — o **cosmos mudando lá fora (Véus)** e a **sonda ganhando lucidez aqui dentro (Luz)**.

### Eixo A — Travessia dos Véus (o mundo lá fora)

| Momento | Tempo típico | Sensação-alvo | O que o jogador sente / faz | Papel do texto |
|---|---:|---|---|---|
| **Véu I** *(abertura silenciosa)* | `0 – 1,5 min` | Calma, curiosidade leve, prazer de deslizar | Solta-se no azul-noite, testa a deriva e encontra as primeiras relíquias. | **Nenhuma frase de véu.** A tela inicial e o silêncio apresentam o mundo; só frases esparsas de coleta/idle atuam. |
| **Véu II** *(primeiro estranhamento)* | `~1,5 min` | Surpresa sutil, ar novo | Nota a mudança de temperatura na cor e no som; entende sem explicação que ir adiante transforma o espaço. | 1 frase curta confirmando a mudança de clima sem nomeá-la. |
| **Véu III** *(mistério mais denso)* | `~3 – 4 min` | Beleza com leve vertigem | Cruza regiões mais profundas e encontros mais vivos com anomalias; escolhe contornar ou investigar. | 1 frase que evoca profundidade e segredo sem soar ameaçadora. |
| **Véu IV** *(imensidão / suspensão)* | `~5 – 7 min` | Amplitude, deslumbramento quieto | Flutua em escala vasta, alternando olhar amplo (`Tab`) e desvio por relíquias raras. | 1 frase sobre vastidão e perda de pressa. |
| **Véu V** *(abismo sereno)* | `~7 – 9 min` | Clareza solene, paz na distância | Atinge o ápice atmosférico da sessão; sente que fez uma viagem completa sem jamais ter sido apressado. | 1 frase solene e leve — o escuro já não pesa. |
| **Véus VI+** *(retorno cíclico)* | `10+ min` | Ecos familiares, liberdade para ficar ou parar | O cosmos cicla em novas nuances sem punição nem parede final; ponto natural de encerramento ou deriva infinita. | 1 frase sobre retorno sem repetição exata. |

### Eixo B — Despertar da Luz (a presença aqui dentro)

| Estágio | Limiar (`✦`) | Curva íntima da sonda | Relação com a tela (P-010 / 3A) |
|---|---:|---|---|
| **0** | `0` | Pequena e anônima no vazio | Sem frase (estado inicial). |
| **1** | `60` | **Primeiro reconhecimento** — algo recolhido acorda baixinho | Acompanha o primeiro ganho sutil de halo/luz; reforça que a luz *ficou* com a sonda. |
| **2** | `160` | **Presença e rastro** — a passagem deixa calma no escuro | Acompanha a trilha mais nítida e os anéis; sugere sintonia sem falar de visual. |
| **3** | `320` | **Escuta ampla / lucidez** — o longe fica mais próximo | Acompanha a ampliação da percepção e da Carta (`Tab`), evocando clareza sem citar mapa ou radar. |
| **4** | `550` | **Plenitude serena** — marco poético final da sessão | Acompanha a aura completa; encerra a busca com paz, sem exigir mais nada. |

---

## 4. Banco de frases do M1 (pronto para dado externo)

Pensado para morar em dado externo junto aos parâmetros de `veus-e-luz.md` (ex.: `src/data/poeticPhrases.js` ou bloco dedicado em `src/data/veilsAndLight.js`), lido por `PoeticText.js`.

### 4.1 Transições de Véu (`veilTransitions`)

> **Integração com a `v0.1.0`:** as 4 frases já existentes em `PHRASES.milestone` de `src/ui/PoeticText.js` continuam excelentes e podem ser preservadas como reserva/complemento do ciclo `VI+` (em especial `'aqui o escuro é antigo, e mesmo assim abre passagem.'` e `'você já veio mais longe do que a luz esperava.'`), sem desperdício.

| Véu | Chave sugerida | Variações curtas (sorteio sem repetição imediata) |
|---|---|---|
| **II** | `veil2` | 1. `'o silêncio daqui tem outra temperatura.'`<br>2. `'o vazio começou a responder mais de longe.'`<br>3. `'algo mudou no escuro, mas sem fazer ruído.'` |
| **III** | `veil3` | 1. `'aqui o espaço parece guardar segredos mais fundos.'`<br>2. `'nem toda sombra nesta direção quer ser entendida.'`<br>3. `'você passou da borda onde o escuro ainda era manso.'` |
| **IV** | `veil4` | 1. `'o céu abriu um espaço que não cabe no olhar.'`<br>2. `'há lugares tão vastos que até a pressa esquece seu nome.'`<br>3. `'você flutua agora onde o tempo prefere não contar.'` |
| **V** | `veil5` | 1. `'tão longe assim, o escuro já não pesa.'`<br>2. `'pouca coisa chegou até aqui, e nada ficou com pressa.'`<br>3. `'aqui o silêncio é inteiro, como antes do primeiro nome.'` |
| **VI+** *(cíclico)* | `veilCycle` | 1. `'o infinito dobra devagar e volta a parecer familiar.'`<br>2. `'mesmo o que retorna nunca passa pelo mesmo lugar.'`<br>3. `'você segue além do fim, e o espaço segue com você.'` |

### 4.2 Despertar dos Estágios de Luz (`lightStages`)

> Disparam **uma única vez por visita** quando a sonda cruza cada estágio (`1` → `4`). Sem números, sem menção a mecânicas e sem nenhum elemento novo fixo no HUD (`P-010 / 3A`).

| Estágio | Chave sugerida | Variações curtas |
|---|---|---|
| **1** *(60 ✦)* | `stage1` | 1. `'o que você recolheu começou a respirar junto.'`<br>2. `'há um brilho pequeno acordando ao seu redor.'` |
| **2** *(160 ✦)* | `stage2` | 1. `'sua passagem agora deixa uma calma atrás de si.'`<br>2. `'a luz que você carrega aprendeu o seu ritmo.'` |
| **3** *(320 ✦)* | `stage3` | 1. `'o que estava longe ficou mais fácil de ouvir.'`<br>2. `'até o fundo do vazio parece mais claro daqui.'` |
| **4** *(550 ✦)* | `stage4` | 1. `'você já não procura a luz. você a leva consigo.'`<br>2. `'agora o escuro reconhece você de longe.'` |

### 4.3 Textos breves de memória / diário (`journalUi` — alinhamento com `ui-designer`)

Sugestões curtas em minúsculas para o painel `C` (coleção + diário local em `localStorage`) e legendas do M1, preservando o tom de `src/ui/CollectionPanel.js` e `src/ui/StartScreen.js`:

| Elemento | Texto sugerido | Alternativa / nota para `ui-designer` |
|---|---|---|
| **Título do painel (`C`)** | `COLEÇÃO` *(manter da v0.1.0)* | Mantém correspondência direta com `C — coleção` na legenda. |
| **Subtítulo calmo do diário** | `'o que ficou guardado de outras derivas.'` | Alternativa: `'memória do que você já atravessou.'` |
| **Estado vazio** | `'nada foi recolhido ainda. o vazio segue inteiro.'` | Já existe em `CollectionPanel.js` — preservar intacto. |
| **Resumo discreto de véus** | `'véu mais distante · {roman}'` | Quando ainda no início sem histórico além do I: `'véu mais distante · I'`. |
| **Aviso de fallback** *(só se `localStorage` indisponível)* | `'memória apenas desta deriva.'` | Exibição sutil no rodapé do painel, sem alerta nem erro visual. |
| **Botão de limpar memória** | `'limpar memória'` | Discreto no rodapé do painel; sem ícone chamativo nem vermelho agressivo. |
| **Confirmação silenciosa** *(inline, sem modal)* | `'apagar o que foi guardado?'` · `'sim, limpar'` / `'deixar'` | Troca o botão no próprio lugar (dois cliques calmos). |
| **Retorno após limpar** | `'a memória voltou ao silêncio.'` | Frase breve no rodapé por ~3 s (ou retorna direto ao estado vazio). |
| **Legenda `Tab` (`P-009 / 1A`)** | `StartScreen`: `tab — carta` · `Hud`: `tab carta` | Segue exatamente a formatação das demais teclas (`E — comungar`, `C — coleção`). |

---

## 5. Direção de tela (como as frases aparecem)

Regras simples de encenação para `ui-designer` e `programador` preservarem o ritmo do Pilar 2:

1. **Prioridade de marcos sobre ruído:** se uma frase de `collect` ou `idle` estiver na tela quando ocorrer uma transição de **Véu** ou **Estágio de Luz**, o marco tem prioridade (pode aguardar um respiro curto ou substituir suavemente); o inverso nunca acontece (`collect` e `idle` nunca interrompem um marco).
2. **Colisão entre Véu e Estágio de Luz:** se o jogador cruzar um Véu e um Estágio de Luz quase no mesmo segundo, **não descartar nenhum dos dois** nem sobrepor — segurar o segundo em fila curta e exibi-lo após um breve intervalo de silêncio (~2–3 s depois do fade do primeiro).
3. **Respeito à desorientação:** se o jogador estiver `disoriented`, esperar o estado terminar antes de mostrar um marco pendente, para que a frase chegue quando a leitura estiver calma.
4. **Silêncio visual (`Q`):** com `Q` ativo, o texto mantém opacidade suave e estática — sem brilhos extras nem animações bruscas.
5. **Uma linha de ar:** manter o posicionamento atual de `.poetic-text` (discreto, centrado na parte inferior, sem caixa pesada atrás), deixando o espaço 3D sempre protagonista.

---

## 6. Decisões abertas para o Diretor

1. **Tom das novas frases (Seção 2):** seguir com a **Opção A — Intimista-cósmico** *(recomendada, idêntica à `v0.1.0`)* ou migrar para a **Opção B — Impessoal-cósmico puro**?
2. **Frases antigas de `milestone` em `PoeticText.js`:** manter as 4 frases originais incorporadas ao ciclo **Véus VI+** *(recomendado)* ou substituí-las inteiramente pelas novas?
3. **Subtítulo do painel `C`:** prefere `'o que ficou guardado de outras derivas.'` *(recomendado)* ou `'memória do que você já atravessou.'`?
