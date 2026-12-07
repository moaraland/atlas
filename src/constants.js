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
  relicsPerChunk: { min: 5, max: 9 },
  shockwaveChancePerChunk: 0.5,
  nebulaPerChunk: { min: 0, max: 2 },
  blackHoleChancePerChunk: 0.05,
  magnetarChancePerChunk: 0.07,
  monumentCellSize: 1200,
  monumentLoadRadius: 2,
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
  magnetStrength: 14,
  collectRadius: 3.5,
};

export const CAMERA = {
  fov: 62,
  near: 0.45,
  far: 4400,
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

export const DISORIENT = {
  duration: 5.5,
  aberrationPeak: 1.0,
};

export const AUDIO = {
  masterVolume: 0.55,
};

export { VEILS } from './data/veils.js';
export { LIGHT_STAGES, LIGHT_CAPS, LIGHT_PULSE, LIGHT_HUSH } from './data/lightStages.js';

