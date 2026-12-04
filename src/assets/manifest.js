// Manifesto central de assets externos opcionais (colocados em public/).
// Todos os itens são opcionais: se um arquivo não existir em public/, o jogo
// mantém automaticamente o equivalente procedural sem erros no console.

export const ASSET_MANIFEST = {
  // Mapa de ambiente HDRI / EXR para iluminação IBL e reflexos PBR (Poly Haven 1K/2K)
  environment: [
    './env/space-ibl.hdr',
    './env/space-ibl.exr',
  ],

  // Modelos 3D .glb (suporta malhas padrão e compressão Draco)
  models: {
    player: './models/player/probe.glb',
    'relic-comum': './models/relics/relic-comum.glb',
    'relic-raro': './models/relics/relic-raro.glb',
    'relic-epica': './models/relics/relic-epica.glb',
    propAsteroid: './models/props/asteroid-01.glb',
  },

  // Conjuntos de texturas PBR 1K (.webp, .jpg ou .png) para enriquecer materiais procedurais
  pbrSets: {
    metal: {
      map: './textures/pbr/metal/albedo.webp',
      normalMap: './textures/pbr/metal/normal.webp',
      roughnessMap: './textures/pbr/metal/roughness.webp',
      metalnessMap: './textures/pbr/metal/metalness.webp',
    },
    crystal: {
      map: './textures/pbr/crystal/albedo.webp',
      normalMap: './textures/pbr/crystal/normal.webp',
      roughnessMap: './textures/pbr/crystal/roughness.webp',
    },
  },

  // Texturas de efeitos e ruído para shaders volumétricos / sprites
  fxTextures: {
    noiseFbm: { url: './textures/fx/noise-fbm.png', srgb: false, repeat: true },
    starFlare: { url: './textures/fx/star-flare.webp', srgb: true, repeat: false },
    nebula01: { url: './textures/fx/nebula-01.webp', srgb: true, repeat: false },
    nebula02: { url: './textures/fx/nebula-02.webp', srgb: true, repeat: false },
  },

  // Decodificador Draco opcional (usado apenas se um .glb comprimido com Draco for carregado)
  dracoDecoderPath: './draco/',
};
