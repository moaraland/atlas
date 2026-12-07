import * as THREE from 'three';
import { createFbmNoiseTexture } from '../utils/ProceduralTextures.js';
import { assetLoader } from '../assets/AssetLoader.js';

// Fitas aurorais com subdivisão vertical e estrias orgânicas via FBM,
// tingindo suavemente o horizonte espacial ao longe.

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uWaveAmp;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float along = uv.x * 6.2831;
    // Cortina serpenteando com leve inclinação no topo (efeito vento solar)
    float sway = sin(along * 1.7 + uTime * 0.22 + uPhase) * uWaveAmp;
    float shear = uv.y * sin(along * 2.3 - uTime * 0.16 + uPhase) * (uWaveAmp * 0.35);
    pos.y += sway + sin(along * 4.3 - uTime * 0.31 + uPhase) * uWaveAmp * 0.22;
    pos.z += cos(along * 1.1 - uTime * 0.13 + uPhase * 2.0) * uWaveAmp * 0.7 + shear;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  uniform sampler2D uNoise;
  varying vec2 vUv;
  void main() {
    // Gradiente vertical: base brilhante e viva, topo dissolvendo no vazio
    float vertical = pow(max(0.0001, 1.0 - vUv.y), 1.75) * smoothstep(0.0, 0.14, vUv.y);
    float ends = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

    // Estrias verticais orgânicas (raios aurorais) amostradas no FBM
    float n1 = texture2D(uNoise, vec2(vUv.x * 3.5 - uTime * 0.018 + uPhase * 0.1, vUv.y * 0.35)).r;
    float n2 = texture2D(uNoise, vec2(vUv.x * 7.5 + uTime * 0.012, vUv.y * 0.6 - uTime * 0.02)).g;
    float rays = smoothstep(0.22, 0.85, n1 * 0.62 + n2 * 0.45);
    float bands = 0.55 + 0.65 * rays;

    vec3 color = mix(uColorA, uColorB, clamp(vUv.y * 1.15 + (n1 - 0.5) * 0.3, 0.0, 1.0));
    // Leve reforço HDR na crista inferior da cortina
    float baseCrest = max(0.0, 1.0 - vUv.y * 2.2);
    color *= 1.0 + baseCrest * baseCrest * 0.65 * rays;

    gl_FragColor = vec4(color, vertical * ends * bands * uOpacity);
  }
`;

const RIBBONS = [
  {
    colorA: '#3fd9a4', colorB: '#3f8fd9',
    dir: new THREE.Vector3(-0.55, 0.42, 0.72), roll: 0.4,
    length: 1450, height: 225, dist: 0.88, waveAmp: 58, opacity: 0.34, phase: 0,
  },
  {
    colorA: '#8f5cd9', colorB: '#d95ca8',
    dir: new THREE.Vector3(0.75, 0.3, 0.58), roll: -0.7,
    length: 1220, height: 180, dist: 0.94, waveAmp: 46, opacity: 0.26, phase: 2.4,
  },
  {
    colorA: '#3fbcd9', colorB: '#5c74d9',
    dir: new THREE.Vector3(0.1, -0.48, -0.87), roll: 1.1,
    length: 1340, height: 195, dist: 0.91, waveAmp: 52, opacity: 0.22, phase: 4.4,
  },
];

const SKY_RADIUS = 1360;

export class Auroras {
  constructor(scene) {
    this.group = new THREE.Group();
    this.materials = [];
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);

    for (const spec of RIBBONS) {
      const geometry = new THREE.PlaneGeometry(spec.length, spec.height, 112, 14);
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: spec.phase },
          uWaveAmp: { value: spec.waveAmp },
          uColorA: { value: new THREE.Color(spec.colorA) },
          uColorB: { value: new THREE.Color(spec.colorB) },
          uOpacity: { value: spec.opacity },
          uNoise: { value: noiseTex },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      this.materials.push(material);

      const ribbon = new THREE.Mesh(geometry, material);
      ribbon.frustumCulled = false;
      ribbon.position.copy(spec.dir.clone().normalize().multiplyScalar(SKY_RADIUS * spec.dist));
      ribbon.lookAt(0, 0, 0);
      ribbon.rotateZ(spec.roll);
      this.group.add(ribbon);
    }

    scene.add(this.group);
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    for (const m of this.materials) {
      m.uniforms.uNoise.value = tex;
    }
  }

  dispose() {
    this.materials.forEach((m) => m.dispose());
    this.group.children.forEach((child) => {
      if (child.geometry) child.geometry.dispose();
    });
  }

  update(cameraPosition, elapsed) {
    this.group.position.copy(cameraPosition);
    for (const material of this.materials) {
      material.uniforms.uTime.value = elapsed;
    }
  }
}
