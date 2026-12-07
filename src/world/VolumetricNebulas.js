import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';

// CAMADA A (3) — Monumentos de Nebulosas Volumétricas Navegáveis (escala 300–520 u):
// 1. Pilares da Criação (M16): 3 colunas 3D densas de poeira escura e gás iluminadas nas bordas
//    (rim glow dourado/âmbar/azul-ciano) em camadas cruzadas de planos volumétricos + micro-estrelas
//    protoestelares nascendo nas pontas (EGGs).
// 2. Nebulosa da Tromba do Elefante (IC 1396A): formação alongada e sinuosa de gás escuro com
//    borda brilhante ionizada (avermelhado/cobre e azul profundo) e cavidade/glóbulo brilhante na extremidade.
// 3. Nebulosa da Tarântula (30 Doradus): estrutura filamentosa luminosa e caótica em teia 3D
//    (tons magenta, ciano e branco-azulado) com super-aglomerado estelar brilhante (R136) no centro.

const VOL_PLANE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Shader volumétrico para colunas de poeira escura com borda fotoevaporada brilhante (Pilares da Criação)
const PILLAR_COLUMN_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uDarkDust;
  uniform vec3 uRimGold;
  uniform vec3 uIonCyan;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    // vUv.y: 0 na base difusa -> 1 no topo esculpido do pilar
    vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);

    // Perturbação FBM em múltiplas escalas para bordas gasosas orgânicas
    vec2 uvA = vec2(vUv.x * 1.4 + uSeed, vUv.y * 2.6 - uTime * 0.003);
    vec2 uvB = vec2(vUv.x * 3.1 - uSeed * 0.7, vUv.y * 5.2 + uTime * 0.004);
    float nA = texture2D(uNoise, uvA).r;
    float nB = texture2D(uNoise, uvB).g;
    float warp = (nA - 0.5) * 0.36 + (nB - 0.5) * 0.18;

    // Afunilamento gradual da coluna + cabeça bulbosa no topo (glóbulo evaporativo)
    float headBulge = 0.08 * exp(-pow((p.y - 0.84) / 0.09, 2.0));
    float halfWidth = mix(0.56, 0.24, pow(p.y, 0.85)) + headBulge + warp * 0.42;
    float distEdge = abs(p.x + warp * 0.32);

    // Máscara vertical: base dissolve suavemente na névoa; topo arredondado com plumas
    float topCap = 1.0 - smoothstep(0.84 + nA * 0.1, 0.99, p.y);
    float baseFade = smoothstep(0.0, 0.22, p.y);
    float bodyMask = smoothstep(halfWidth + 0.16, halfWidth - 0.12, distEdge) * topCap * baseFade;

    // Halo ionizado azul-ciano logo fora da parede da coluna (gás fotoevaporando para cima)
    float outerIon = smoothstep(halfWidth + 0.34, halfWidth - 0.02, distEdge) *
                     (1.0 - smoothstep(halfWidth - 0.04, halfWidth - 0.2, distEdge)) *
                     smoothstep(0.18, 0.96, p.y) * smoothstep(1.0, 0.82, p.y);

    // Borda iluminada (rim glow dourado/âmbar intenso nas cristas e no topo da coluna)
    float rimBand = smoothstep(halfWidth - 0.24, halfWidth - 0.02, distEdge) * bodyMask;
    float crestGlow = smoothstep(0.62, 0.92, p.y) * bodyMask * (0.55 + 0.65 * nB);
    float rimLight = clamp(rimBand * (0.75 + 0.55 * nB) + crestGlow * 0.85, 0.0, 1.4);

    // Interior denso de poeira molecular escura com filamentos ocre/ferrugem sutis
    float coreDarkness = smoothstep(halfWidth * 0.85, 0.0, distEdge);
    vec3 col = mix(uDarkDust, uRimGold * 0.48, nA * 0.35 * (1.0 - coreDarkness * 0.65));
    col = mix(col, uRimGold * 1.38, clamp(rimLight, 0.0, 1.0));
    col += uIonCyan * (outerIon * (0.75 + 0.5 * nA) + crestGlow * 0.32);

    // Atenuação suave de proximidade para nunca cegar a câmera quando a sonda atravessa a coluna
    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(6.0, 32.0, camDist);
    // Suaviza planos vistos quase perfeitamente de quina (grazing angle) para esconder geometria planar
    vec3 V = normalize(cameraPosition - vWorldPos);
    float faceFade = smoothstep(0.04, 0.32, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp((bodyMask * 0.82 + outerIon * 0.45) * uOpacity * nearFade * faceFade, 0.0, 0.88);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Shader para a Nebulosa da Tromba do Elefante (coluna sinuosa escura com borda cobre/rubi + fundo azul ionizado + cavidade brilhante)
const ELEPHANT_TRUNK_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uDarkCore;
  uniform vec3 uCopperRim;
  uniform vec3 uDeepBlue;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    // vUv.x: ao longo da tromba (0 = base larga -> 1 = cabeça globular na ponta)
    // vUv.y: transversal (-1 .. 1)
    float s = vUv.x;
    float across = (vUv.y - 0.5) * 2.0;

    // Eixo sinuoso em S característico da Tromba do Elefante
    float spine = sin(s * 4.4 + uSeed) * 0.24 * smoothstep(0.0, 0.85, s)
                + cos(s * 7.5 - uSeed) * 0.07;

    vec2 uvN1 = vec2(s * 2.4 + uSeed, vUv.y * 1.8 + uTime * 0.0025);
    vec2 uvN2 = vec2(s * 5.0 - uTime * 0.003, vUv.y * 3.6 + uSeed);
    float n1 = texture2D(uNoise, uvN1).r;
    float n2 = texture2D(uNoise, uvN2).g;
    float turb = (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.14;

    // Largura: base larga -> pescoço sinuoso -> cabeça circular na ponta (s ~ 0.82)
    float headRadius = 0.14 * exp(-pow((s - 0.82) / 0.085, 2.0));
    float width = mix(0.46, 0.16, smoothstep(0.0, 0.78, s)) + headRadius + turb * 0.28;

    float d = abs(across - spine + turb * 0.22);
    float endCap = smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.85 + n1 * 0.06, 0.97, s));

    float trunkBody = smoothstep(width + 0.12, width - 0.08, d) * endCap;
    float brightRim = smoothstep(width - 0.18, width + 0.01, d) *
                      smoothstep(width + 0.16, width - 0.01, d) * endCap;

    // Mar de emissão azul profundo ao redor da tromba
    float ambientSea = exp(-d * 1.65) * smoothstep(0.0, 0.2, s) * smoothstep(1.0, 0.7, s) * (0.55 + 0.55 * n1);

    // Glóbulo / cavidade estelar brilhante escavada na extremidade da tromba (s ~ 0.82)
    vec2 globVec = vec2((s - 0.82) / 0.075, (across - (sin(0.82 * 4.4 + uSeed) * 0.24)) / 0.16);
    float globDist = length(globVec);
    float globGlow = exp(-globDist * globDist * 2.4);

    vec3 col = uDeepBlue * ambientSea * 0.95;
    col = mix(col, uDarkCore, clamp(trunkBody * 0.92, 0.0, 1.0));
    col += uCopperRim * (brightRim * (1.15 + 0.65 * n2) + trunkBody * n2 * 0.22);
    col += mix(uCopperRim, vec3(1.0, 0.92, 0.8), 0.55) * globGlow * 1.45;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(6.0, 32.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float faceFade = smoothstep(0.04, 0.30, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp((ambientSea * 0.36 + trunkBody * 0.78 + brightRim * 0.55 + globGlow * 0.5) * uOpacity * nearFade * faceFade, 0.0, 0.86);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Shader para a Nebulosa da Tarântula (filamentos caóticos luminosos em teia ridged-FBM: magenta, ciano e branco-azulado)
const TARANTULA_WEB_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uMagenta;
  uniform vec3 uCyan;
  uniform vec3 uHotWhiteBlue;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);

    // Domain warping para criar arcos, bolhas de supernovas e filamentos tipo teia de aranha
    vec2 warpUv = p * 0.65 + vec2(uSeed, uSeed * 0.47);
    float wA = texture2D(uNoise, warpUv + uTime * 0.002).r;
    float wB = texture2D(uNoise, warpUv * 1.7 - uTime * 0.0025 + 0.33).g;
    vec2 q = p + (vec2(wA, wB) - 0.5) * 0.62;

    float f1 = texture2D(uNoise, q * 1.15 + vec2(0.5, 0.5)).r;
    float f2 = texture2D(uNoise, q * 2.45 + vec2(0.21, 0.73)).g;

    // Ridged multifractal: transforma FBM suave em teias e filamentos afiados luminosos
    float ridge1 = 1.0 - abs(f1 * 2.0 - 1.0);
    float ridge2 = 1.0 - abs(f2 * 2.0 - 1.0);
    float web = pow(max(0.0, ridge1), 2.3) * 0.72 + pow(max(0.0, ridge2), 2.8) * 0.55;

    // Raios/pernas filamentosas irradiando assimetricamente do centro
    float legs = 0.55 + 0.45 * sin(angle * 6.0 + wA * 5.2);
    float radialEnvelope = pow(max(0.0, 1.0 - r), 1.32) * smoothstep(0.02, 0.22, r + web * 0.15);
    float centerGlow = exp(-r * 4.2);

    float density = (web * (0.62 + 0.58 * legs) * radialEnvelope) + centerGlow * 0.65;

    vec3 col = mix(uMagenta, uCyan, smoothstep(0.22, 0.78, wB + (r - 0.4) * 0.35));
    col = mix(col, uHotWhiteBlue, clamp(pow(web, 1.8) * 0.75 + centerGlow * 0.85, 0.0, 1.0));
    col *= 1.22;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(6.0, 30.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float faceFade = smoothstep(0.04, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp(density * uOpacity * nearFade * faceFade, 0.0, 0.82);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Pontos estelares dedicados aos berçários estelares (micro-estrelas nas pontas dos Pilares e super-aglomerado da Tarântula)
const NURSERY_STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vColor = aColor;
    vTwinkle = 0.72 + 0.28 * sin(uTime * 1.5 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (320.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const NURSERY_STAR_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor * vTwinkle, tex.a * 0.92);
  }
`;

let sharedNebulaPlane = null;
function getSharedNebulaPlane() {
  if (!sharedNebulaPlane) {
    sharedNebulaPlane = new THREE.PlaneGeometry(1, 1);
  }
  return sharedNebulaPlane;
}

export const NEBULA_MONUMENT_TYPES = ['pillars', 'elephant-trunk', 'tarantula'];

export class VolumetricNebulaMonument {
  /**
   * @param {Function} rng
   * @param {THREE.Vector3} position
   * @param {{ variant?: 'pillars' | 'elephant-trunk' | 'tarantula' }} options
   */
  constructor(rng, position, options = {}) {
    this.position = position.clone();
    this.variant =
      options.variant ||
      NEBULA_MONUMENT_TYPES[Math.floor(rng() * NEBULA_MONUMENT_TYPES.length)];

    this.ownedMaterials = [];
    this.ownedGeometries = [];
    this.shaderMaterials = [];
    this.starMaterial = null;

    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);

    if (this.variant === 'pillars') {
      this.label = 'Pilares da Criação';
      this.chartColor = '#dfb06a';
      this._buildPillarsOfCreation(rng);
    } else if (this.variant === 'elephant-trunk') {
      this.label = 'Tromba do Elefante';
      this.chartColor = '#d96e52';
      this._buildElephantTrunk(rng);
    } else {
      this.label = 'Nebulosa da Tarântula';
      this.chartColor = '#d966c8';
      this._buildTarantulaNebula(rng);
    }
  }

  _trackMat(mat) {
    this.ownedMaterials.push(mat);
    return mat;
  }

  _trackGeo(geo) {
    this.ownedGeometries.push(geo);
    return geo;
  }

  _createStarPoints(starsData) {
    const count = starsData.length;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const s = starsData[i];
      positions[i * 3] = s.x;
      positions[i * 3 + 1] = s.y;
      positions[i * 3 + 2] = s.z;
      sizes[i] = s.size;
      colors[i * 3] = s.color.r;
      colors[i * 3 + 1] = s.color.g;
      colors[i * 3 + 2] = s.color.b;
      phases[i] = s.phase;
    }

    const geo = this._trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starMaterial = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: createRadialGlowTexture(2.3) },
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
        },
        vertexShader: NURSERY_STAR_VERTEX,
        fragmentShader: NURSERY_STAR_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );

    return new THREE.Points(geo, this.starMaterial);
  }

  _buildPillarsOfCreation(rng) {
    const plane = getSharedNebulaPlane();
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const glowTex = createRadialGlowTexture(2.0);

    const root = new THREE.Group();
    root.rotation.set((rng() - 0.5) * 0.45, rng() * Math.PI * 2, (rng() - 0.5) * 0.42);
    this.object3D.add(root);

    // Bruma ionizada azul-ciano de fundo (cavidade H-II da Nebulosa da Águia)
    const backdropMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#277d9e'),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    const backdrop = new THREE.Sprite(backdropMat);
    backdrop.scale.set(460, 420, 1);
    backdrop.position.set(0, 30, -35);
    root.add(backdrop);

    // 3 colunas monumentais escalonadas em altura e profundidade 3D real
    const pillarSpecs = [
      {
        offset: new THREE.Vector3(-82, -135, 18),
        height: 350,
        width: 125,
        leanZ: -0.14,
        leanX: 0.08,
        seed: 0.13,
      },
      {
        offset: new THREE.Vector3(6, -125, -26),
        height: 285,
        width: 104,
        leanZ: -0.09,
        leanX: -0.06,
        seed: 0.47,
      },
      {
        offset: new THREE.Vector3(88, -118, 28),
        height: 225,
        width: 90,
        leanZ: -0.18,
        leanX: 0.05,
        seed: 0.81,
      },
    ];

    const newbornStars = [];
    const goldStar = new THREE.Color('#ffe5a8').multiplyScalar(1.45);
    const cyanStar = new THREE.Color('#9ef0ff').multiplyScalar(1.4);
    const roseStar = new THREE.Color('#ffc4a3').multiplyScalar(1.3);

    for (const p of pillarSpecs) {
      const colGroup = new THREE.Group();
      colGroup.position.copy(p.offset);
      colGroup.rotation.set(p.leanX, rng() * 0.5, p.leanZ);

      const mat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uDarkDust: { value: new THREE.Color('#130c09') },
            uRimGold: { value: new THREE.Color('#e6a84c') },
            uIonCyan: { value: new THREE.Color('#42c8e0') },
            uSeed: { value: p.seed + rng() * 0.1 },
            uOpacity: { value: 0.76 },
            uTime: { value: 0 },
          },
          vertexShader: VOL_PLANE_VERTEX,
          fragmentShader: PILLAR_COLUMN_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
          fog: false,
        }),
      );
      this.shaderMaterials.push(mat);

      // 3 planos cruzados a 60° (estrela volumétrica 3D) para volume real de qualquer ângulo de voo
      for (let k = 0; k < 3; k++) {
        const slice = new THREE.Mesh(plane, mat);
        slice.position.y = p.height * 0.5;
        slice.rotation.y = (k / 3) * Math.PI;
        slice.scale.set(p.width * (k === 0 ? 1.0 : 0.92), p.height, 1);
        colGroup.add(slice);
      }

      // Halo âmbar/ciano suave na crista superior da coluna
      const tipGlowMat = this._trackMat(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: new THREE.Color('#f2ba68'),
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      const tipGlow = new THREE.Sprite(tipGlowMat);
      tipGlow.position.set(0, p.height * 0.86, 0);
      tipGlow.scale.setScalar(p.width * 1.15);
      colGroup.add(tipGlow);

      root.add(colGroup);

      // Micro-estrelas nascendo nas pontas (EGGs / protoestrelas emergindo da poeira)
      const tipLocal = new THREE.Vector3(0, p.height * 0.86, 0);
      tipLocal.applyEuler(colGroup.rotation).add(p.offset);

      const starCount = 16;
      for (let s = 0; s < starCount; s++) {
        const spread = p.width * 0.24;
        const pick = s % 3 === 0 ? cyanStar : s % 3 === 1 ? goldStar : roseStar;
        newbornStars.push({
          x: tipLocal.x + (rng() - 0.5) * spread,
          y: tipLocal.y + (rng() - 0.35) * (p.height * 0.16),
          z: tipLocal.z + (rng() - 0.5) * spread,
          size: 2.2 + rng() * 3.8,
          color: pick,
          phase: rng() * Math.PI * 2,
        });
      }
    }

    root.add(this._createStarPoints(newbornStars));
  }

  _buildElephantTrunk(rng) {
    const plane = getSharedNebulaPlane();
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const glowTex = createRadialGlowTexture(2.1);

    const root = new THREE.Group();
    root.rotation.set((rng() - 0.5) * 0.65, rng() * Math.PI * 2, (rng() - 0.5) * 0.55);
    this.object3D.add(root);

    const length = 430;
    const width = 185;
    const seed = 0.25 + rng() * 1.5;

    // Cavidade azul profunda ionizada de fundo
    const blueSeaMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#1c4e8c'),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    const blueSea = new THREE.Sprite(blueSeaMat);
    blueSea.scale.set(480, 320, 1);
    root.add(blueSea);

    const mat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uNoise: { value: noiseTex },
          uDarkCore: { value: new THREE.Color('#11090a') },
          uCopperRim: { value: new THREE.Color('#e0683f') },
          uDeepBlue: { value: new THREE.Color('#2462a8') },
          uSeed: { value: seed },
          uOpacity: { value: 0.8 },
          uTime: { value: 0 },
        },
        vertexShader: VOL_PLANE_VERTEX,
        fragmentShader: ELEPHANT_TRUNK_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        fog: false,
      }),
    );
    this.shaderMaterials.push(mat);

    // 3 camadas longitudinais cruzadas ao redor do eixo X + leve deslocamento para profundidade 3D
    for (let k = 0; k < 3; k++) {
      const slice = new THREE.Mesh(plane, mat);
      slice.rotation.x = (k / 3) * Math.PI;
      slice.position.z = (k - 1) * 8;
      slice.scale.set(length, width * (k === 1 ? 0.92 : 1.0), 1);
      root.add(slice);
    }

    // Glóbulo brilhante na extremidade da tromba (s ~ 0.82 -> x ~ +0.32 * length)
    const headX = (0.82 - 0.5) * length;
    const headY = Math.sin(0.82 * 4.4 + seed) * 0.24 * (width * 0.5);

    const globuleGlowMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#ff9d66').multiplyScalar(1.2),
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    const globuleGlow = new THREE.Sprite(globuleGlowMat);
    globuleGlow.position.set(headX, headY, 0);
    globuleGlow.scale.setScalar(78);
    root.add(globuleGlow);

    // Estrelas jovens dentro da cavidade do glóbulo na extremidade
    const stars = [];
    const copperStar = new THREE.Color('#ffd0a6').multiplyScalar(1.5);
    const blueYoung = new THREE.Color('#a8dcff').multiplyScalar(1.45);
    for (let i = 0; i < 22; i++) {
      const r = Math.pow(rng(), 1.5) * 26;
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(2 * rng() - 1);
      stars.push({
        x: headX + r * Math.sin(ph) * Math.cos(th),
        y: headY + r * Math.sin(ph) * Math.sin(th),
        z: r * Math.cos(ph),
        size: i < 3 ? 4.8 + rng() * 2.5 : 2.0 + rng() * 2.8,
        color: i % 2 === 0 ? copperStar : blueYoung,
        phase: rng() * Math.PI * 2,
      });
    }
    root.add(this._createStarPoints(stars));
  }

  _buildTarantulaNebula(rng) {
    const plane = getSharedNebulaPlane();
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const glowTex = createRadialGlowTexture(2.2);

    const root = new THREE.Group();
    root.rotation.set(rng() * Math.PI, rng() * Math.PI * 2, rng() * Math.PI);
    this.object3D.add(root);

    const span = 420;

    // 5 planos volumétricos inclinados em ângulos poliédricos diferentes formando uma teia 3D real
    const orientations = [
      new THREE.Euler(0, 0, 0),
      new THREE.Euler(0, Math.PI / 3, 0.35),
      new THREE.Euler(0, (2 * Math.PI) / 3, -0.35),
      new THREE.Euler(Math.PI / 2.3, 0.25, 0.4),
      new THREE.Euler(-Math.PI / 2.6, -0.45, -0.2),
    ];

    orientations.forEach((euler, idx) => {
      const mat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uMagenta: { value: new THREE.Color('#d946a8') },
            uCyan: { value: new THREE.Color('#3ad8e6') },
            uHotWhiteBlue: { value: new THREE.Color('#dff2ff') },
            uSeed: { value: 0.19 * (idx + 1) + rng() * 0.2 },
            uOpacity: { value: 0.42 },
            uTime: { value: 0 },
          },
          vertexShader: VOL_PLANE_VERTEX,
          fragmentShader: TARANTULA_WEB_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      this.shaderMaterials.push(mat);

      const webPlane = new THREE.Mesh(plane, mat);
      webPlane.rotation.copy(euler);
      webPlane.scale.setScalar(span * (0.86 + (idx % 3) * 0.09));
      root.add(webPlane);
    });

    // Halo central intenso do super-aglomerado estelar (estilo R136)
    const coreGlowMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#cbeaff').multiplyScalar(1.35),
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    const coreGlow = new THREE.Sprite(coreGlowMat);
    coreGlow.scale.setScalar(135);
    root.add(coreGlow);

    // Super-aglomerado estelar brilhante no coração da Tarântula (85 estrelas O/B azuis, brancas e magenta)
    const clusterStars = [];
    const superBlue = new THREE.Color('#b8e4ff').multiplyScalar(1.7);
    const pureWhite = new THREE.Color('#f4faff').multiplyScalar(1.85);
    const magentaKnot = new THREE.Color('#ff9be2').multiplyScalar(1.35);

    for (let i = 0; i < 85; i++) {
      // Concentração forte no centro (núcleo R136) + estrelas espalhadas nos filamentos
      const r = Math.pow(rng(), 2.3) * (span * 0.36);
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(2 * rng() - 1);
      const col = i < 18 ? pureWhite : i % 4 === 0 ? magentaKnot : superBlue;
      clusterStars.push({
        x: r * Math.sin(ph) * Math.cos(th),
        y: r * Math.sin(ph) * Math.sin(th),
        z: r * Math.cos(ph),
        size: i < 12 ? 4.5 + rng() * 3.5 : 1.8 + rng() * 3.0,
        color: col,
        phase: rng() * Math.PI * 2,
      });
    }
    root.add(this._createStarPoints(clusterStars));
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    for (const m of this.shaderMaterials) {
      if (m.uniforms.uNoise) m.uniforms.uNoise.value = tex;
    }
  }

  onResize(pixelRatio) {
    if (this.starMaterial) {
      this.starMaterial.uniforms.uPixelRatio.value = pixelRatio;
    }
  }

  update(elapsed) {
    for (const m of this.shaderMaterials) {
      if (m.uniforms.uTime) m.uniforms.uTime.value = elapsed;
    }
    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = elapsed;
    }
  }

  dispose() {
    for (const m of this.ownedMaterials) {
      m.dispose();
    }
    this.ownedMaterials.length = 0;
    for (const g of this.ownedGeometries) {
      g.dispose();
    }
    this.ownedGeometries.length = 0;
  }
}
