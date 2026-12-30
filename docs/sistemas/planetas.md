# Sistema: planetas, Júpiter e luas

> Status: implementado nesta entrega. Qualidade visual é o critério principal.

## Experiência

O céu continua quase vazio. No arco frontal iluminado, distribuem-se três sistemas gigantes navegáveis — um gigante ocre com duas luas, um gigante pálido-dourado com anéis translúcidos inclinados (divisão de Cassini e sombra esférica projetada nos anéis) e duas luas externas, e um gigante azul-gelo com três luas em planos distintos — além de planetas rochosos e oceânicos errantes longe do berço. Nada disso compete com relíquia e não usa linha de órbita.

- **Júpiter (gigante ocre):** `(-440, -42, -620)` (`radius: 25`, ~761 u do início, ~35° à esquerda).
- **Saturno (gigante pálido-dourado com anéis):** `(560, -32, -510)` (`radius: 22`, ~758 u do início, ~48° à direita), com anéis C/B/A translúcidos inclinados, Divisão de Cassini aberta, sombra 3D do planeta projetada nos anéis e duas luas orbitando fora do disco.
- **Gigante azul-gelo (Netuno):** `(-690, 72, -190)` (`radius: 21`, ~719 u do início, ~74° à esquerda e levemente acima), bem iluminado pelo Sol e acompanhado por três luas orbitando em inclinações e ritmos diferentes.

Dá para avistar todos girando suavemente a câmera a partir da origem e voar até perto (inclusive atravessando o plano inclinado dos anéis). A sonda é empurrada para fora do globo e perde a velocidade de entrada; não há teleporte nem prisão.

## O que a versão antiga tinha de ruim

A versão revertida (`PlanetarySystem.js` / `CosmicMonuments.js`) foi renderizada de novo antes deste visual. O que falhava:

- Bola plástica, laranja saturado, sem o creme / ocre / ferrugem de Júpiter.
- Faixas borradas, de baixa frequência, com costura vertical visível de perto.
- Mancha oval como borrão bege, sem a Grande Mancha Vermelha.
- Luz chapada, lado noturno ainda legível demais, aro amarelo duro.
- Anéis como sulcos de vinil na maioria dos gigantes.
- Linhas de órbita parecidas com HUD ou halo de relíquia.
- Luas como bolas lisas cinza / bege.
- Planeta rochoso marrom manchado, também plástico.
- Polos esfregados e pouca informação de perto.

O visual novo não reaproveita esse shader. Órbita, espaçamento e aproximação são lógica à parte.

## Visual atual

Mapas equiretangulares 2:1 sem costura, porque a superfície procedural não chegou perto das fotos astronômicas.

- Júpiter: Cassini PIA07782, 3601×1801, com ajuste leve de cor em direção ao retrato Hubble 2017. Oblato, rotação lenta, sol fixo, escurecimento de limbo, atmosfera fina. Luas: Io e Calisto.
- Gigante pálido-dourado (estilo Saturno / Cassini): faixas sedosas em champanhe e creme (`saturn.jpg`, 2048×1024), achatamento oblato real, sistema de anéis translúcidos C/B/A com Divisão de Cassini aberta, fenda fina de Encke e sombra 3D esferoidal projetada pelo planeta sobre os anéis, mais duas luas externas (`titan.jpg` e `triton.jpg`).
- Gigante azul-gelo (estilo Netuno / Voyager 2): faixas cobalto e cerúleo, mancha oval azul-marinho e cirrus finos de metano (`neptune.jpg`, 2048×1024), acompanhado por três luas em órbitas inclinadas (`triton.jpg`, `proteus.jpg`).
- Errantes: Marte (rochoso) e Terra (oceânico), sem anéis.

Download total dos mapas planetários: cerca de 2,5 MB.

Ainda dá para notar: o gigante sai um pouco mais creme e menos rosado que o retrato Hubble 2017; de muito perto a superfície fica um pouco mais macia que a foto; a calota norte de Marte está suave; Calisto é escura, mas craterada.

## Espaço e aproximação

Células esparsas de 1600 u, chance 0,18, folga mínima 980 u. Aceite local: um candidato só entra se nenhum vizinho mais prioritário estiver perto demais, então o planeta não pisca quando a sonda anda. Fade entre 980 e 1420 u, carga até 1500 u, dentro do far 1800.

Folga = raio + distância da câmera + altura da câmera + margem. O empurrão é parcial.

## Créditos e termos

Verificados em 2026-12-29:

- NASA Images and Media: mapas em geral sem copyright nos EUA; uso em simulação gráfica e página web; creditar a NASA; sem endosso.
- JPL Image Use Policy: uso sem permissão prévia; crédito “Courtesy NASA/JPL-Caltech.”; sem endosso.
- USGS: dados produzidos pelo USGS em domínio público nos EUA; creditar o USGS.

Crédito no jogo: `NASA / JPL-Caltech / USGS`.

## Fora desta entrega

Radar, Carta Estelar, centro do buraco negro, combate e anéis planetários.
