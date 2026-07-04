import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { PALETTE } from '../constants.js';

const VERTEX_SHADER = /* glsl */ `
  attribute float aAge;
  attribute float aBaseSize;
  uniform float uLifeTime;
  varying float vAlpha;
  void main() {
    float t = clamp(aAge / uLifeTime, 0.0, 1.0);
    vAlpha = 1.0 - t;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float size = aBaseSize * (0.25 + 0.75 * vAlpha);
    gl_PointSize = size * (260.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(uColor, tex.a * vAlpha * vAlpha);
  }
`;

const MAX_POINTS = 220;
const BASE_LIFETIME = 0.9;
const SURGE_LIFETIME = 1.7;
const EMIT_SPACING = 0.4; // distância entre pontos emitidos (unidades de mundo)

export class PlayerTrail {
  constructor(scene) {
    const positions = new Float32Array(MAX_POINTS * 3);
    const ages = new Float32Array(MAX_POINTS).fill(9999);
    const baseSizes = new Float32Array(MAX_POINTS);
    for (let i = 0; i < MAX_POINTS; i++) baseSizes[i] = 0.55 + Math.random() * 0.35;

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aAge', new THREE.BufferAttribute(ages, 1));
    this.geometry.setAttribute('aBaseSize', new THREE.BufferAttribute(baseSizes, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: createRadialGlowTexture(2.4) },
        uColor: { value: new THREE.Color(PALETTE.trail) },
        uLifeTime: { value: BASE_LIFETIME },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    this.head = 0;
    this.scene = scene;
    this.lifeTime = BASE_LIFETIME;
    this.lastEmitPos = null;
  }

  _emit(x, y, z) {
    const posAttr = this.geometry.getAttribute('position');
    const ageAttr = this.geometry.getAttribute('aAge');
    posAttr.array[this.head * 3] = x;
    posAttr.array[this.head * 3 + 1] = y;
    posAttr.array[this.head * 3 + 2] = z;
    ageAttr.array[this.head] = 0;
    this.head = (this.head + 1) % MAX_POINTS;
  }

  update(dt, position, surging) {
    const posAttr = this.geometry.getAttribute('position');
    const ageAttr = this.geometry.getAttribute('aAge');

    for (let i = 0; i < MAX_POINTS; i++) {
      ageAttr.array[i] += dt;
    }

    // emite pontos interpolados ao longo do trajeto percorrido no frame,
    // para o rastro não virar um pontilhado em alta velocidade
    if (this.lastEmitPos === null) {
      this.lastEmitPos = position.clone();
      this._emit(position.x, position.y, position.z);
    } else {
      const from = this.lastEmitPos;
      const dx = position.x - from.x;
      const dy = position.y - from.y;
      const dz = position.z - from.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const steps = Math.min(24, Math.floor(dist / EMIT_SPACING));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        this._emit(from.x + dx * t, from.y + dy * t, from.z + dz * t);
      }
      if (steps > 0) this.lastEmitPos.copy(position);
    }

    const targetLife = surging ? SURGE_LIFETIME : BASE_LIFETIME;
    this.lifeTime += (targetLife - this.lifeTime) * Math.min(1, dt * 4);
    this.material.uniforms.uLifeTime.value = this.lifeTime;

    posAttr.needsUpdate = true;
    ageAttr.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.points);
  }
}
