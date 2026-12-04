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
