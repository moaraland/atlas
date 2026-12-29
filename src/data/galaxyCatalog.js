// Catálogo contemplativo do fundo profundo: tipos, cores e poses.
// Números ajustáveis; o render lê daqui. Sem texturas fotográficas.

export const GALAXY_TYPE = {
  elliptical: 0,
  lenticular: 1,
  irregular: 2,
  spiral: 3,
};

export const GALAXY_TYPE_NAME = ['elliptical', 'lenticular', 'irregular', 'spiral'];

// Paleta de desvio para o vermelho — distinta das relíquias (ouro / turquesa / violeta).
export const REDSHIFT_COLORS = ['#ff6a2e', '#e23c1e', '#c42a18', '#ff8a3c', '#d4331c'];

export const RELIC_SIGNAL_COLORS = ['#d8c37a', '#5fe0c9', '#c98bff'];

// 7 galáxias grandes + 1 aglomerado = 8 regiões distintas (uma por octante do céu 360°),
// evitando sobreposição e vazios prolongados em qualquer direção de voo.
export const LARGE_GALAXIES = [
  {
    id: 'eliptica-ambar',
    type: 'elliptical',
    dir: [-0.56, 0.54, -0.63],
    distance: 870,
    radius: 158,
    axisRatio: 0.58,
    tiltX: 0.18,
    tiltY: 0.42,
    tiltZ: -0.55,
    coreColor: '#ffe6c4',
    armColor: '#e0b888',
    outerColor: '#a87858',
    opacity: 0.64,
    starCount: 90,
    dust: 0,
    bar: 0,
    arms: 0,
    twist: 0,
    seed: 0.17,
  },
  {
    id: 'lenticular-perfil',
    type: 'lenticular',
    dir: [0.42, -0.58, -0.7],
    distance: 885,
    radius: 154,
    axisRatio: 0.2,
    tiltX: 1.15,
    tiltY: -0.12,
    tiltZ: 0.18,
    coreColor: '#fff1d8',
    armColor: '#d8c8a8',
    outerColor: '#8a7a68',
    opacity: 0.68,
    starCount: 70,
    dust: 1.0,
    bar: 0,
    arms: 0,
    twist: 0,
    seed: 0.41,
  },
  {
    id: 'irregular-azul',
    type: 'irregular',
    dir: [-0.44, 0.68, 0.59],
    distance: 880,
    radius: 146,
    axisRatio: 0.78,
    tiltX: 0.55,
    tiltY: 0.85,
    tiltZ: 0.3,
    coreColor: '#d8ecff',
    armColor: '#6eb4e8',
    outerColor: '#3d6ea8',
    opacity: 0.56,
    starCount: 120,
    dust: 0.2,
    bar: 0,
    arms: 0,
    twist: 0,
    seed: 0.63,
  },
  {
    id: 'espiral-barrada',
    type: 'spiral',
    dir: [0.26, 0.62, -0.74],
    distance: 865,
    radius: 164,
    axisRatio: 0.92,
    tiltX: 0.42,
    tiltY: 0.18,
    tiltZ: -0.12,
    coreColor: '#ffe3b3',
    armColor: '#7eafff',
    outerColor: '#6a58c4',
    opacity: 0.58,
    starCount: 240,
    dust: 0.55,
    bar: 1,
    arms: 2,
    twist: 3.4,
    seed: 0.08,
  },
  {
    id: 'espiral-aberta',
    type: 'spiral',
    dir: [-0.64, -0.52, -0.56],
    distance: 900,
    radius: 132,
    axisRatio: 0.7,
    tiltX: 0.88,
    tiltY: -0.62,
    tiltZ: 0.4,
    coreColor: '#f0dcff',
    armColor: '#9b86ff',
    outerColor: '#4a68b8',
    opacity: 0.52,
    starCount: 200,
    dust: 0.4,
    bar: 0,
    arms: 2,
    twist: 2.35,
    seed: 0.29,
  },
  {
    id: 'espiral-perfil',
    type: 'spiral',
    dir: [0.64, -0.44, 0.63],
    distance: 910,
    radius: 136,
    axisRatio: 0.16,
    tiltX: 1.38,
    tiltY: 0.7,
    tiltZ: -0.45,
    coreColor: '#fff0d6',
    armColor: '#5bc4e0',
    outerColor: '#3c68b8',
    opacity: 0.54,
    starCount: 160,
    dust: 0.8,
    bar: 0.25,
    arms: 2,
    twist: 4.6,
    seed: 0.52,
  },
  {
    id: 'eliptica-rubra',
    type: 'elliptical',
    dir: [-0.58, -0.5, 0.64],
    distance: 920,
    radius: 128,
    axisRatio: 0.84,
    tiltX: -0.3,
    tiltY: 1.1,
    tiltZ: 0.2,
    coreColor: '#ffd2b0',
    armColor: '#d09070',
    outerColor: '#8a5048',
    opacity: 0.52,
    starCount: 60,
    dust: 0,
    bar: 0,
    arms: 0,
    twist: 0,
    seed: 0.77,
  },
];

export const GALAXY_CLUSTER = {
  id: 'aglomerado-limiar',
  dir: [0.6, 0.46, 0.65],
  distance: 925,
  spread: 295,
  members: [
    { type: 'elliptical', radius: 52, axisRatio: 0.72, coreColor: '#ffe8cc', armColor: '#e0c09a', outerColor: '#b08868', radial: 0.04, opacity: 0.68 },
    { type: 'elliptical', radius: 42, axisRatio: 0.56, coreColor: '#ffd8b4', armColor: '#d4a888', outerColor: '#9a6858', radial: 0.19, opacity: 0.62 },
    { type: 'elliptical', radius: 38, axisRatio: 0.86, coreColor: '#fff0dc', armColor: '#e8d0b0', outerColor: '#a89078', radial: 0.24, opacity: 0.6 },
    { type: 'elliptical', radius: 34, axisRatio: 0.5, coreColor: '#f8dcc0', armColor: '#d0a888', outerColor: '#8c6050', radial: 0.29, opacity: 0.58 },
    { type: 'lenticular', radius: 46, axisRatio: 0.2, coreColor: '#fff2dc', armColor: '#d8c8a4', outerColor: '#8a7860', radial: 0.42, opacity: 0.6, dust: 0.9 },
    { type: 'spiral', radius: 48, axisRatio: 0.8, coreColor: '#ffe4bc', armColor: '#86b4f0', outerColor: '#5a68b8', radial: 0.5, opacity: 0.58, arms: 2, twist: 3.8, bar: 0.7 },
    { type: 'elliptical', radius: 32, axisRatio: 0.66, coreColor: '#f4d4b4', armColor: '#c89878', outerColor: '#7a5448', radial: 0.58, opacity: 0.54 },
    { type: 'irregular', radius: 40, axisRatio: 0.74, coreColor: '#d4e8ff', armColor: '#6aa8dc', outerColor: '#3d6498', radial: 0.66, opacity: 0.54 },
    { type: 'spiral', radius: 44, axisRatio: 0.62, coreColor: '#f0dcff', armColor: '#9b86ee', outerColor: '#4a60a8', radial: 0.74, opacity: 0.52, arms: 3, twist: 2.6, bar: 0 },
    { type: 'lenticular', radius: 38, axisRatio: 0.24, coreColor: '#f8ead4', armColor: '#c8b898', outerColor: '#7a6c58', radial: 0.82, opacity: 0.5, dust: 0.45 },
    { type: 'spiral', radius: 36, axisRatio: 0.18, coreColor: '#fff0d8', armColor: '#6eb8d8', outerColor: '#3c6098', radial: 0.9, opacity: 0.5, arms: 2, twist: 4.4, bar: 0, dust: 0.8 },
    { type: 'irregular', radius: 32, axisRatio: 0.7, coreColor: '#cfe4ff', armColor: '#5a9ccc', outerColor: '#345888', radial: 0.98, opacity: 0.48 },
  ],
};

export const DISTANT_FIELD = {
  countBase: 52,
  countGain: 28,
  radius: 955,
  sizeMin: 12,
  sizeMax: 24,
  typeWeights: {
    elliptical: 0.34,
    lenticular: 0.16,
    irregular: 0.18,
    spiral: 0.32,
  },
};

export const REDSHIFT_FIELD = {
  count: 190,
  radius: 968,
  sizeMin: 4.0,
  sizeMax: 5.8,
  pointScale: 860,
};

export function typeIndex(type) {
  return GALAXY_TYPE[type] ?? GALAXY_TYPE.spiral;
}

export function distantGalaxyCount(galaxyField = 0.72) {
  return Math.round(DISTANT_FIELD.countBase + galaxyField * DISTANT_FIELD.countGain);
}

export function clusterEllipticalShareNearCenter(cluster = GALAXY_CLUSTER, radialMax = 0.3) {
  const inner = cluster.members.filter((m) => m.radial <= radialMax);
  if (inner.length === 0) return 0;
  return inner.filter((m) => m.type === 'elliptical').length / inner.length;
}

export function largeGalaxyTypes(galaxies = LARGE_GALAXIES) {
  return [...new Set(galaxies.map((g) => g.type))];
}
