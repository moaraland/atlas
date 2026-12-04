import * as THREE from 'three';
import { PALETTE } from '../constants.js';
import { randRange, distToSegment } from '../utils/MathUtils.js';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';

// Ondas de choque volumétricas em 3D (substitui LineLoop/LineSegments 1px
// por anéis toroidais de plasma com shader Fresnel + núcleo instável distorcido).

const RING_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uPhase;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;
  void main() {
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    // Brilho concentrado no centro do tubo e reforço energético ao longo do perímetro
    float tubeCore = pow(max(0.0001, ndv), 0.75);
    float wave = 0.68 + 0.32 * sin(vUv.x * 37.699 + uTime * 3.2 + uPhase);
    vec3 col = uColor * (1.25 + 0.85 * wave * tubeCore);
    float alpha = (0.35 + 0.55 * tubeCore) * wave;
    gl_FragColor = vec4(col, alpha);
  }
`;

const CORE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying float vDisp;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float spike = sin(position.x * 7.0 + uTime * 2.6 + uPhase)
                * cos(position.y * 6.0 - uTime * 2.1)
                * sin(position.z * 8.0 + uTime * 1.8);
    vDisp = spike;
    vec3 displaced = position + normal * (spike * 0.28);
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  varying float vDisp;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fresnel = pow(max(0.0001, 1.0 - abs(dot(normalize(vNormal), normalize(vViewDir)))), 2.2);
    vec3 col = mix(uCoreColor, uRimColor * 1.9, clamp(fresnel + vDisp * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(col, 0.88);
  }
`;

let sharedShockGeos = null;
function getShockGeos() {
  if (sharedShockGeos) return sharedShockGeos;
  sharedShockGeos = {
    outerTorus: new THREE.TorusGeometry(1.0, 0.032, 16, 80),
    innerTorus: new THREE.TorusGeometry(0.62, 0.024, 14, 64),
    coreIco: new THREE.IcosahedronGeometry(0.26, 3),
  };
  return sharedShockGeos;
}

export class Shockwave {
  constructor(rng, position) {
    this.baseRadius = randRange(rng, 4, 8);
    this.position = position.clone();
    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);

    const geos = getShockGeos();
    const color = new THREE.Color(PALETTE.shockwave);
    this.pulsePhase = rng() * Math.PI * 2;

    this.ringMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: color },
        uTime: { value: 0 },
        uPhase: { value: this.pulsePhase },
      },
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: new THREE.Color(PALETTE.shockwaveCore) },
        uRimColor: { value: color },
        uTime: { value: 0 },
        uPhase: { value: this.pulsePhase },
      },
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      transparent: true,
      fog: false,
    });

    this.visualScaleGroup = new THREE.Group();
    this.visualScaleGroup.scale.setScalar(this.baseRadius);

    this.outerRing = new THREE.Mesh(geos.outerTorus, this.ringMat);
    this.outerRing.rotation.x = Math.PI / 2;

    this.innerRing = new THREE.Mesh(geos.innerTorus, this.ringMat);
    this.innerRing.rotation.x = Math.PI / 2 + 0.55;
    this.innerRing.rotation.y = 0.4;

    this.core = new THREE.Mesh(geos.coreIco, this.coreMat);

    this.glowMat = new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.1),
      color: color.clone().multiplyScalar(0.9),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const glow = new THREE.Sprite(this.glowMat);
    glow.scale.setScalar(2.3);

    this.visualScaleGroup.add(this.outerRing, this.innerRing, this.core, glow);
    this.object3D.add(this.visualScaleGroup);

    this.object3D.rotation.x = rng() * Math.PI;
    this.object3D.rotation.z = rng() * Math.PI;

    this.pulseSpeed = randRange(rng, 0.35, 0.6);
    this.rotSpeed = randRange(rng, 0.08, 0.2) * (rng() > 0.5 ? 1 : -1);

    this.velocity = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.3, rng() - 0.5)
      .normalize()
      .multiplyScalar(randRange(rng, 2, 4.5));

    this.currentRadius = this.baseRadius;
  }

  update(dt, elapsed) {
    this.position.addScaledVector(this.velocity, dt);
    this.object3D.position.copy(this.position);

    const pulse = 0.85 + 0.18 * Math.sin(elapsed * this.pulseSpeed + this.pulsePhase);
    this.object3D.scale.setScalar(pulse);
    this.currentRadius = this.baseRadius * pulse;

    this.ringMat.uniforms.uTime.value = elapsed;
    this.coreMat.uniforms.uTime.value = elapsed;

    this.object3D.rotateY(this.rotSpeed * dt);
    this.innerRing.rotation.z -= this.rotSpeed * 2.4 * dt;
    this.core.rotation.y += this.rotSpeed * 2.2 * dt;
  }

  checkCollision(playerPosition, playerPrevPosition) {
    const dist = playerPrevPosition
      ? distToSegment(this.position, playerPrevPosition, playerPosition)
      : playerPosition.distanceTo(this.position);
    return dist < this.currentRadius;
  }

  dispose() {
    this.ringMat.dispose();
    this.coreMat.dispose();
    this.glowMat.dispose();
  }
}
