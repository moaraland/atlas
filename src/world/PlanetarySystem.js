import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { assetLoader } from '../assets/AssetLoader.js';

// CAMADA A (1 e 2) — Gigantes Gasosos Monumentais e Sistemas Planetários com Luas Orbitantes:
// - 4 variações de Gigantes Gasosos (Âmbar/Joviano, Ocre-Dourado/Saturniano com anéis amplos,
//   Azul-Petróleo/Netuniano, Violeta-Abissal) com shader procedural de faixas atmosféricas
//   turbulentas, tempestade anticiclônica (tipo Grande Mancha), iluminação esférica suave,
//   efeito Fresnel atmosférico nas bordas e sistemas de anéis translúcidos com divisões de poeira.
// - Sistemas Planetários Rochosos/Gelados e Gigantes acompanhados por 2 a 3 luas de tamanhos
//   e tons diferentes em órbitas visíveis, animadas via InstancedMesh compartilhada.

const GAS_GIANT_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GAS_GIANT_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uBandA;
  uniform vec3 uBandB;
  uniform vec3 uBandC;
  uniform vec3 uStormColor;
  uniform vec3 uRimColor;
  uniform vec3 uSunDir;
  uniform float uBandFreq;
  uniform float uStormLat;
  uniform float uStormLon;
  uniform float uStormRadius;
  uniform float uTime;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vec3 nPos = normalize(vLocalPos);
    float lat = asin(clamp(nPos.y, -1.0, 1.0)); // -pi/2 .. pi/2
    float lon = atan(nPos.z, nPos.x);           // -pi .. pi

    // Coordenadas cilíndricas contínuas para amostragem seamless na textura FBM
    float uLon = fract(lon / 6.2831853 + 0.5);
    float vLat = lat / 3.14159265 + 0.5;

    // Cisalhamento zonal: correntes de jato em sentidos opostos conforme a latitude
    float jetFlow = sin(lat * uBandFreq * 2.0) * 0.014 * uTime;
    float fbmCoarse = texture2D(uNoise, vec2(fract(uLon * 2.0 + jetFlow * 0.35), vLat * 2.4)).r;
    float fbmFine = texture2D(uNoise, vec2(fract(uLon * 5.0 - jetFlow * 0.55), vLat * 5.2)).g;
    float eddy = (fbmCoarse - 0.5) * 0.42 + (fbmFine - 0.5) * 0.22;

    // Faixas atmosféricas turbulentas multi-camada
    float latWarped = lat * uBandFreq + eddy * 2.3;
    float zoneA = 0.5 + 0.5 * sin(latWarped * 3.14159);
    float zoneB = 0.5 + 0.5 * cos(latWarped * 5.2 + fbmCoarse * 3.1);
    float microBelt = 0.5 + 0.5 * sin(latWarped * 11.0 + fbmFine * 4.5);

    vec3 baseCol = mix(uBandA, uBandB, smoothstep(0.15, 0.85, zoneA));
    baseCol = mix(baseCol, uBandC, smoothstep(0.28, 0.86, zoneB) * (0.45 + 0.45 * microBelt));

    // Escurecimento polar sutil
    float polar = smoothstep(0.55, 0.98, abs(nPos.y));
    baseCol = mix(baseCol, uBandC * 0.58, polar * 0.55);

    // Tempestade oval anticiclônica (tipo Grande Mancha Vermelha / Mancha Escura)
    float dLon = atan(sin(lon - uStormLon - uTime * 0.008), cos(lon - uStormLon - uTime * 0.008));
    float dLat = lat - uStormLat;
    vec2 stormVec = vec2(dLon / (uStormRadius * 1.85), dLat / uStormRadius);
    float stormDist = length(stormVec);
    if (stormDist < 1.35) {
      float swirlAngle = atan(stormVec.y, stormVec.x) + (1.35 - stormDist) * 3.4 - uTime * 0.08;
      float swirlNoise = texture2D(
        uNoise,
        vec2(fract(swirlAngle / 6.2831853), stormDist * 0.75)
      ).r;
      float stormMask = smoothstep(1.15, 0.18, stormDist) * (0.72 + 0.36 * swirlNoise);
      float eyeWall = smoothstep(0.85, 0.42, stormDist) * smoothstep(0.05, 0.45, stormDist);
      vec3 vortexCol = mix(uStormColor, uBandA * 1.22, eyeWall * 0.42);
      baseCol = mix(baseCol, vortexCol, clamp(stormMask * 0.88, 0.0, 0.92));
    }

    // Iluminação esférica com terminador crepuscular suave (mantém lado noturno legível contra o vazio)
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    vec3 L = normalize(uSunDir);
    float ndl = dot(N, L);
    float dayLight = smoothstep(-0.28, 0.72, ndl);
    float twilight = smoothstep(-0.32, 0.08, ndl) * (1.0 - smoothstep(0.05, 0.45, ndl));

    vec3 litCol = baseCol * (0.14 + 0.92 * dayLight);
    litCol += uRimColor * twilight * 0.16;

    // Efeito Fresnel atmosférico nas bordas (mais intenso no limbo iluminado, sutil no lado escuro)
    float fresnel = pow(max(0.0001, 1.0 - max(0.0, dot(N, V))), 3.1);
    float limbSun = 0.28 + 0.78 * smoothstep(-0.35, 0.65, ndl);
    litCol += uRimColor * fresnel * limbSun * 0.95;

    gl_FragColor = vec4(litCol, 1.0);
  }
`;

// Casca atmosférica externa aditiva (aura Fresnel volumétrica ao redor do planeta)
const ATMO_SHELL_VERTEX = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMO_SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 uRimColor;
  uniform vec3 uSunDir;
  uniform float uIntensity;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    float ndv = abs(dot(N, V));
    float rim = pow(max(0.0001, 1.0 - ndv), 3.6) * smoothstep(0.0, 0.42, ndv);
    float sunFactor = 0.25 + 0.85 * smoothstep(-0.35, 0.7, dot(N, normalize(uSunDir)));
    gl_FragColor = vec4(uRimColor * uIntensity * sunFactor, rim * 0.62);
  }
`;

// Shader para Sistemas de Anéis Translúcidos com faixas de poeira, divisão tipo Cassini e sombra do planeta
const PLANET_RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PLANET_RING_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uRingColorA;
  uniform vec3 uRingColorB;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetRadius;
  uniform vec3 uSunDir;
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r < uInner || r > uOuter) discard;

    float t = (r - uInner) / max(0.001, uOuter - uInner);
    float angle = atan(p.y, p.x);

    float nRadial = texture2D(uNoise, vec2(t * 5.5, 0.25)).r;
    float nDust = texture2D(uNoise, vec2(fract(angle / 6.2831853 * 3.0), t * 3.2)).g;

    // Múltiplas faixas concêntricas finas + divisão escura estilo Cassini em t ~ 0.62
    float fineBands = 0.58 + 0.42 * sin(t * 78.0 + nRadial * 4.0);
    float mediumBands = 0.65 + 0.35 * cos(t * 24.0 - 1.1);
    float cassiniGap = 1.0 - 0.82 * exp(-pow((t - 0.62) / 0.042, 2.0));
    float innerGap = 1.0 - 0.65 * exp(-pow((t - 0.26) / 0.025, 2.0));

    float edgeFade = smoothstep(0.0, 0.09, t) * smoothstep(1.0, 0.86, t);
    float density = fineBands * mediumBands * cassiniGap * innerGap * edgeFade * (0.78 + 0.32 * nDust);

    // Sombra cilíndrica projetada pela esfera do gigante gasoso sobre os anéis
    vec3 rel = vWorldPos - uPlanetCenter;
    vec3 L = normalize(uSunDir);
    float proj = dot(rel, L);
    float perpDist = length(rel - L * proj);
    float shadow = 1.0;
    if (proj < 0.0) {
      shadow = smoothstep(uPlanetRadius * 0.92, uPlanetRadius * 1.06, perpDist);
      shadow = mix(0.14, 1.0, shadow);
    }

    vec3 col = mix(uRingColorA, uRingColorB, smoothstep(0.15, 0.85, t + (nRadial - 0.5) * 0.25));
    col *= (0.45 + 0.72 * fineBands) * shadow;

    float alpha = clamp(density * uOpacity, 0.0, 0.88);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Shader para Planetas Rochosos ou Gelados (Sistemas Planetários menores)
const ROCKY_PLANET_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uColorLow;
  uniform vec3 uColorHigh;
  uniform vec3 uIceColor;
  uniform vec3 uRimColor;
  uniform vec3 uSunDir;
  uniform float uIceCap;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vec3 nPos = normalize(vLocalPos);
    float lat = asin(clamp(nPos.y, -1.0, 1.0));
    float lon = atan(nPos.z, nPos.x);
    vec2 uvS = vec2(fract(lon / 6.2831853 + 0.5), lat / 3.14159265 + 0.5);

    float h1 = texture2D(uNoise, uvS * vec2(2.4, 1.6)).r;
    float h2 = texture2D(uNoise, uvS * vec2(6.5, 4.5) + 0.31).g;
    float terrain = h1 * 0.68 + h2 * 0.32;

    // Fissuras/crateras sutis
    float ridges = smoothstep(0.42, 0.55, abs(h2 - 0.5) * 2.2);
    vec3 surface = mix(uColorLow, uColorHigh, smoothstep(0.28, 0.76, terrain));
    surface = mix(surface, uIceColor * 0.85, ridges * 0.25);

    // Calotas ou crosta gelada
    float polarIce = smoothstep(1.0 - uIceCap, 1.0 - uIceCap * 0.45, abs(nPos.y) + (h1 - 0.5) * 0.18);
    surface = mix(surface, uIceColor, polarIce * 0.85);

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    vec3 L = normalize(uSunDir);
    float ndl = dot(N, L);
    float day = smoothstep(-0.22, 0.75, ndl);

    vec3 col = surface * (0.13 + 0.9 * day);
    float fresnel = pow(max(0.0001, 1.0 - max(0.0, dot(N, V))), 3.4);
    col += uRimColor * fresnel * (0.25 + 0.75 * smoothstep(-0.3, 0.6, ndl)) * 0.72;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// 4 Variações de Gigantes Gasosos (Âmbar/Júpiter, Ocre/Saturno, Azul-Petróleo/Netuno, Violeta-Abissal)
export const GAS_GIANT_VARIANTS = [
  {
    key: 'jovian-amber',
    label: 'Gigante Âmbar',
    bandA: '#d89b5a',
    bandB: '#8f4f2d',
    bandC: '#e8cfa4',
    stormColor: '#c95634',
    rimColor: '#ffcf91',
    ringColorA: '#d9bc8c',
    ringColorB: '#876d4f',
    bandFreq: 4.8,
    hasRingsChance: 0.35,
    radiusRange: [95, 132],
    chartColor: '#d89b5a',
  },
  {
    key: 'saturnian-ochre',
    label: 'Gigante Ocre Anelado',
    bandA: '#dfC089',
    bandB: '#a68553',
    bandC: '#f2e0ba',
    stormColor: '#e8b974',
    rimColor: '#ffe7b8',
    ringColorA: '#ead6b3',
    ringColorB: '#998262',
    bandFreq: 5.6,
    hasRingsChance: 1.0, // sempre ostenta grande sistema de anéis translúcidos
    radiusRange: [86, 118],
    chartColor: '#dfc089',
  },
  {
    key: 'neptunian-teal',
    label: 'Gigante Azul-Petróleo',
    bandA: '#23708c',
    bandB: '#123e59',
    bandC: '#63c7d6',
    stormColor: '#0d2640',
    rimColor: '#6be4f2',
    ringColorA: '#7cc7d9',
    ringColorB: '#335f73',
    bandFreq: 3.8,
    hasRingsChance: 0.55,
    radiusRange: [82, 112],
    chartColor: '#48b5c9',
  },
  {
    key: 'abyssal-violet',
    label: 'Gigante Violeta',
    bandA: '#6c4ca6',
    bandB: '#36215e',
    bandC: '#b796eb',
    stormColor: '#d178c4',
    rimColor: '#c7a6ff',
    ringColorA: '#bfa6e8',
    ringColorB: '#5d4785',
    bandFreq: 4.3,
    hasRingsChance: 0.65,
    radiusRange: [88, 122],
    chartColor: '#9c7be0',
  },
];

// Variações de Planetas Rochosos / Gelados para Sistemas Planetários menores com 2-3 luas
export const PLANETARY_SYSTEM_VARIANTS = [
  {
    key: 'cryo-europa',
    label: 'Mundo Gelado',
    colorLow: '#3a5d7c',
    colorHigh: '#8fb9d9',
    iceColor: '#dff2ff',
    rimColor: '#8ad4ff',
    iceCap: 0.62,
    radiusRange: [34, 48],
    chartColor: '#8fb9d9',
  },
  {
    key: 'terran-rust',
    label: 'Mundo Rochoso Ocre',
    colorLow: '#593325',
    colorHigh: '#b56e48',
    iceColor: '#ebd9c8',
    rimColor: '#e6a373',
    iceCap: 0.28,
    radiusRange: [32, 46],
    chartColor: '#c4835a',
  },
  {
    key: 'obsidian-jade',
    label: 'Mundo Basáltico Turquesa',
    colorLow: '#1d2d36',
    colorHigh: '#3f7875',
    iceColor: '#a8e6dc',
    rimColor: '#66d9c7',
    iceCap: 0.36,
    radiusRange: [36, 52],
    chartColor: '#56b8ad',
  },
];

const MOON_PALETTE = [
  '#d8d2c5', // regolito cinza quente
  '#9ec4e6', // gelo azulado
  '#d9a973', // enxofre/âmbar estilo Io
  '#b5a3c9', // rocha lilás fria
  '#8aa39b', // ardósia esverdeada
];

let sharedPlanetGeos = null;
function getSharedPlanetGeos() {
  if (sharedPlanetGeos) return sharedPlanetGeos;
  sharedPlanetGeos = {
    planetSphere: new THREE.SphereGeometry(1, 56, 40),
    atmoSphere: new THREE.SphereGeometry(1.045, 44, 32),
    ringPlane: new THREE.PlaneGeometry(2, 2),
    moonSphere: new THREE.SphereGeometry(1, 22, 16),
  };
  return sharedPlanetGeos;
}

function buildOrbitLineGeometry(segments = 88) {
  const pts = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts[i * 3] = Math.cos(a);
    pts[i * 3 + 1] = 0;
    pts[i * 3 + 2] = Math.sin(a);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return geo;
}

let sharedOrbitGeo = null;
function getSharedOrbitGeo() {
  if (!sharedOrbitGeo) sharedOrbitGeo = buildOrbitLineGeometry(88);
  return sharedOrbitGeo;
}

export class PlanetaryMonument {
  /**
   * @param {Function} rng - PRNG determinístico
   * @param {THREE.Vector3} position - Centro no mundo
   * @param {{ kind: 'gas-giant' | 'planetary-system', variantIndex?: number }} options
   */
  constructor(rng, position, options = {}) {
    this.kind = options.kind || 'gas-giant';
    this.position = position.clone();
    this.ownedMaterials = [];
    this.moons = [];
    this.moonInstancedMesh = null;
    this._dummy = new THREE.Object3D();

    const geos = getSharedPlanetGeos();
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const sunDir = new THREE.Vector3(0.58, 0.52, 0.42).normalize();

    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);

    // Inclinação axial do sistema planetário inteiro (anéis e órbitas das luas compartilham o plano equatorial)
    this.systemTilt = new THREE.Group();
    this.systemTilt.rotation.set((rng() - 0.5) * 0.72, rng() * Math.PI * 2, (rng() - 0.5) * 0.65);
    this.object3D.add(this.systemTilt);

    if (this.kind === 'gas-giant') {
      const idx =
        options.variantIndex !== undefined
          ? options.variantIndex % GAS_GIANT_VARIANTS.length
          : Math.floor(rng() * GAS_GIANT_VARIANTS.length);
      const spec = GAS_GIANT_VARIANTS[idx];
      this.variantKey = spec.key;
      this.label = spec.label;
      this.chartColor = spec.chartColor;
      this.radius =
        spec.radiusRange[0] + rng() * (spec.radiusRange[1] - spec.radiusRange[0]);

      this.planetMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uBandA: { value: new THREE.Color(spec.bandA) },
            uBandB: { value: new THREE.Color(spec.bandB) },
            uBandC: { value: new THREE.Color(spec.bandC) },
            uStormColor: { value: new THREE.Color(spec.stormColor) },
            uRimColor: { value: new THREE.Color(spec.rimColor) },
            uSunDir: { value: sunDir },
            uBandFreq: { value: spec.bandFreq + (rng() - 0.5) * 0.8 },
            uStormLat: { value: -0.38 + rng() * 0.68 },
            uStormLon: { value: (rng() - 0.5) * Math.PI * 1.6 },
            uStormRadius: { value: 0.14 + rng() * 0.07 },
            uTime: { value: 0 },
          },
          vertexShader: GAS_GIANT_VERTEX,
          fragmentShader: GAS_GIANT_FRAGMENT,
          fog: false,
        }),
      );

      this.planetMesh = new THREE.Mesh(geos.planetSphere, this.planetMat);
      this.planetMesh.scale.setScalar(this.radius);
      this.systemTilt.add(this.planetMesh);

      // Casca atmosférica Fresnel
      const atmoMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uRimColor: { value: new THREE.Color(spec.rimColor) },
            uSunDir: { value: sunDir },
            uIntensity: { value: 1.25 },
          },
          vertexShader: ATMO_SHELL_VERTEX,
          fragmentShader: ATMO_SHELL_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      const atmoMesh = new THREE.Mesh(geos.atmoSphere, atmoMat);
      atmoMesh.scale.setScalar(this.radius);
      this.systemTilt.add(atmoMesh);

      // Halo distante sutil para presença monumental no horizonte sem ofuscar relíquias
      const glowMat = this._trackMat(
        new THREE.SpriteMaterial({
          map: createRadialGlowTexture(2.4),
          color: new THREE.Color(spec.rimColor),
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      const glow = new THREE.Sprite(glowMat);
      glow.scale.setScalar(this.radius * 3.1);
      this.object3D.add(glow);

      // Sistema de anéis translúcidos com faixas de poeira
      this.hasRings = rng() < spec.hasRingsChance;
      if (this.hasRings) {
        const ringOuterRadius = this.radius * (2.15 + rng() * 0.45);
        this.ringMat = this._trackMat(
          new THREE.ShaderMaterial({
            uniforms: {
              uNoise: { value: noiseTex },
              uRingColorA: { value: new THREE.Color(spec.ringColorA) },
              uRingColorB: { value: new THREE.Color(spec.ringColorB) },
              uPlanetCenter: { value: this.position.clone() },
              uPlanetRadius: { value: this.radius },
              uSunDir: { value: sunDir },
              uInner: { value: (this.radius * 1.26) / ringOuterRadius },
              uOuter: { value: 0.98 },
              uOpacity: { value: 0.68 },
            },
            vertexShader: PLANET_RING_VERTEX,
            fragmentShader: PLANET_RING_FRAGMENT,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending,
            fog: false,
          }),
        );
        const ringMesh = new THREE.Mesh(geos.ringPlane, this.ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        ringMesh.scale.setScalar(ringOuterRadius);
        this.systemTilt.add(ringMesh);
      }

      // Alguns gigantes gasosos também possuem 2 a 3 luas galileanas orbitando além dos anéis
      const moonCount = rng() < 0.75 ? 2 + Math.floor(rng() * 2) : 0;
      if (moonCount > 0) {
        const startOrbit = this.hasRings ? this.radius * 2.75 : this.radius * 1.65;
        this._buildMoons(rng, moonCount, startOrbit, this.radius * 0.55, spec.rimColor);
      }
    } else {
      // Sistema Planetário Rochoso / Gelado acompanhado obrigatoriamente por 2 a 3 luas orbitando
      const idx =
        options.variantIndex !== undefined
          ? options.variantIndex % PLANETARY_SYSTEM_VARIANTS.length
          : Math.floor(rng() * PLANETARY_SYSTEM_VARIANTS.length);
      const spec = PLANETARY_SYSTEM_VARIANTS[idx];
      this.variantKey = spec.key;
      this.label = spec.label;
      this.chartColor = spec.chartColor;
      this.radius =
        spec.radiusRange[0] + rng() * (spec.radiusRange[1] - spec.radiusRange[0]);
      this.hasRings = rng() < 0.22;

      this.planetMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uColorLow: { value: new THREE.Color(spec.colorLow) },
            uColorHigh: { value: new THREE.Color(spec.colorHigh) },
            uIceColor: { value: new THREE.Color(spec.iceColor) },
            uRimColor: { value: new THREE.Color(spec.rimColor) },
            uSunDir: { value: sunDir },
            uIceCap: { value: spec.iceCap },
          },
          vertexShader: GAS_GIANT_VERTEX,
          fragmentShader: ROCKY_PLANET_FRAGMENT,
          fog: false,
        }),
      );

      this.planetMesh = new THREE.Mesh(geos.planetSphere, this.planetMat);
      this.planetMesh.scale.setScalar(this.radius);
      this.systemTilt.add(this.planetMesh);

      const atmoMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uRimColor: { value: new THREE.Color(spec.rimColor) },
            uSunDir: { value: sunDir },
            uIntensity: { value: 1.05 },
          },
          vertexShader: ATMO_SHELL_VERTEX,
          fragmentShader: ATMO_SHELL_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      const atmoMesh = new THREE.Mesh(geos.atmoSphere, atmoMat);
      atmoMesh.scale.setScalar(this.radius);
      this.systemTilt.add(atmoMesh);

      if (this.hasRings) {
        const ringOuterRadius = this.radius * 2.1;
        this.ringMat = this._trackMat(
          new THREE.ShaderMaterial({
            uniforms: {
              uNoise: { value: noiseTex },
              uRingColorA: { value: new THREE.Color(spec.iceColor) },
              uRingColorB: { value: new THREE.Color(spec.colorHigh) },
              uPlanetCenter: { value: this.position.clone() },
              uPlanetRadius: { value: this.radius },
              uSunDir: { value: sunDir },
              uInner: { value: (this.radius * 1.32) / ringOuterRadius },
              uOuter: { value: 0.96 },
              uOpacity: { value: 0.42 },
            },
            vertexShader: PLANET_RING_VERTEX,
            fragmentShader: PLANET_RING_FRAGMENT,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending,
            fog: false,
          }),
        );
        const ringMesh = new THREE.Mesh(geos.ringPlane, this.ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        ringMesh.scale.setScalar(ringOuterRadius);
        this.systemTilt.add(ringMesh);
      }

      const moonCount = 2 + Math.floor(rng() * 2); // 2 ou 3 luas garantidas
      const startOrbit = this.hasRings ? this.radius * 2.45 : this.radius * 1.85;
      this._buildMoons(rng, moonCount, startOrbit, this.radius * 0.85, spec.rimColor);
    }

    this.spinSpeed = 0.022 + rng() * 0.025;
    // Raio de repulsão suave apenas para impedir que a câmera entre dentro da esfera sólida
    this.keepOutRadius = this.radius + 7.5;
  }

  _trackMat(mat) {
    this.ownedMaterials.push(mat);
    return mat;
  }

  _buildMoons(rng, count, firstOrbitRadius, orbitStep, orbitTintHex) {
    const geos = getSharedPlanetGeos();
    const orbitGeo = getSharedOrbitGeo();

    // Todas as luas deste sistema são desenhadas em 1 único InstancedMesh
    const moonMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffffff'),
        roughness: 0.78,
        metalness: 0.08,
        fog: false,
      }),
    );

    this.moonInstancedMesh = new THREE.InstancedMesh(geos.moonSphere, moonMat, count);
    this.moonInstancedMesh.frustumCulled = false;

    const orbitLineMat = this._trackMat(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(orbitTintHex),
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );

    for (let i = 0; i < count; i++) {
      const orbitRadius = firstOrbitRadius + i * orbitStep * (0.85 + rng() * 0.45);
      const moonRadius = Math.max(2.6, this.radius * (0.065 + rng() * 0.075));
      const speed = (0.095 / Math.pow(1 + i * 0.65, 1.15)) * (rng() > 0.18 ? 1 : -1);
      const phase = rng() * Math.PI * 2;
      const inclination = (rng() - 0.5) * 0.22;
      const nodeAngle = rng() * Math.PI * 2;

      const moonColor = new THREE.Color(
        MOON_PALETTE[(i + Math.floor(rng() * MOON_PALETTE.length)) % MOON_PALETTE.length],
      );
      this.moonInstancedMesh.setColorAt(i, moonColor);

      // Anel de órbita visível sutil inclinado conforme o plano orbital da lua
      const orbitPivot = new THREE.Group();
      orbitPivot.rotation.y = nodeAngle;
      orbitPivot.rotation.x = inclination;

      const orbitLine = new THREE.Line(orbitGeo, orbitLineMat);
      orbitLine.scale.setScalar(orbitRadius);
      orbitPivot.add(orbitLine);
      this.systemTilt.add(orbitPivot);

      this.moons.push({
        orbitRadius,
        moonRadius,
        speed,
        phase,
        inclination,
        nodeAngle,
      });
    }

    if (this.moonInstancedMesh.instanceColor) {
      this.moonInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.systemTilt.add(this.moonInstancedMesh);
    this._updateMoonMatrices(0);
  }

  _updateMoonMatrices(elapsed) {
    if (!this.moonInstancedMesh) return;
    for (let i = 0; i < this.moons.length; i++) {
      const m = this.moons[i];
      const angle = m.phase + elapsed * m.speed;
      const xLocal = Math.cos(angle) * m.orbitRadius;
      const zLocal = Math.sin(angle) * m.orbitRadius;

      // Aplica inclinação individual da órbita da lua
      const cosI = Math.cos(m.inclination);
      const sinI = Math.sin(m.inclination);
      const yTilted = -zLocal * sinI;
      const zTilted = zLocal * cosI;

      const cosN = Math.cos(m.nodeAngle);
      const sinN = Math.sin(m.nodeAngle);
      const xFinal = xLocal * cosN + zTilted * sinN;
      const zFinal = -xLocal * sinN + zTilted * cosN;

      this._dummy.position.set(xFinal, yTilted, zFinal);
      this._dummy.rotation.set(0, angle, 0);
      this._dummy.scale.setScalar(m.moonRadius);
      this._dummy.updateMatrix();
      this.moonInstancedMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.moonInstancedMesh.instanceMatrix.needsUpdate = true;
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    if (this.planetMat?.uniforms?.uNoise) this.planetMat.uniforms.uNoise.value = tex;
    if (this.ringMat?.uniforms?.uNoise) this.ringMat.uniforms.uNoise.value = tex;
  }

  update(dt, elapsed) {
    if (this.planetMat?.uniforms?.uTime) {
      this.planetMat.uniforms.uTime.value = elapsed;
    }
    if (this.planetMesh) {
      this.planetMesh.rotation.y += this.spinSpeed * dt;
    }
    this._updateMoonMatrices(elapsed);
  }

  /**
   * Desliza suavemente a sonda para fora da atmosfera densa caso ela tente atravessar
   * o núcleo sólido do planeta, sem causar dano ou desorientação.
   */
  resolveProbeProximity(playerPosition) {
    const dx = playerPosition.x - this.position.x;
    const dy = playerPosition.y - this.position.y;
    const dz = playerPosition.z - this.position.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq >= this.keepOutRadius * this.keepOutRadius || distSq < 0.0001) return false;

    const dist = Math.sqrt(distSq);
    const inv = 1 / dist;
    playerPosition.set(
      this.position.x + dx * inv * this.keepOutRadius,
      this.position.y + dy * inv * this.keepOutRadius,
      this.position.z + dz * inv * this.keepOutRadius,
    );
    return true;
  }

  dispose() {
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
    if (this.moonInstancedMesh) {
      this.moonInstancedMesh.dispose();
      this.moonInstancedMesh = null;
    }
  }
}
