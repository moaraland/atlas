import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';

// Magnetar de chunk: estrela de nêutrons incandescente + arcos de campo magnético
// + jatos polares relativísticos + casca esférica Fresnel nos pulsos magnéticos.

const SHELL_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float rim = pow(max(0.0001, 1.0 - abs(dot(normalize(vNormal), normalize(vViewDir)))), 2.4);
    gl_FragColor = vec4(uColor * 1.6, rim * uOpacity);
  }
`;

export class Magnetar {
  constructor(rng, position) {
    this.position = position.clone();
    this.pulseRadius = 80;
    this.pulseInterval = 2.5 + rng() * 1.5;
    this.lastPulseTime = -this.pulseInterval;
    this.pulseActive = false;
    this.pulseTimer = 0;

    this.object3D = this._buildVisual(rng);
    this.object3D.position.copy(this.position);
  }

  _buildVisual(rng) {
    const group = new THREE.Group();

    // Núcleo sólido de estrela de nêutrons (HDR azul-branco intenso)
    const starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 28, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#e8f4ff').multiplyScalar(2.8),
        fog: false,
      }),
    );
    group.add(starMesh);

    // Eixo magnético inclinado com jatos polares e linhas de campo toroidais
    const axisGroup = new THREE.Group();
    axisGroup.rotation.set((rng() - 0.5) * 0.8, rng() * Math.PI * 2, 0.38);

    const jetGeo = new THREE.ConeGeometry(1.6, 24, 20, 1, true);
    const jetMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#9ec4ff').multiplyScalar(1.75) },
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
          float axial = pow(max(0.0001, vUv.y), 1.5) * smoothstep(1.0, 0.7, vUv.y);
          float beam = exp(-abs(vUv.x - 0.5) * 2.8);
          gl_FragColor = vec4(uColor, axial * beam * 0.4);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    const jetNorth = new THREE.Mesh(jetGeo, jetMat);
    jetNorth.position.y = 12;
    jetNorth.rotation.z = Math.PI;
    const jetSouth = new THREE.Mesh(jetGeo, jetMat);
    jetSouth.position.y = -12;
    axisGroup.add(jetNorth, jetSouth);

    // Linhas fechadas da magnetosfera ao redor do equador magnético
    const fieldGeo = new THREE.TorusGeometry(3.4, 0.035, 10, 48);
    const fieldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#7faeff').multiplyScalar(1.3),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    for (let i = 0; i < 3; i++) {
      const loop = new THREE.Mesh(fieldGeo, fieldMat);
      loop.rotation.y = (i / 3) * Math.PI;
      loop.scale.set(1, 0.72, 1);
      axisGroup.add(loop);
    }

    group.add(axisGroup);
    group.userData.axisGroup = axisGroup;

    // Halo atmosférico HDR
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2.6),
        color: new THREE.Color('#cfe2ff').multiplyScalar(1.35),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    core.scale.setScalar(8.5);
    group.add(core);
    group.userData.core = core;

    const haze = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(1.5),
        color: new THREE.Color('#88adff'),
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    haze.scale.setScalar(18);
    group.add(haze);
    group.userData.haze = haze;

    // Cascas esféricas 3D Fresnel para visualizar claramente a onda de pulso magnético
    const shellGeo = new THREE.SphereGeometry(1, 32, 24);
    group.userData.pulseRings = [];
    for (let i = 0; i < 3; i++) {
      const shellMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#a9c8ff') },
          uOpacity: { value: 0 },
        },
        vertexShader: SHELL_VERTEX,
        fragmentShader: SHELL_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.visible = false;
      group.add(shell);
      group.userData.pulseRings.push({ mesh: shell, mat: shellMat, delay: i * 0.15 });
    }

    return group;
  }

  update(dt, elapsed) {
    this.object3D.position.copy(this.position);

    // Rotação rápida típica de magnetar/pulsar
    this.object3D.userData.axisGroup.rotation.y += dt * 1.65;

    const beat = 0.85 + 0.15 * Math.sin(elapsed * 2.4);
    this.object3D.userData.core.scale.setScalar(8.5 * beat);
    this.object3D.userData.core.material.opacity = 0.72 + 0.25 * beat;

    this.object3D.userData.haze.scale.setScalar(18 + 2.5 * Math.sin(elapsed * 0.6));
    this.object3D.userData.haze.material.opacity = 0.12 + 0.08 * Math.sin(elapsed * 0.6);

    this.pulseTimer += dt;
    if (this.pulseTimer >= this.pulseInterval) {
      this.pulseTimer = 0;
      this.lastPulseTime = elapsed;
      this.pulseActive = true;
    }

    if (this.pulseActive) {
      const pulseAge = elapsed - this.lastPulseTime;
      for (const r of this.object3D.userData.pulseRings) {
        const t = pulseAge - r.delay;
        if (t < 0) {
          r.mesh.visible = false;
          r.mat.uniforms.uOpacity.value = 0;
          continue;
        }
        const expand = t / 0.85;
        if (expand > 1) {
          r.mesh.visible = false;
          r.mat.uniforms.uOpacity.value = 0;
          continue;
        }
        r.mesh.visible = true;
        const radius = 3.5 + expand * (this.pulseRadius * 0.72);
        r.mesh.scale.setScalar(radius);
        r.mat.uniforms.uOpacity.value = 0.42 * (1 - expand) * (1 - expand);
      }
      if (pulseAge > 1.25) {
        this.pulseActive = false;
        for (const r of this.object3D.userData.pulseRings) {
          r.mesh.visible = false;
        }
      }
    }
  }

  checkPulseCollision(playerPosition) {
    if (!this.pulseActive) return false;
    const dist = playerPosition.distanceTo(this.position);
    return dist < this.pulseRadius;
  }

  dispose() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    this.object3D.traverse((obj) => {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }
      if (obj.material && !disposedMats.has(obj.material)) {
        obj.material.dispose();
        disposedMats.add(obj.material);
      }
    });
  }
}
