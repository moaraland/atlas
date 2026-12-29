import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { RENDER } from '../constants.js';
import { mulberry32 } from '../core/Rng.js';
import { assetLoader } from '../assets/AssetLoader.js';
import { REDSHIFT_COLORS, REDSHIFT_FIELD } from '../data/galaxyCatalog.js';

const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  varying float vTwinkle;
  varying vec3 vColor;
  uniform float uTime;
  uniform float uPixelRatio;
  void main() {
    vColor = aColor;
    vTwinkle = 0.62 + 0.38 * sin(uTime * 0.85 + aPhase);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (310.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  varying float vTwinkle;
  varying vec3 vColor;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor * vTwinkle, tex.a);
  }
`;

// Poeira espacial próxima em coordenadas de mundo (com wrap modular ao redor da câmera),
// túnel central limpo na frente da sonda e reação à velocidade de deriva/impulso.
const DUST_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aTint;
  uniform vec3 uCameraPos;
  uniform vec3 uPlayerPos;
  uniform float uSpeedRatio;
  uniform float uBoxSize;
  uniform float uPixelRatio;
  varying float vFade;
  varying vec3 vTint;
  void main() {
    vec3 worldPos = uCameraPos + (mod(position - uCameraPos + uBoxSize * 0.5, uBoxSize) - uBoxSize * 0.5);
    float camDist = distance(worldPos, uCameraPos);
    float probeDist = distance(worldPos, uPlayerPos);
    float halfBox = uBoxSize * 0.5;
    // Zona limpa ao redor da lente e da sonda para não poluir a linha de visão imediata
    float boxFade = smoothstep(halfBox, halfBox * 0.52, camDist) * smoothstep(3.5, 10.0, camDist);
    float probeClear = smoothstep(4.5, 11.0, probeDist);
    vFade = boxFade * probeClear * (0.72 + uSpeedRatio * 0.55);
    vTint = aTint * (1.0 + uSpeedRatio * 0.35);
    vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
    float speedScale = 1.0 + uSpeedRatio * 0.45;
    gl_PointSize = aSize * speedScale * uPixelRatio * (155.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  varying float vFade;
  varying vec3 vTint;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vTint, tex.a * vFade * 0.42);
  }
`;

// Paleta espectral realista (O/B azulada, A branca, G dourada, K/M pêssego suave)
const SPECTRAL_COLORS = [
  { color: new THREE.Color('#9ec4ff'), weight: 0.28 },
  { color: new THREE.Color('#eaf3ff'), weight: 0.36 },
  { color: new THREE.Color('#fff2d6'), weight: 0.20 },
  { color: new THREE.Color('#ffd2a1'), weight: 0.11 },
  { color: new THREE.Color('#b8dcff'), weight: 0.05 },
];

function pickStarColor(rng) {
  let r = rng();
  for (const entry of SPECTRAL_COLORS) {
    r -= entry.weight;
    if (r <= 0) return entry.color;
  }
  return SPECTRAL_COLORS[1].color;
}

function buildStarLayer(count, radius, size, hdrBoost, rng, starMap) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3(
      rng() * 2 - 1,
      rng() * 2 - 1,
      rng() * 2 - 1,
    ).normalize();
    const r = radius * (0.38 + 0.62 * rng());
    positions[i * 3] = dir.x * r;
    positions[i * 3 + 1] = dir.y * r;
    positions[i * 3 + 2] = dir.z * r;
    sizes[i] = size * (0.45 + rng() * 0.95);
    phases[i] = rng() * Math.PI * 2;

    const baseCol = pickStarColor(rng);
    // Apenas uma fração das estrelas brilhantes ultrapassa 1.0 para acionar o bloom HDR
    const intensity = hdrBoost * (0.65 + Math.pow(rng(), 2.2) * 0.85);
    colors[i * 3] = baseCol.r * intensity;
    colors[i * 3 + 1] = baseCol.g * intensity;
    colors[i * 3 + 2] = baseCol.b * intensity;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
      uMap: { value: starMap },
    },
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  return new THREE.Points(geometry, material);
}

const REDSHIFT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uPointScale;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (uPointScale / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const REDSHIFT_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor, tex.a);
  }
`;

function buildRedshiftLayer(count, radius, rng, starMap) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
    const r = radius * (0.92 + 0.08 * rng());
    positions[i * 3] = dir.x * r;
    positions[i * 3 + 1] = dir.y * r;
    positions[i * 3 + 2] = dir.z * r;
    sizes[i] = REDSHIFT_FIELD.sizeMin + rng() * (REDSHIFT_FIELD.sizeMax - REDSHIFT_FIELD.sizeMin);

    const hex = REDSHIFT_COLORS[Math.floor(rng() * REDSHIFT_COLORS.length)];
    const base = new THREE.Color(hex);
    const intensity = 1.05 + Math.pow(rng(), 1.2) * 0.55;
    colors[i * 3] = base.r * intensity;
    colors[i * 3 + 1] = base.g * intensity;
    colors[i * 3 + 2] = base.b * intensity;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
      uPointScale: { value: REDSHIFT_FIELD.pointScale },
      uMap: { value: starMap },
    },
    vertexShader: REDSHIFT_VERTEX,
    fragmentShader: REDSHIFT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  return new THREE.Points(geometry, material);
}

function buildSpaceDust(count, boxSize, rng, map) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const tints = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#8fb6ff'),
    new THREE.Color('#c8dcff'),
    new THREE.Color('#8be0d4'),
    new THREE.Color('#d4b8ff'),
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rng() - 0.5) * boxSize;
    positions[i * 3 + 1] = (rng() - 0.5) * boxSize;
    positions[i * 3 + 2] = (rng() - 0.5) * boxSize;
    sizes[i] = 0.5 + rng() * 0.95;
    const c = palette[Math.floor(rng() * palette.length)];
    tints[i * 3] = c.r;
    tints[i * 3 + 1] = c.g;
    tints[i * 3 + 2] = c.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tints, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCameraPos: { value: new THREE.Vector3() },
      uPlayerPos: { value: new THREE.Vector3() },
      uSpeedRatio: { value: 0 },
      uBoxSize: { value: boxSize },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
      uMap: { value: map },
    },
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export class Starfield {
  constructor(scene, seed = 42) {
    this.scene = scene;
    this.group = new THREE.Group();
    const rng = mulberry32(seed);
    const fallbackGlow = createRadialGlowTexture(2.3);
    const redshiftGlow = createRadialGlowTexture(2.15);
    const starTex = assetLoader.getFxTexture('starFlare') || fallbackGlow;

    this.layers = [
      buildStarLayer(1800, 950, 2.0, 0.72, rng, fallbackGlow),
      buildStarLayer(550, 650, 3.1, 1.35, rng, starTex),
      buildRedshiftLayer(REDSHIFT_FIELD.count, REDSHIFT_FIELD.radius, rng, redshiftGlow),
    ];
    this.layers.forEach((l) => this.group.add(l));
    scene.add(this.group);

    this.dust = buildSpaceDust(620, 150, rng, fallbackGlow);
    scene.add(this.dust);

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      this.layers.forEach((l) => {
        l.material.uniforms.uPixelRatio.value = pr;
      });
      this.dust.material.uniforms.uPixelRatio.value = pr;
    };
    window.addEventListener('resize', this._onResize);
  }

  applyExternalStarTexture(tex) {
    if (!tex || !this.layers[1]) return;
    this.layers[1].material.uniforms.uMap.value = tex;
  }

  update(cameraPosition, elapsed, playerPosition = cameraPosition, speedRatio = 0) {
    this.group.position.copy(cameraPosition);
    this.layers.forEach((l) => {
      if (l.material.uniforms.uTime) l.material.uniforms.uTime.value = elapsed;
    });
    this.dust.material.uniforms.uCameraPos.value.copy(cameraPosition);
    this.dust.material.uniforms.uPlayerPos.value.copy(playerPosition);
    this.dust.material.uniforms.uSpeedRatio.value = speedRatio;
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.layers.forEach((l) => {
      l.geometry.dispose();
      l.material.dispose();
    });
    this.group.remove(...this.layers);
    this.scene.remove(this.group);
    this.dust.geometry.dispose();
    this.dust.material.dispose();
    this.scene.remove(this.dust);
  }
}
