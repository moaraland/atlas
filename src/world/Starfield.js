import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { PALETTE } from '../constants.js';
import { mulberry32 } from '../core/Rng.js';

const VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  varying float vTwinkle;
  uniform float uTime;
  void main() {
    vTwinkle = 0.55 + 0.45 * sin(uTime * 0.8 + aPhase);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying float vTwinkle;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(uColor, tex.a * vTwinkle);
  }
`;

function buildLayer(count, radius, size, color, rng) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3(
      rng() * 2 - 1,
      rng() * 2 - 1,
      rng() * 2 - 1,
    ).normalize();
    const r = radius * (0.35 + 0.65 * rng());
    positions[i * 3] = dir.x * r;
    positions[i * 3 + 1] = dir.y * r;
    positions[i * 3 + 2] = dir.z * r;
    sizes[i] = size * (0.5 + rng());
    phases[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: createRadialGlowTexture(2.2) },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return new THREE.Points(geometry, material);
}

export class Starfield {
  constructor(scene, seed = 42) {
    this.group = new THREE.Group();
    const rng = mulberry32(seed);
    this.layers = [
      buildLayer(1400, 900, 2.4, PALETTE.starDim, rng),
      buildLayer(500, 600, 3.2, PALETTE.starBright, rng),
    ];
    this.layers.forEach((l) => this.group.add(l));
    scene.add(this.group);
  }

  update(cameraPosition, elapsed) {
    this.group.position.copy(cameraPosition);
    this.layers.forEach((l) => {
      l.material.uniforms.uTime.value = elapsed;
    });
  }

  dispose() {
    this.layers.forEach((l) => {
      l.geometry.dispose();
      l.material.dispose();
    });
    this.group.remove(...this.layers);
  }
}
