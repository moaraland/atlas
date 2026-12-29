import * as THREE from 'three';
import { createRadialGlowTexture, createSoftRingTexture } from '../utils/ProceduralTextures.js';

// Magnetar de chunk: estrela de nêutrons + jatos + pulsos em anéis suaves.

export class Magnetar {
  constructor(rng, position) {
    this.position = position.clone();
    this.pulseRadius = 80;
    this.pulseInterval = 2.5 + rng() * 1.5;
    this.lastPulseTime = -this.pulseInterval;
    this.pulseActive = false;
    this.pulseTimer = 0;

    this.visualScale = 0.82 + ((this.pulseInterval - 2.5) / 1.5) * 0.5;
    this.object3D = this._buildVisual(rng);
    this.object3D.position.copy(this.position);
    this.object3D.scale.setScalar(this.visualScale);
    this.object3D.userData.landmarkType = 'magnetar';
  }

  _buildVisual(rng) {
    const group = new THREE.Group();

    // Núcleo sólido de estrela de nêutrons (HDR azul-branco intenso)
    const starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 28, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(rng() > 0.45 ? '#e8f4ff' : '#f4ecff').multiplyScalar(2.5 + rng() * 0.5),
        transparent: true,
        fog: false,
      }),
    );
    group.add(starMesh);

    // Eixo magnético inclinado com jatos polares e linhas de campo toroidais
    const axisGroup = new THREE.Group();
    axisGroup.rotation.set((rng() - 0.5) * 1.15, rng() * Math.PI * 2, 0.22 + rng() * 0.4);

    const jetGeo = new THREE.ConeGeometry(1.6, 24, 20, 1, true);
    const jetMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(rng() > 0.5 ? '#9ec4ff' : '#c9b6ff').multiplyScalar(1.55 + rng() * 0.4) },
        uFade: { value: 1 },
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
        uniform float uFade;
        varying vec2 vUv;
        void main() {
          float axial = pow(max(0.0001, vUv.y), 1.5) * smoothstep(1.0, 0.7, vUv.y);
          float beam = exp(-abs(vUv.x - 0.5) * 2.8);
          gl_FragColor = vec4(uColor, axial * beam * 0.4 * uFade);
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

    // Pulsos em sprites de anel suave — queda radial contínua, sem discos serrilhados
    const ringMap = createSoftRingTexture();
    group.userData.pulseRings = [];
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.SpriteMaterial({
        map: ringMap,
        color: new THREE.Color('#b7d0ff'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const ring = new THREE.Sprite(ringMat);
      ring.visible = false;
      group.add(ring);
      group.userData.pulseRings.push({ mesh: ring, mat: ringMat, delay: i * 0.18 });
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
          r.mat.opacity = 0;
          continue;
        }
        const expand = t / 0.95;
        if (expand > 1) {
          r.mesh.visible = false;
          r.mat.opacity = 0;
          continue;
        }
        r.mesh.visible = true;
        const radius = 4.2 + expand * (this.pulseRadius * 0.62);
        r.mesh.scale.setScalar(radius);
        r.mat.opacity = 0.22 * (1 - expand) * (1 - expand);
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
