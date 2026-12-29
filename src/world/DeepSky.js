import * as THREE from 'three';
import { createRadialGlowTexture, createSoftRingTexture } from '../utils/ProceduralTextures.js';
import { createAccretionDiskMaterial, createEventHorizonMaterial } from './AccretionShader.js';
import { LANDMARK, RENDER } from '../constants.js';
import { applyLandmarkFade } from './landmarkFade.js';
import { deepSkyOffset } from './landmarkPlacement.js';

// Cenário profundo: objetos interestelares distantes que acompanham a câmera
// (buraco negro com disco turbulento, magnetar com jatos polares e cometas com cauda afilada).

const SKY_RADIUS = LANDMARK.deepSky.radius;
const COMET_RESPAWN_MARGIN = 1.05;
const COMET_TAIL_POINTS = 32;

const COMET_VERTEX = /* glsl */ `
  attribute float aProgress;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    // aProgress: 0 na cabeça, 1 na ponta final da cauda
    vAlpha = pow(max(0.0001, 1.0 - aProgress), 1.85);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float size = mix(3.4, 0.55, aProgress);
    gl_PointSize = size * uPixelRatio * (340.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const COMET_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uHeadColor;
  uniform vec3 uTailColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    vec3 col = mix(uTailColor, uHeadColor, vAlpha);
    gl_FragColor = vec4(col, tex.a * vAlpha * 0.68);
  }
`;

function buildBlackHole() {
  const group = new THREE.Group();

  // Horizonte de eventos 3D com borda Fresnel HDR (anel de fótons)
  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(9.2, 40, 32),
    createEventHorizonMaterial({ rimColor: '#ffe7c4', rimIntensity: 2.8 }),
  );
  group.add(horizon);

  // Halo gravitacional suave ao redor da sombra
  const lensGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.2),
      color: new THREE.Color('#ffbe7b'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  lensGlow.scale.setScalar(34);
  group.add(lensGlow);

  // Disco de acreção turbulento em espiral
  const diskMat = createAccretionDiskMaterial({ innerRadius: 0.28, outerRadius: 0.98, opacity: 0.9 });
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(72, 72), diskMat);
  disk.rotation.x = Math.PI / 2.35;
  group.add(disk);
  group.userData.disk = disk;
  group.userData.diskMat = diskMat;

  return group;
}

function buildMagnetar() {
  const group = new THREE.Group();

  // Estrela de nêutrons incandescente (HDR)
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 24, 20),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e6f2ff').multiplyScalar(2.6),
      fog: false,
    }),
  );
  group.add(star);

  // Jatos polares relativísticos opostos
  const jetGeo = new THREE.ConeGeometry(2.2, 34, 20, 1, true);
  const jetMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#9bc2ff').multiplyScalar(1.6) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float axial = pow(max(0.0001, vUv.y), 1.6) * smoothstep(1.0, 0.72, vUv.y);
        float core = exp(-abs(vUv.x - 0.5) * 3.0);
        gl_FragColor = vec4(uColor, axial * core * 0.34);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  const jetAxis = new THREE.Group();
  const jetTop = new THREE.Mesh(jetGeo, jetMat);
  jetTop.position.y = 17;
  jetTop.rotation.z = Math.PI;
  const jetBottom = new THREE.Mesh(jetGeo, jetMat);
  jetBottom.position.y = -17;
  jetAxis.add(jetTop, jetBottom);
  jetAxis.rotation.z = 0.42;
  jetAxis.rotation.x = 0.25;
  group.add(jetAxis);
  group.userData.jetAxis = jetAxis;

  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.6),
      color: new THREE.Color('#b8d4ff').multiplyScalar(1.3),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  coreGlow.scale.setScalar(11);
  group.add(coreGlow);
  group.userData.core = coreGlow;

  const ringMap = createSoftRingTexture();
  group.userData.pulses = [];
  for (let i = 0; i < 2; i++) {
    const pulse = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: ringMap,
        color: new THREE.Color('#b7d0ff'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    group.add(pulse);
    group.userData.pulses.push({ mesh: pulse, phase: i * 0.5 });
  }

  return group;
}

function buildComet() {
  const group = new THREE.Group();

  const head = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.4),
      color: new THREE.Color('#e6f4ff').multiplyScalar(1.7),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  head.scale.setScalar(3.4);
  group.add(head);

  const positions = new Float32Array(COMET_TAIL_POINTS * 3);
  const progress = new Float32Array(COMET_TAIL_POINTS);
  for (let i = 0; i < COMET_TAIL_POINTS; i++) {
    progress[i] = i / (COMET_TAIL_POINTS - 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));

  const tail = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: createRadialGlowTexture(2.2) },
        uHeadColor: { value: new THREE.Color('#dff0ff').multiplyScalar(1.3) },
        uTailColor: { value: new THREE.Color('#5a8fd6') },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
      },
      vertexShader: COMET_VERTEX,
      fragmentShader: COMET_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  tail.frustumCulled = false;
  group.add(tail);
  group.userData.tail = tail;

  return group;
}

function randomUnitVector() {
  const v = new THREE.Vector3(
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
  );
  return v.lengthSq() > 0.001 ? v.normalize() : v.set(1, 0, 0);
}

export class DeepSky {
  constructor(scene) {
    this.group = new THREE.Group();

    this.blackHole = buildBlackHole();
    const bhOffset = deepSkyOffset('blackHole');
    this.blackHole.position.set(bhOffset.x, bhOffset.y, bhOffset.z);
    this.blackHole.userData.horizonRadius = 9.2;
    this.blackHole.userData.lensRadius = 78;
    this.group.add(this.blackHole);

    this.magnetar = buildMagnetar();
    const magOffset = deepSkyOffset('magnetar');
    this.magnetar.position.set(magOffset.x, magOffset.y, magOffset.z);
    this.group.add(this.magnetar);
    this.skyFade = { blackHole: 1, magnetar: 1 };

    this.comets = [];
    for (let i = 0; i < 3; i++) {
      const comet = buildComet();
      this.group.add(comet);
      this.comets.push({ group: comet, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0 });
      this._respawnComet(this.comets[i], true);
    }

    scene.add(this.group);

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      for (const c of this.comets) {
        c.group.userData.tail.material.uniforms.uPixelRatio.value = pr;
      }
    };
    window.addEventListener('resize', this._onResize);
  }

  _respawnComet(comet, scatter = false) {
    comet.pos.copy(randomUnitVector()).multiplyScalar(SKY_RADIUS * (scatter ? 0.4 + Math.random() * 0.5 : 0.95));
    const radial = comet.pos.clone().normalize();
    comet.dir.crossVectors(radial, randomUnitVector()).normalize();
    comet.speed = 5 + Math.random() * 7;
  }

  setSkyLandmarkFade({ blackHole = 1, magnetar = 1 } = {}) {
    this.skyFade.blackHole = blackHole;
    this.skyFade.magnetar = magnetar;
  }

  applyExternalNoiseTexture(tex) {
    if (tex && this.blackHole.userData.diskMat) {
      this.blackHole.userData.diskMat.uniforms.uNoise.value = tex;
    }
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    const disposedGeos = new Set();
    const disposedMats = new Set();
    [this.blackHole, this.magnetar, ...this.comets.map((c) => c.group)].forEach((obj) => {
      obj.traverse((child) => {
        if (child.geometry && !disposedGeos.has(child.geometry)) {
          child.geometry.dispose();
          disposedGeos.add(child.geometry);
        }
        if (child.material && !disposedMats.has(child.material)) {
          child.material.dispose();
          disposedMats.add(child.material);
        }
      });
    });
    this.group.remove(...this.group.children);
  }

  update(cameraPosition, elapsed, dt) {
    this.group.position.copy(cameraPosition);

    // Buraco negro: turbulência animada no shader + orientação para a câmera
    this.blackHole.userData.diskMat.uniforms.uTime.value = elapsed;
    this.blackHole.lookAt(cameraPosition);

    // Magnetar: precessão lenta dos jatos + pulsos periódicos
    const beat = 0.85 + 0.15 * Math.sin(elapsed * 2.1);
    this.magnetar.userData.core.scale.setScalar(11 * beat);
    this.magnetar.userData.jetAxis.rotation.y = elapsed * 0.32;
    for (const pulse of this.magnetar.userData.pulses) {
      const t = (elapsed * 0.14 + pulse.phase) % 1;
      pulse.mesh.scale.setScalar(4.2 + t * 26);
      pulse.mesh.material.opacity = 0.18 * (1 - t) * (1 - t);
    }

    // Cometas com cauda afilada
    for (const comet of this.comets) {
      comet.pos.addScaledVector(comet.dir, comet.speed * dt);
      if (comet.pos.length() > SKY_RADIUS * COMET_RESPAWN_MARGIN) this._respawnComet(comet);
      comet.group.position.copy(comet.pos);

      const tailAttr = comet.group.userData.tail.geometry.getAttribute('position');
      for (let i = 0; i < COMET_TAIL_POINTS; i++) {
        const back = (i + 1) * 1.45;
        tailAttr.array[i * 3] = -comet.dir.x * back;
        tailAttr.array[i * 3 + 1] = -comet.dir.y * back;
        tailAttr.array[i * 3 + 2] = -comet.dir.z * back;
      }
      tailAttr.needsUpdate = true;
    }

    applyLandmarkFade(this.blackHole, this.skyFade.blackHole);
    applyLandmarkFade(this.magnetar, this.skyFade.magnetar);
  }
}
