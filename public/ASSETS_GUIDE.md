# Guia de Assets Externos (`public/`)

O **Atlas Drift** possui carregamento progressivo automático via [`src/assets/AssetLoader.js`](../src/assets/AssetLoader.js) e [`src/assets/manifest.js`](../src/assets/manifest.js).

Qualquer arquivo abaixo que você colocar em `public/` será detectado automaticamente ao abrir o jogo, normalizado em escala/espaço de cor e aplicado sobre a cena — sem precisar editar código. Caso algum arquivo não esteja presente, o jogo utiliza o equivalente procedural/PBR em código sem gerar erros.

---

## Caminhos suportados

### 1. Iluminação de Ambiente (HDRI / EXR — Poly Haven)
Coloque **um** dos arquivos abaixo (resolução recomendada: **1K** ou **2K**):
- `public/env/space-ibl.hdr`
- `public/env/space-ibl.exr`

### 2. Modelos 3D (`.glb` — Sketchfab / Blender)
Escala e pivô são centralizados e normalizados automaticamente pelo `AssetLoader`:
- **Sonda do jogador:** `public/models/player/probe.glb`
- **Relíquia Comum:** `public/models/relics/relic-comum.glb`
- **Relíquia Rara:** `public/models/relics/relic-raro.glb`
- **Relíquia Épica:** `public/models/relics/relic-epica.glb`
- **Asteroides / Ruínas espaciais (instanciados nos chunks via `InstancedMesh`):** `public/models/props/asteroid-01.glb`

> **Dica para `.glb`:** prefira texturas internas até `1024x1024` (WebP/JPEG). Se exportar com compressão **Draco**, copie os arquivos do decodificador (`draco_decoder.wasm` / `draco_wasm_wrapper.js` de `node_modules/three/examples/jsm/libs/draco/gltf/`) para `public/draco/`.

### 3. Conjuntos de Texturas PBR (`1K .webp`)
Usadas automaticamente nas relíquias procedurais caso você não use modelos `.glb`:
- **Metal:**
  - `public/textures/pbr/metal/albedo.webp`
  - `public/textures/pbr/metal/normal.webp`
  - `public/textures/pbr/metal/roughness.webp`
  - `public/textures/pbr/metal/metalness.webp`
- **Cristal:**
  - `public/textures/pbr/crystal/albedo.webp`
  - `public/textures/pbr/crystal/normal.webp`
  - `public/textures/pbr/crystal/roughness.webp`

### 4. Texturas de Efeitos Volumétricos e Shaders
- **Ruído FBM tileável (disco de acreção e auroras):** `public/textures/fx/noise-fbm.png`
- **Brilho das estrelas principais:** `public/textures/fx/star-flare.webp`
- **Sprites de nebulosa:** `public/textures/fx/nebula-01.webp` e `public/textures/fx/nebula-02.webp`

### 5. Trilha sonora principal (Creative Commons)
- **Arquivo:** `public/audio/ultra-deep-field.mp3`
- **Faixa:** “Ultra Deep Field” — Stellardrone
- **Álbum:** *Light Years* (2013)
- **Licença:** CC BY 3.0 / CC BY 4.0
- **Fonte:** [Bandcamp — Light Years](https://stellardrone.bandcamp.com/album/light-years) · [Internet Archive](https://archive.org/details/Stellardrone-LightYears)

O jogo resolve o arquivo com o `base` relativo do Vite (`./audio/ultra-deep-field.mp3`), válido em `npm run dev` e no GitHub Pages. Se o MP3 estiver ausente ou falhar ao decodificar, o `AmbientPad` procedural entra automaticamente e não toca junto com a trilha em arquivo. Mute (`M`), silêncio (`Q`) e o volume master continuam valendo porque a faixa passa pelo mesmo `AudioEngine`.

### 6. Mapas planetários (NASA / JPL / USGS)
Arquivos em `public/textures/planets/`, carregados por `src/world/PlanetaryBodies.js`:
- `jupiter.jpg` — Cassini PIA07782 (3601×1801)
- `io.jpg`, `callisto.jpg` — luas de Júpiter
- `saturn.jpg`, `titan.jpg` — gigante pálido-dourado com anéis e Titã
- `neptune.jpg`, `triton.jpg`, `proteus.jpg` — gigante azul-gelo e suas luas
- `mars.jpg`, `earth.jpg` — mundos errantes

Crédito: NASA / JPL-Caltech / USGS. Não sugerir endosso. Termos: [NASA Images and Media](https://www.nasa.gov/nasa-brand-center/images-and-media/), [JPL Image Use Policy](https://www.jpl.nasa.gov/jpl-image-use-policy/), [USGS Copyrights and Credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits).
