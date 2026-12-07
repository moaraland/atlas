import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';

// CAMADA B — Fundo Profundo Intergaláctico (com paralaxe sutil por setor):
// - Galáxia de Andrômeda (M31) em grande destaque inclinada, núcleo dourado,
//   braços azulados com faixas de poeira escura e 2 galáxias satélites (M32 / M110).
// - Galáxias Espirais adicionais (multi-braços, grand-design).
// - Diversidade de Galáxias Não-Espirais:
//   * Elípticas (E0..E5): halos ovais/esféricos suaves sem braços, núcleo dourado/pêssego/lilás.
//   * Lenticulares (S0 / edge-on): discos inclinados ou vistos de perfil com bojo quente e faixa escura de poeira.
//   * Irregulares (estilo Nuvens de Magalhães): nuvens estelares assimétricas com bolsões azulados e rosados H-II.

const PLANE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Shader para galáxias espirais e Andrômeda (com faixas de poeira escura absorventes reais)
const SPIRAL_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uCoreColor;
  uniform vec3 uArmColor;
  uniform vec3 uOuterColor;
  uniform vec3 uDustColor;
  uniform float uArms;
  uniform float uTwist;
  uniform float uDustStrength;
  uniform float uBulgeSharpness;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float theta = atan(p.y, p.x) - uTime * 0.0025;

    // Bulbo galáctico central dourado/quente e concentrado
    float bulge = exp(-r * uBulgeSharpness);
    float innerCore = exp(-r * (uBulgeSharpness * 2.6));

    // Ondas de densidade em espiral logarítmica + perturbação FBM orgânica
    float logR = log(max(0.03, r));
    vec2 nUv1 = p * 0.44 + 0.5;
    vec2 nUv2 = vec2(fract(theta / 6.2831853 + r * 0.65), r * 0.9);
    float fbmA = texture2D(uNoise, nUv1).r;
    float fbmB = texture2D(uNoise, nUv2).g;

    float phase = theta * uArms - logR * uTwist + (fbmA - 0.5) * 2.0;
    float armWave = pow(max(0.0001, 0.5 + 0.5 * cos(phase)), 2.45);
    float spurWave = pow(max(0.0001, 0.5 + 0.5 * cos(phase * 2.0 + 1.15)), 3.3) * 0.36;

    // Faixas sutis de poeira escura na borda côncava interna dos braços espirais
    float dustRidge = pow(max(0.0, 0.5 + 0.5 * cos(phase + 0.85)), 3.2);
    float dustMask = dustRidge * smoothstep(0.08, 0.25, r) * smoothstep(0.92, 0.35, r) * (0.45 + 0.75 * fbmB);
    float dustAtten = 1.0 - clamp(dustMask * uDustStrength, 0.0, 0.78);

    float discEnvelope = smoothstep(0.02, 0.16, r) * pow(max(0.0001, 1.0 - r), 1.48);
    float armDensity = (armWave + spurWave) * discEnvelope;

    vec3 armCol = mix(uArmColor, uOuterColor, smoothstep(0.18, 0.88, r));
    vec3 col = armCol * armDensity * 1.18 * dustAtten;
    col += mix(col, uDustColor, clamp(dustMask * uDustStrength * 0.55, 0.0, 0.55)) * 0.18;
    col += uCoreColor * (bulge * 1.35 + innerCore * 0.75);

    // Halo difuso suave unindo o disco
    float softHalo = exp(-r * 2.9) * 0.24 * (0.68 + 0.32 * fbmA) * (0.65 + 0.35 * dustAtten);
    col += mix(uCoreColor, uArmColor, 0.58) * softHalo;

    float alpha = clamp((bulge * 0.95 + armDensity * 0.82 + softHalo) * uOpacity, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Shader para Galáxias Elípticas (perfil suave de Sérsic / de Vaucouleurs, sem braços)
const ELLIPTICAL_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uCoreColor;
  uniform vec3 uHaloColor;
  uniform float uAxisRatio;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    p.y /= max(0.35, uAxisRatio);
    float r = length(p);
    if (r > 1.0) discard;

    float grain = texture2D(uNoise, vUv * 2.2).r;
    // Queda suave de luminosidade do núcleo brilhante até o halo oval difuso
    float core = exp(-pow(r * 3.4, 0.78));
    float nucleus = exp(-r * 11.5);
    float outerHalo = pow(max(0.0, 1.0 - r), 2.35) * 0.42 * (0.88 + 0.16 * grain);

    vec3 col = uCoreColor * (nucleus * 1.45 + core * 0.92) + uHaloColor * (core * 0.45 + outerHalo);
    float alpha = clamp((nucleus * 0.85 + core * 0.75 + outerHalo) * uOpacity, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Shader para Galáxias Lenticulares / Edge-on (bojo quente + disco fino + faixa escura de poeira cortando o plano)
const LENTICULAR_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uBulgeColor;
  uniform vec3 uDiscColor;
  uniform vec3 uDustColor;
  uniform float uDiscThickness;
  uniform float uDustLaneWidth;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    if (length(p) > 1.0) discard;

    float fbm = texture2D(uNoise, vec2(p.x * 1.4 + 0.5, p.y * 3.5 + 0.5)).r;
    float fbmFine = texture2D(uNoise, vec2(p.x * 3.2 + 0.2, p.y * 6.0 + 0.5)).g;

    // Disco lenticular alongado visto de perfil ou muito inclinado
    float radialX = abs(p.x);
    float discScaleY = abs(p.y) / max(0.04, uDiscThickness * (1.05 - radialX * 0.42));
    float disc = exp(-discScaleY * 2.15) * pow(max(0.0, 1.0 - radialX), 1.35);

    // Bojo esferoidal central quente
    vec2 bulgeP = vec2(p.x * 2.35, p.y * 3.1);
    float rBulge = length(bulgeP);
    float bulge = exp(-rBulge * 2.65) + exp(-rBulge * 7.5) * 0.75;

    // Faixa escura de poeira cortando equatorialmente o disco e a frente do bojo
    float laneOffset = (fbm - 0.5) * 0.018;
    float laneDist = abs(p.y - laneOffset) / max(0.008, uDustLaneWidth);
    float dustBand = exp(-laneDist * laneDist * 2.2) * smoothstep(0.96, 0.12, radialX) * (0.68 + 0.42 * fbmFine);
    float absorption = 1.0 - clamp(dustBand * 0.88, 0.0, 0.86);

    vec3 lit = uDiscColor * disc * 1.05 + uBulgeColor * bulge * 1.28;
    vec3 col = mix(uDustColor * 0.25, lit, absorption);
    // Leve brilho difuso acima/abaixo da faixa de poeira
    col += uBulgeColor * exp(-rBulge * 1.6) * 0.14;

    // Usa NormalBlending-friendly alpha para que a faixa de poeira também apareça escura contra o bojo
    float lumAlpha = clamp((disc * 0.85 + bulge * 0.92) * uOpacity, 0.0, 1.0);
    float alpha = lumAlpha * (0.35 + 0.65 * absorption);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Shader para Galáxias Irregulares (estilo Grande e Pequena Nuvem de Magalhães: barra assimétrica + bolsões H-II rosados e azuis)
const IRREGULAR_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uStarCloudColor;
  uniform vec3 uYoungBlueColor;
  uniform vec3 uHiiPinkColor;
  uniform float uSeedOffset;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Domain-warping orgânico assimétrico para quebrar qualquer simetria circular
    vec2 uvBase = vUv * 1.35 + vec2(uSeedOffset, uSeedOffset * 0.63);
    float w1 = texture2D(uNoise, uvBase * 0.85).r;
    float w2 = texture2D(uNoise, uvBase * 0.85 + vec2(0.37, 0.21)).g;
    vec2 warped = p + (vec2(w1, w2) - 0.5) * 0.68;

    // Corpo estelar difuso + barra descentrada estilo LMC
    vec2 barP = vec2(warped.x * 0.95 + 0.12, warped.y * 1.65 - 0.08);
    float barBody = exp(-length(barP) * 2.15);

    float clumpyA = texture2D(uNoise, warped * 0.85 + vec2(0.5 + uSeedOffset, 0.3)).r;
    float clumpyB = texture2D(uNoise, warped * 1.85 + vec2(0.2, 0.7 - uSeedOffset)).g;

    float radialMask = pow(max(0.0, 1.0 - r), 1.45);
    float cloud = smoothstep(0.24, 0.84, clumpyA * 0.68 + clumpyB * 0.42) * radialMask;
    float bluePockets = pow(max(0.0, clumpyB - 0.35) * 1.5, 2.0) * radialMask;
    float pinkNebulae = pow(max(0.0, clumpyA * clumpyB - 0.22) * 2.1, 2.4) * radialMask;

    vec3 col = uStarCloudColor * (barBody * 0.72 + cloud * 0.78);
    col += uYoungBlueColor * bluePockets * 1.25;
    col += uHiiPinkColor * pinkNebulae * 1.55;

    float alpha = clamp((barBody * 0.55 + cloud * 0.75 + bluePockets * 0.45 + pinkNebulae * 0.5) * uOpacity, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const KNOT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (380.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const KNOT_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor, tex.a * 0.8);
  }
`;

// Catálogo intergaláctico completo (distâncias 1450..2100 u, bem dentro de CAMERA.far = 4400)
const GALAXY_CATALOG = [
  // === 1. GALÁXIA DE ANDRÔMEDA (M31) + 2 SATÉLITES (M32 e M110) ===
  {
    id: 'andromeda-m31',
    type: 'spiral',
    dir: new THREE.Vector3(-0.56, 0.34, -0.75),
    distance: 1520,
    radius: 430,
    arms: 2.0,
    twist: 4.9,
    dustStrength: 0.92,
    bulgeSharpness: 5.4,
    tiltX: 1.08, // inclinada ~62°, revelando anéis de poeira e braços extensos
    tiltY: 0.34,
    tiltZ: -0.42,
    coreColor: '#ffe0a3',
    armColor: '#76aeff',
    outerColor: '#4c6fc9',
    dustColor: '#1b111c',
    opacity: 0.78,
    bulgeScale: 0.38,
    starCount: 440,
  },
  {
    // Satélite M32: elíptica anã compacta dourada-pêssego próxima ao disco sul de M31
    id: 'andromeda-sat-m32',
    type: 'elliptical',
    dir: new THREE.Vector3(-0.51, 0.27, -0.78),
    distance: 1490,
    radius: 44,
    axisRatio: 0.86,
    tiltX: 0.4,
    tiltY: 0.2,
    tiltZ: 0.15,
    coreColor: '#ffe7be',
    haloColor: '#d9b58a',
    opacity: 0.74,
    bulgeScale: 0.48,
    starCount: 38,
  },
  {
    // Satélite M110: elíptica anã alongada pálida do lado oposto de M31
    id: 'andromeda-sat-m110',
    type: 'elliptical',
    dir: new THREE.Vector3(-0.63, 0.43, -0.70),
    distance: 1555,
    radius: 64,
    axisRatio: 0.56,
    tiltX: 0.55,
    tiltY: -0.35,
    tiltZ: -0.68,
    coreColor: '#f6e2cb',
    haloColor: '#9fb4dc',
    opacity: 0.62,
    bulgeScale: 0.38,
    starCount: 46,
  },

  // === 2. ESPIRAIS ADICIONAIS ===
  {
    id: 'spiral-triangulum',
    type: 'spiral',
    dir: new THREE.Vector3(0.28, 0.64, 0.71),
    distance: 1760,
    radius: 215,
    arms: 3.0,
    twist: 4.5,
    dustStrength: 0.55,
    bulgeSharpness: 6.4,
    tiltX: 0.68,
    tiltY: 1.02,
    tiltZ: 0.25,
    coreColor: '#f2deff',
    armColor: '#8d7dff',
    outerColor: '#486ebd',
    dustColor: '#1a1228',
    opacity: 0.56,
    bulgeScale: 0.34,
    starCount: 190,
  },
  {
    id: 'spiral-cyan-grand',
    type: 'spiral',
    dir: new THREE.Vector3(-0.34, -0.62, 0.70),
    distance: 1860,
    radius: 185,
    arms: 2.0,
    twist: 3.9,
    dustStrength: 0.62,
    bulgeSharpness: 6.0,
    tiltX: 0.92,
    tiltY: -0.82,
    tiltZ: -0.48,
    coreColor: '#ffd9ad',
    armColor: '#66c4e6',
    outerColor: '#475bb0',
    dustColor: '#141926',
    opacity: 0.52,
    bulgeScale: 0.35,
    starCount: 150,
  },

  // === 3. GALÁXIAS ELÍPTICAS (halos ovais/esféricos sem braços) ===
  {
    // Elíptica gigante dourada/pêssego (estilo M87)
    id: 'elliptical-giant-gold',
    type: 'elliptical',
    dir: new THREE.Vector3(0.68, 0.42, -0.60),
    distance: 1740,
    radius: 210,
    axisRatio: 0.74,
    tiltX: 0.32,
    tiltY: -0.64,
    tiltZ: 0.38,
    coreColor: '#ffe3b8',
    haloColor: '#d99e73',
    opacity: 0.64,
    bulgeScale: 0.52,
    starCount: 120,
  },
  {
    // Elíptica suave lilás/pêssego alongada
    id: 'elliptical-lilac',
    type: 'elliptical',
    dir: new THREE.Vector3(-0.82, 0.12, 0.56),
    distance: 1890,
    radius: 165,
    axisRatio: 0.58,
    tiltX: -0.44,
    tiltY: 0.85,
    tiltZ: -0.52,
    coreColor: '#f8d9ff',
    haloColor: '#a688d9',
    opacity: 0.56,
    bulgeScale: 0.46,
    starCount: 90,
  },

  // === 4. GALÁXIAS LENTICULARES (discos de perfil/inclinados com bojo quente e faixa de poeira) ===
  {
    // Lenticular estilo Sombrero (M104): bojo quente proeminente + faixa escura nítida
    id: 'lenticular-sombrero',
    type: 'lenticular',
    dir: new THREE.Vector3(0.81, -0.22, -0.54),
    distance: 1620,
    radius: 250,
    discThickness: 0.16,
    dustLaneWidth: 0.036,
    tiltX: 0.18,
    tiltY: -0.95,
    tiltZ: 0.28,
    bulgeColor: '#ffe4b8',
    discColor: '#9ec2f2',
    dustColor: '#140d14',
    opacity: 0.74,
    bulgeScale: 0.42,
    starCount: 130,
  },
  {
    // Lenticular fuso edge-on (estilo NGC 5866)
    id: 'lenticular-spindle',
    type: 'lenticular',
    dir: new THREE.Vector3(0.14, -0.78, -0.61),
    distance: 1820,
    radius: 195,
    discThickness: 0.11,
    dustLaneWidth: 0.026,
    tiltX: 0.62,
    tiltY: 0.15,
    tiltZ: -0.74,
    bulgeColor: '#ffd6b0',
    discColor: '#b8ccf0',
    dustColor: '#120f1a',
    opacity: 0.66,
    bulgeScale: 0.36,
    starCount: 95,
  },

  // === 5. GALÁXIAS IRREGULARES (estilo Nuvens de Magalhães: assimétricas com bolsões azuis e rosados) ===
  {
    // Grande Nuvem Irregular (estilo LMC)
    id: 'irregular-magellanic-major',
    type: 'irregular',
    dir: new THREE.Vector3(0.58, -0.38, 0.72),
    distance: 1560,
    radius: 290,
    seedOffset: 0.17,
    tiltX: -0.45,
    tiltY: 0.68,
    tiltZ: 0.22,
    starCloudColor: '#b7cdf2',
    youngBlueColor: '#67b7ff',
    hiiPinkColor: '#e874a8',
    opacity: 0.58,
    bulgeScale: 0.0,
    starCount: 220,
  },
  {
    // Pequena Nuvem Irregular companheira (estilo SMC)
    id: 'irregular-magellanic-minor',
    type: 'irregular',
    dir: new THREE.Vector3(0.42, -0.53, 0.74),
    distance: 1640,
    radius: 165,
    seedOffset: 0.61,
    tiltX: -0.62,
    tiltY: 0.52,
    tiltZ: -0.4,
    starCloudColor: '#aebfe8',
    youngBlueColor: '#5ec8f2',
    hiiPinkColor: '#df7bb8',
    opacity: 0.5,
    bulgeScale: 0.0,
    starCount: 130,
  },
];

export { GALAXY_CATALOG };

export class SpiralGalaxies {
  constructor(scene, seed = 108) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.materials = [];
    this.timeMaterials = [];
    this.sharedPlane = new THREE.PlaneGeometry(2, 2);

    const rng = mulberry32(seed);
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const glowTex = createRadialGlowTexture(2.3);

    const totalStars = GALAXY_CATALOG.reduce((acc, g) => acc + g.starCount, 0);
    const starPositions = new Float32Array(totalStars * 3);
    const starSizes = new Float32Array(totalStars);
    const starColors = new Float32Array(totalStars * 3);
    let starCursor = 0;

    const tmpVec = new THREE.Vector3();

    for (const spec of GALAXY_CATALOG) {
      const center = spec.dir.clone().normalize().multiplyScalar(spec.distance);
      let mat;
      let quat;

      if (spec.type === 'spiral') {
        mat = new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uCoreColor: { value: new THREE.Color(spec.coreColor) },
            uArmColor: { value: new THREE.Color(spec.armColor) },
            uOuterColor: { value: new THREE.Color(spec.outerColor) },
            uDustColor: { value: new THREE.Color(spec.dustColor || '#18101c') },
            uArms: { value: spec.arms },
            uTwist: { value: spec.twist },
            uDustStrength: { value: spec.dustStrength ?? 0.6 },
            uBulgeSharpness: { value: spec.bulgeSharpness ?? 6.0 },
            uOpacity: { value: spec.opacity },
            uTime: { value: 0 },
          },
          vertexShader: PLANE_VERTEX,
          fragmentShader: SPIRAL_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        });
        this.timeMaterials.push(mat);
        quat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(spec.tiltX, spec.tiltY, spec.tiltZ, 'XYZ'),
        );
      } else if (spec.type === 'elliptical') {
        mat = new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uCoreColor: { value: new THREE.Color(spec.coreColor) },
            uHaloColor: { value: new THREE.Color(spec.haloColor) },
            uAxisRatio: { value: spec.axisRatio ?? 0.72 },
            uOpacity: { value: spec.opacity },
          },
          vertexShader: PLANE_VERTEX,
          fragmentShader: ELLIPTICAL_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        });
        // Orienta de frente para a origem (domo celeste) com rotação própria no eixo Z
        const dummy = new THREE.Object3D();
        dummy.position.copy(center);
        dummy.lookAt(0, 0, 0);
        dummy.rotateZ(spec.tiltZ || 0);
        quat = dummy.quaternion.clone();
      } else if (spec.type === 'lenticular') {
        mat = new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uBulgeColor: { value: new THREE.Color(spec.bulgeColor) },
            uDiscColor: { value: new THREE.Color(spec.discColor) },
            uDustColor: { value: new THREE.Color(spec.dustColor || '#120d14') },
            uDiscThickness: { value: spec.discThickness ?? 0.14 },
            uDustLaneWidth: { value: spec.dustLaneWidth ?? 0.03 },
            uOpacity: { value: spec.opacity },
          },
          vertexShader: PLANE_VERTEX,
          fragmentShader: LENTICULAR_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
          fog: false,
        });
        const dummy = new THREE.Object3D();
        dummy.position.copy(center);
        dummy.lookAt(0, 0, 0);
        dummy.rotateZ(spec.tiltZ || 0);
        dummy.rotateX(spec.tiltX * 0.25);
        quat = dummy.quaternion.clone();
      } else {
        // irregular
        mat = new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uStarCloudColor: { value: new THREE.Color(spec.starCloudColor) },
            uYoungBlueColor: { value: new THREE.Color(spec.youngBlueColor) },
            uHiiPinkColor: { value: new THREE.Color(spec.hiiPinkColor) },
            uSeedOffset: { value: spec.seedOffset ?? 0.23 },
            uOpacity: { value: spec.opacity },
          },
          vertexShader: PLANE_VERTEX,
          fragmentShader: IRREGULAR_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        });
        const dummy = new THREE.Object3D();
        dummy.position.copy(center);
        dummy.lookAt(0, 0, 0);
        dummy.rotateZ(spec.tiltZ || 0);
        quat = dummy.quaternion.clone();
      }

      this.materials.push(mat);

      const mesh = new THREE.Mesh(this.sharedPlane, mat);
      mesh.position.copy(center);
      mesh.quaternion.copy(quat);
      mesh.scale.setScalar(spec.radius);
      mesh.frustumCulled = true;
      this.group.add(mesh);

      // Núcleo luminoso 3D suave para espirais, elípticas e lenticulares
      if ((spec.bulgeScale ?? 0.35) > 0) {
        const bulgeHex = spec.coreColor || spec.bulgeColor || '#ffe3b3';
        const bulgeSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color: new THREE.Color(bulgeHex).multiplyScalar(
              spec.id === 'andromeda-m31' ? 1.35 : 1.12,
            ),
            transparent: true,
            opacity: spec.opacity * (spec.type === 'lenticular' ? 0.42 : 0.55),
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false,
          }),
        );
        bulgeSprite.position.copy(center);
        bulgeSprite.scale.setScalar(spec.radius * (spec.bulgeScale ?? 0.38));
        this.group.add(bulgeSprite);
      }

      // Aglomerados estelares e regiões H-II embutidos num único BufferGeometry global
      starCursor = this._populateGalaxyStars(
        spec,
        rng,
        quat,
        center,
        tmpVec,
        starPositions,
        starSizes,
        starColors,
        starCursor,
      );
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.computeBoundingSphere();

    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: glowTex },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
      },
      vertexShader: KNOT_VERTEX,
      fragmentShader: KNOT_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.starPoints);
    scene.add(this.group);

    this._parallaxOffset = new THREE.Vector3();
    this._onResize = () => {
      this.starMat.uniforms.uPixelRatio.value = Math.min(
        window.devicePixelRatio,
        RENDER.maxPixelRatio,
      );
    };
    window.addEventListener('resize', this._onResize);
  }

  _populateGalaxyStars(
    spec,
    rng,
    quat,
    center,
    tmpVec,
    starPositions,
    starSizes,
    starColors,
    cursor,
  ) {
    let starCursor = cursor;

    if (spec.type === 'spiral') {
      const coreCol = new THREE.Color(spec.coreColor);
      const armCol = new THREE.Color(spec.armColor);
      const outerCol = new THREE.Color(spec.outerColor);
      const hiiPink = new THREE.Color('#f08cc0');

      for (let i = 0; i < spec.starCount; i++) {
        const u = Math.pow(rng(), 1.3);
        const rNorm = 0.04 + u * 0.9;
        const armIndex = Math.floor(rng() * spec.arms);
        const armBaseAngle = (armIndex / spec.arms) * Math.PI * 2;
        const spread = (rng() - 0.5) * (0.38 + rNorm * 0.42);
        const theta = armBaseAngle + (Math.log(max001(rNorm)) * spec.twist) / spec.arms + spread;

        const lx = Math.cos(theta) * rNorm * spec.radius;
        const ly = Math.sin(theta) * rNorm * spec.radius;
        const lz = (rng() - 0.5) * spec.radius * 0.05 * (1.2 - rNorm);

        tmpVec.set(lx, ly, lz).applyQuaternion(quat).add(center);
        const idx3 = starCursor * 3;
        starPositions[idx3] = tmpVec.x;
        starPositions[idx3 + 1] = tmpVec.y;
        starPositions[idx3 + 2] = tmpVec.z;

        const isHii = rNorm > 0.25 && rng() < 0.14;
        starSizes[starCursor] =
          (1.2 + rng() * (isHii ? 2.6 : 1.9)) * (spec.id === 'andromeda-m31' ? 1.25 : 1.0);

        let c;
        if (isHii) {
          c = hiiPink.clone().lerp(armCol, 0.35);
        } else if (rNorm < 0.24) {
          c = coreCol.clone().lerp(armCol, rNorm / 0.24);
        } else {
          c = armCol.clone().lerp(outerCol, (rNorm - 0.24) / 0.76);
        }
        const boost = 0.7 + rng() * 0.65;
        starColors[idx3] = c.r * boost;
        starColors[idx3 + 1] = c.g * boost;
        starColors[idx3 + 2] = c.b * boost;
        starCursor++;
      }
    } else if (spec.type === 'elliptical') {
      const coreCol = new THREE.Color(spec.coreColor);
      const haloCol = new THREE.Color(spec.haloColor);
      const ratio = spec.axisRatio ?? 0.72;

      for (let i = 0; i < spec.starCount; i++) {
        // Aglomerados globulares no halo oval suave
        const rNorm = Math.pow(rng(), 1.85) * 0.86;
        const ang = rng() * Math.PI * 2;
        const lx = Math.cos(ang) * rNorm * spec.radius;
        const ly = Math.sin(ang) * rNorm * spec.radius * ratio;
        const lz = (rng() - 0.5) * spec.radius * 0.18 * (1.0 - rNorm * 0.5);

        tmpVec.set(lx, ly, lz).applyQuaternion(quat).add(center);
        const idx3 = starCursor * 3;
        starPositions[idx3] = tmpVec.x;
        starPositions[idx3 + 1] = tmpVec.y;
        starPositions[idx3 + 2] = tmpVec.z;
        starSizes[starCursor] = 1.0 + rng() * 1.5;

        const c = coreCol.clone().lerp(haloCol, Math.min(1, rNorm * 1.25));
        const boost = 0.6 + rng() * 0.55;
        starColors[idx3] = c.r * boost;
        starColors[idx3 + 1] = c.g * boost;
        starColors[idx3 + 2] = c.b * boost;
        starCursor++;
      }
    } else if (spec.type === 'lenticular') {
      const bulgeCol = new THREE.Color(spec.bulgeColor);
      const discCol = new THREE.Color(spec.discColor);
      const thick = spec.discThickness ?? 0.14;

      for (let i = 0; i < spec.starCount; i++) {
        const along = (rng() * 2 - 1) * Math.pow(rng(), 0.55) * 0.88;
        // Evita a faixa central exata (dust lane)
        const side = rng() > 0.5 ? 1 : -1;
        const across = side * (0.025 + Math.pow(rng(), 1.6) * thick * 0.85);
        const lx = along * spec.radius;
        const ly = across * spec.radius;
        const lz = (rng() - 0.5) * spec.radius * 0.04;

        tmpVec.set(lx, ly, lz).applyQuaternion(quat).add(center);
        const idx3 = starCursor * 3;
        starPositions[idx3] = tmpVec.x;
        starPositions[idx3 + 1] = tmpVec.y;
        starPositions[idx3 + 2] = tmpVec.z;
        starSizes[starCursor] = 1.0 + rng() * 1.6;

        const c = bulgeCol.clone().lerp(discCol, Math.min(1, Math.abs(along) * 1.3));
        const boost = 0.65 + rng() * 0.55;
        starColors[idx3] = c.r * boost;
        starColors[idx3 + 1] = c.g * boost;
        starColors[idx3 + 2] = c.b * boost;
        starCursor++;
      }
    } else {
      // irregular: bolsões assimétricos azuis e rosados de formação estelar
      const cloudCol = new THREE.Color(spec.starCloudColor);
      const blueCol = new THREE.Color(spec.youngBlueColor);
      const pinkCol = new THREE.Color(spec.hiiPinkColor);

      // Cria 5 centros de bolsões estelares assimétricos
      const pockets = [];
      for (let p = 0; p < 5; p++) {
        pockets.push({
          x: (rng() - 0.45) * 0.95,
          y: (rng() - 0.45) * 0.72,
          pink: p % 2 === 0,
        });
      }

      for (let i = 0; i < spec.starCount; i++) {
        const pk = pockets[Math.floor(rng() * pockets.length)];
        const spread = 0.06 + Math.pow(rng(), 1.5) * 0.36;
        const ang = rng() * Math.PI * 2;
        const lx = clampNorm(pk.x + Math.cos(ang) * spread) * spec.radius * 0.82;
        const ly = clampNorm(pk.y + Math.sin(ang) * spread) * spec.radius * 0.82;
        const lz = (rng() - 0.5) * spec.radius * 0.1;

        tmpVec.set(lx, ly, lz).applyQuaternion(quat).add(center);
        const idx3 = starCursor * 3;
        starPositions[idx3] = tmpVec.x;
        starPositions[idx3 + 1] = tmpVec.y;
        starPositions[idx3 + 2] = tmpVec.z;

        const isPink = pk.pink && rng() < 0.48;
        starSizes[starCursor] = 1.2 + rng() * (isPink ? 2.7 : 2.0);

        const c = isPink
          ? pinkCol.clone().lerp(cloudCol, rng() * 0.3)
          : blueCol.clone().lerp(cloudCol, rng() * 0.45);
        const boost = 0.72 + rng() * 0.68;
        starColors[idx3] = c.r * boost;
        starColors[idx3 + 1] = c.g * boost;
        starColors[idx3 + 2] = c.b * boost;
        starCursor++;
      }
    }

    return starCursor;
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    for (const m of this.materials) {
      if (m.uniforms.uNoise) m.uniforms.uNoise.value = tex;
    }
  }

  update(cameraPosition, elapsed) {
    // Paralaxe intergaláctica sutil: desloca suavemente conforme o jogador cruza milhares de unidades,
    // mantendo todas as galáxias sempre bem dentro do far plane (4400 u).
    const maxShift = 185;
    this._parallaxOffset.set(
      -Math.tanh(cameraPosition.x * 0.00018) * maxShift,
      -Math.tanh(cameraPosition.y * 0.00018) * (maxShift * 0.62),
      -Math.tanh(cameraPosition.z * 0.00018) * maxShift,
    );
    this.group.position.copy(cameraPosition).add(this._parallaxOffset);

    for (const m of this.timeMaterials) {
      m.uniforms.uTime.value = elapsed;
    }
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.sharedPlane.dispose();
    this.materials.forEach((m) => m.dispose());
    this.group.children.forEach((c) => {
      if (c.isSprite && c.material) c.material.dispose();
    });
    this.starPoints.geometry.dispose();
    this.starMat.dispose();
    this.scene.remove(this.group);
  }
}

function max001(v) {
  return v < 0.001 ? 0.001 : v;
}

function clampNorm(v) {
  return Math.max(-0.95, Math.min(0.95, v));
}
