// Corpos planetários: números e mapas ficam aqui para o visual e o espaçamento
// poderem ser ajustados sem mexer na lógica de órbita ou de aproximação.

export const PLANET_SUN = { x: 0.52, y: 0.16, z: 0.84 };

export const PLANET_LAYOUT = {
  cellSize: 1600,
  chance: 0.18,
  minSeparation: 980,
  spawnClearance: 740,
  jupiterClearance: 980,
  fadeStart: 980,
  fadeEnd: 1420,
  loadRadius: 1500,
  proximityMargin: 8,
  proximityPush: 18,
};

export const JUPITER = {
  id: 'jupiter',
  kind: 'jupiter',
  label: 'gigante ocre',
  map: './textures/planets/jupiter.jpg',
  radius: 48,
  oblate: 0.935,
  spin: 0.018,
  tilt: 0.05,
  night: 0.09,
  rim: '#e7d3b4',
  rimStrength: 0.05,
  atmosphere: true,
  atmosphereScale: 1.02,
  atmosphereColor: '#d9c4a4',
  position: { x: -340, y: 22, z: -310 },
  // Rotação inicial para a mancha oval ficar legível na aproximação.
  mapRotation: 5.2,
  moons: [
    {
      id: 'io',
      label: 'lua sulfurosa',
      map: './textures/planets/io.jpg',
      radius: 3.1,
      orbitRadius: 78,
      period: 22,
      phase: 0.4,
      inclination: 0.08,
      night: 0.08,
      spin: 0.04,
    },
    {
      id: 'callisto',
      label: 'lua craterada',
      map: './textures/planets/callisto.jpg',
      radius: 4.6,
      orbitRadius: 124,
      period: 38,
      phase: 2.3,
      inclination: -0.12,
      night: 0.12,
      spin: 0.02,
    },
  ],
};

export const WANDERERS = [
  {
    kind: 'rocky',
    label: 'mundo rochoso',
    map: './textures/planets/mars.jpg',
    radius: 17,
    spin: 0.03,
    night: 0.08,
    rim: '#c9845a',
    rimStrength: 0.03,
    atmosphere: true,
    atmosphereScale: 1.018,
    atmosphereColor: '#c47a52',
  },
  {
    kind: 'ocean',
    label: 'mundo oceânico',
    map: './textures/planets/earth.jpg',
    radius: 16.5,
    spin: 0.026,
    night: 0.1,
    rim: '#9ec4ff',
    rimStrength: 0.055,
    atmosphere: true,
    atmosphereScale: 1.024,
    atmosphereColor: '#8eb6f0',
    mapRotation: 3.6,
  },
];
