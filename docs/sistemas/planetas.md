# Sistema: planetas, Júpiter e luas

> Status: implementado nesta entrega. Qualidade visual é o critério principal.

## Experiência

O céu continua quase vazio. De vez em quando aparece um mundo: um gigante ocre com duas luas, ou um planeta rochoso / oceânico longe do berço. Nada disso compete com relíquia, não tem anel e não usa linha de órbita.

Júpiter fica em `(-340, 22, -310)`, a cerca de 460 u do início, longe dos Pilares. Dá para achá-lo olhando nessa direção e se aproximar até a folga da câmera. A sonda é empurrada para fora e perde a velocidade de entrada; não há teleporte nem prisão.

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

Mapas oficiais, porque a superfície procedural não chegou perto das fotos da NASA.

- Júpiter: Cassini PIA07782, 3601×1801, com ajuste leve de cor em direção ao retrato Hubble 2017. Oblato, rotação lenta, sol fixo, escurecimento de limbo, atmosfera fina.
- Luas: Io e Calisto. Europa e Ganimedes ficaram de fora: mosaico remendado e polos pinçados.
- Errantes: Marte (rochoso) e Terra (oceânico). Sem gigante azul, sem Plutão, sem mundo gelado — os mapas disponíveis tinham falha preta, colagem ou polo ruim.
- Sem anéis.

Download dos cinco mapas: cerca de 2,0 MB.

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
