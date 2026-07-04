# ATLAS DRIFT

Jogo web contemplativo de flutuação livre no espaço infinito. Sem combate, sem destino: apenas deriva, colhe relíquias que brilham e geram pontos e foge de ondas de choque que desorientam.

Tudo é gerado proceduralmente em código — geometrias Three.js, texturas via
Canvas2D e trilha sonora via Web Audio API. Nenhum asset externo.

## Rodar

```bash
npm install
npm run dev
```

Abra http://localhost:5173/ e clique para começar.

## Controles

| Tecla | Ação |
|---|---|
| mouse | olhar (pointer lock) |
| WASD | deriva (impulso relativo ao olhar) |
| shift | impulso (surge) |
| E | comungar — amplia o alcance do radar por alguns segundos |
| Q | silêncio — reduz volume e brilho |
| C | painel de coleção |
| M | mudo |

## Mecânicas

- **Relíquias** (3 raridades: comum/raro/épica) espalhadas pelo espaço
  infinito, com atração magnética ao se aproximar. O radar no topo mostra
  blips e uma seta para a mais próxima.
- **Ondas de choque**: anéis violeta pulsantes que vagam pelo cenário.
  Tocar em uma causa distorção visual (aberração cromática) e **inverte os
  controles WASD** por ~5,5s (badge "desorientado" fica visível).
- **Zonas nomeadas** proceduralmente ("as fendas silenciosas"...) e frases
  poéticas ambientais em português.
- **Música procedural**: pad generativo com raiz que muda lentamente +
  melodia pentatônica esparsa + reverb por convolução gerado em código.

## Ajustes de "sentimento"

Quase todos os parâmetros estéticos moram em `src/constants.js` (paleta,
velocidades, damping, durações) e nas constantes no topo de
`src/audio/AmbientPad.js` (andamento e caráter da música).
