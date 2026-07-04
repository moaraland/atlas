import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';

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

    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(3),
        color: 0xcfe0ff,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
    );
    core.scale.setScalar(5);
    group.add(core);
    group.userData.core = core;

    const haze = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(1.5),
        color: 0x9fb8ff,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
    );
    haze.scale.setScalar(14);
    group.add(haze);
    group.userData.haze = haze;

    group.userData.pulseRings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createRadialGlowTexture(0.5),
          color: 0xb8d0ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          fog: false,
        }),
      );
      group.add(ring);
      group.userData.pulseRings.push({ sprite: ring, delay: i * 0.15 });
    }

    return group;
  }

  update(dt, elapsed, playerPosition) {
    this.object3D.position.copy(this.position);

    const beat = 0.85 + 0.15 * Math.sin(elapsed * 2.4);
    this.object3D.userData.core.scale.setScalar(5 * beat);
    this.object3D.userData.core.material.opacity = 0.7 + 0.3 * beat;

    this.object3D.userData.haze.scale.setScalar(14 + 2 * Math.sin(elapsed * 0.6));
    this.object3D.userData.haze.material.opacity = 0.1 + 0.1 * Math.sin(elapsed * 0.6);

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
        if (t < 0) { r.sprite.material.opacity = 0; continue; }
        const expand = t / 0.8;
        if (expand > 1) { r.sprite.material.opacity = 0; continue; }
        const size = 5 + expand * 40;
        r.sprite.scale.setScalar(size);
        r.sprite.material.opacity = 0.25 * (1 - expand) * (1 - expand);
      }
      if (pulseAge > 1.2) this.pulseActive = false;
    }
  }

  checkPulseCollision(playerPosition) {
    if (!this.pulseActive) return false;
    const dist = playerPosition.distanceTo(this.position);
    return dist < this.pulseRadius;
  }

  dispose() {
    this.object3D.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
  }
}
