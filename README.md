# ATLAS DRIFT

Jogo web contemplativo de flutuação livre no espaço infinito. Sem combate, sem destino e sem punição: derive por camadas atmosféricas crescentes (**Véus**), recolha relíquias que despertam a percepção da sonda (**Luz `✦`**) e contorne anomalias cósmicas.

O núcleo visual roda 100% proceduralmente em código — geometrias Three.js, shaders e texturas Canvas2D — com suporte opcional a modelos `.glb`, texturas PBR/FX e HDRIs em `public/` (veja `public/ASSETS_GUIDE.md`; tudo tem fallback automático caso a pasta esteja vazia). A trilha principal é o arquivo Creative Commons `public/audio/ultra-deep-field.mp3`; se ele faltar ou falhar ao carregar, o jogo volta ao pad procedural (`AmbientPad`) via Web Audio API.

## Rodar e verificar

```bash
npm install
npm run dev      # servidor local em http://localhost:5173/
npm test         # suíte de testes unitários (node --test)
npm run build    # build de produção (Vite)
```

Abra http://localhost:5173/ e clique (ou pressione `Enter`/`Space`) para começar.

## Controles

| Tecla | Ação |
|---|---|
| `mouse` | olhar (Pointer Lock) |
| `WASD` | deriva (impulso relativo ao olhar) |
| `shift` | impulso (*surge*) |
| `E` | escutar — amplia temporariamente o alcance do radar |
| `tab` | Carta Estelar — visão ampla de relíquias e anomalias |
| `C` | coleção e diário local (libera o cursor) |
| `Q` | silêncio — suaviza volume, brilho HDR e pulsações da UI |
| `M` | mudo |
| `Esc` | fecha painel/carta ativa (ou cancela confirmação de limpeza em `C`) |

## Sistemas

- **Véus (I → V + ciclo VI+):** conforme a distância de deriva acumula, o cosmos transita suavemente (~10 s) em paleta, névoa, iluminação 3-pontos, bloom, harmonia musical (`AmbientPad`, quando o fallback procedural está ativo) e perfil dos novos chunks (pesos de raridade, nebulosas e chances de anomalias com tetos seguros no Véu V e ciclo harmônico em VI+).
- **Luz (`✦`, Estágios 0 → 4):** relíquias (`comum = 8 ✦`, `raro = 22 ✦`, `épica = 60 ✦`) despertam a sonda sem gasto nem loja, ampliando alcance do radar, `E` escutar, Carta Estelar (`Tab`), atração magnética e presença visual (halo, luz local, trilha e destaque sutil na Carta a partir do Estágio 3). Relíquias coletadas não reaparecem ao revisitar chunks na mesma sessão.
- **Diário local (`localStorage`):** cada nova visita começa fresca no **Véu I / Estágio 0**, enquanto o painel `C` guarda coleção, descobertas e o véu mais distante entre sessões — com botão discreto para limpar memória e fallback silencioso em memória caso `localStorage` esteja indisponível.
- **Anomalias:** ondas de choque (aberração cromática + inversão temporária de controles por ~5,5 s), buracos negros (atração gravitacional + lente gravitacional do fundo + disco de acreção) e magnetares (pulsos periódicos desorientadores). A lente dobra estrelas, galáxias e nebulosas ao redor do horizonte, sem distorcer a sonda nem as relíquias à frente. Ajuste em `LENSING` (`src/constants.js`).
- **Zonas e voz poética:** macro-zonas nomeadas proceduralmente, frases poéticas em português e trilha de fundo (arquivo CC ou pad generativo de fallback). Mute (`M`) e silêncio (`Q`) atuam no volume master, inclusive na trilha.
- **Planetas:** três sistemas gigantes navegáveis no arco frontal — um gigante ocre com duas luas, um gigante pálido-dourado com anéis translúcidos inclinados (Divisão de Cassini + sombra projetada nos anéis) e duas luas, e um gigante azul-gelo com três luas em órbitas inclinadas — além de mundos rochosos e oceânicos errantes. A aproximação afasta a sonda do globo com suavidade, permitindo atravessar o plano dos anéis livremente. Detalhes em `docs/sistemas/planetas.md`.

## Dados externos e ajustes

Os parâmetros de jogo, paletas e textos ficam fora da lógica:

- `src/constants.js` — paleta base, mundo, sonda, câmera, render, lente gravitacional e áudio.
- `src/data/veils.js` — limiares, perfis visuais/sonoros, raridades, anomalias e tetos dos Véus I–V e ciclo VI+.
- `src/data/lightStages.js` — limiares, alcances, evolução visual da sonda, pulso de despertar e atenuação em `Q`.
- `src/data/poeticPhrases.js` — frases poéticas e textos breves do diário.

## Créditos de áudio

A trilha principal é **“Ultra Deep Field”**, de **Stellardrone**, do álbum *Light Years* (2013), usada sob Creative Commons Attribution.

- Faixa: Ultra Deep Field
- Artista: Stellardrone
- Álbum: [Light Years](https://stellardrone.bandcamp.com/album/light-years) (2013)
- Fonte do arquivo: [Internet Archive — Stellardrone-LightYears](https://archive.org/details/Stellardrone-LightYears)
- Licença: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) / [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Arquivo no jogo: `public/audio/ultra-deep-field.mp3`

A URL do asset respeita o `base: './'` do Vite, então funciona em `npm run dev` e no GitHub Pages.

## Créditos de imagens planetárias

Os mapas em `public/textures/planets/` seguem as diretrizes da NASA (material em geral sem copyright nos EUA, crédito obrigatório, sem sugerir endosso), a política de imagens do JPL (“Courtesy NASA/JPL-Caltech.”) e o domínio público dos dados USGS, combinados com mapas equiretangulares 2:1 inspirados nas capturas da Cassini e da Voyager 2.

- Júpiter: mapa cilíndrico Cassini PIA07782, NASA/JPL/Space Science Institute
- Io: NASA/JPL/USGS
- Calisto: USGS / NASA
- Gigante pálido-dourado e Titã (`saturn.jpg`, `titan.jpg`): mapas equiretangulares inspirados na Cassini
- Gigante azul-gelo e luas geladas (`neptune.jpg`, `triton.jpg`, `proteus.jpg`): mapas equiretangulares inspirados na Voyager 2
- Marte: NASA/JPL/USGS
- Terra: NASA Blue Marble

O conjunto atual soma cerca de 2,5 MB.

