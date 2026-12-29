// Paleta e parâmetros centrais do jogo — ajuste aqui para mudar o "sentimento"
// geral (cores, velocidades, durações) sem mexer na lógica.

export const PALETTE = {
  background: '#03040a',
  fog: '#03040a',
  starDim: '#8fa7c9',
  starBright: '#eaf3ff',
  nebula: ['#3d6ea8', '#caa15e', '#7a5cc0', '#2f8f86'],
  playerCore: '#cfeaff',
  playerGlow: '#7fc4ff',
  trail: '#6fb8ff',
  relicComum: '#d8c37a',
  relicRaro: '#5fe0c9',
  relicEpica: '#c98bff',
  shockwave: '#c04fe0',
  shockwaveCore: '#3a1250',
  hudText: '#a9bfe0',
  hudDim: '#5c6f92',
  poeticText: '#8ea0c9',
  warn: '#e0748a',
};

export const WORLD = {
  chunkSize: 600,
  loadRadius: 1,
  relicsPerChunk: { min: 3, max: 5 },
  shockwaveChancePerChunk: 0.5,
  nebulaPerChunk: { min: 1, max: 2 },
  blackHoleChancePerChunk: 0.05,
  magnetarChancePerChunk: 0.07,
};

// Espaçamento e ciclo de vida dos marcos grandes — reutilizável por planetas e outros tipos.
export const LANDMARK = {
  minDistance: {
    blackHole: 1080,
    magnetar: 760,
    planet: 920,
    default: 640,
  },
  fadeStart: 1320,
  fadeEnd: 1700,
  persistDistance: 1760,
  appearSeconds: 1.35,
  opening: {
    maxSeconds: 120,
    discoveryDistance: 438,
    lateralOffset: 62,
    minAngularSize: 0.034,
    diskRadius: 22,
    pullSafeDistance: 180,
  },
  deepSky: {
    radius: 640,
    blackHoleDir: { x: 0.45, y: 0.18, z: -0.87 },
    blackHoleScale: 0.92,
    magnetarDir: { x: -0.7, y: 0.35, z: 0.55 },
  },
};

export const RARITY = {
  comum: { label: 'comum', color: PALETTE.relicComum, weight: 0.65, light: 8 },
  raro: { label: 'raro', color: PALETTE.relicRaro, weight: 0.25, light: 22 },
  epica: { label: 'épica', color: PALETTE.relicEpica, weight: 0.1, light: 60 },
};

export const PLAYER = {
  accel: 26,
  surgeMultiplier: 2.2,
  damping: 1.6, // fator de amortecimento exponencial (maior = para mais rápido)
  maxSpeed: 34,
  maxSpeedSurge: 70,
  lookSensitivity: 0.0022,
  pitchLimit: Math.PI / 2 - 0.05,
  magnetRadius: 30,
  magnetStrength: 26,
  collectRadius: 7,
};

// Leitura, aproximação, coleta e spawn das relíquias — números ajustáveis.
export const RELIC = {
  collectRadius: PLAYER.collectRadius,
  magnetStrength: PLAYER.magnetStrength,
  magnetSpeedBoost: 1.15, // reforço extra no impulso (speedRatio → 1)
  approachRadius: 60,
  haloBaseScale: { comum: 4.5, raro: 5.3, epica: 6.3 },
  diffractionScale: { comum: 5.4, raro: 6.4, epica: 7.6 },
  minAngularSize: 0.0135, // radianos ~ tamanho mínimo aparente delicado à distância
  nearbyRadius: 150,
  nearbyCount: 2,
  nearbyMinRadius: 58,
  clusterChance: 0.55,
  clusterSpread: 68,
  spawnMargin: 14,
  startFocusRadius: 138,
};

export const CAMERA = {
  fov: 62,
  near: 0.45,
  far: WORLD.chunkSize * (WORLD.loadRadius + 2),
  followDistance: 8.2,
  followHeight: 1.15,
  followDamp: 4.2,
  bankMax: 0.24,
  bankDamp: 5.0,
};

export const RENDER = {
  maxPixelRatio: 2,
  exposure: 1.08,
  bloomStrength: 0.68,
  bloomHushed: 0.32,
  bloomRadius: 0.52,
  bloomThreshold: 0.85,
};

// Lente gravitacional em espaço de tela — números artísticos, leves em iGPU.
// O raio da lente segue o disco visível, para o anel aparecer fora da acreção.
export const LENSING = {
  maxLenses: 4,
  foregroundLayer: 1,
  blackHoleLayer: 2,
  chunkHorizon: 6.0,
  deepSkyHorizon: 9.2,
  chunkLensRadius: 26,
  deepSkyLensRadius: 78,
  chunkDiskRadius: 21,
  deepSkyDiskRadius: 36,
  einsteinMul: 1.06,
  influenceMul: 4.8,
  minEinsteinUv: 0.03,
  maxEinsteinUv: 0.7,
  depthSoftness: 1.35,
};

export const DISORIENT = {
  duration: 5.5,
  aberrationPeak: 1.0,
};

export const AUDIO = {
  masterVolume: 0.55,
};

export { VEILS } from './data/veils.js';
export { LIGHT_STAGES, LIGHT_CAPS, LIGHT_PULSE, LIGHT_HUSH } from './data/lightStages.js';

