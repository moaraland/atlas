import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { createAccretionDiskMaterial, createEventHorizonMaterial } from './AccretionShader.js';
import { mulberry32 } from '../core/Rng.js';

export class BlackHole {
  constructor(rng, position) {
    this.position = position.clone();
    this.pullRadius = 120;
    this.pullStrength = 18;
    this.dangerRadius = 25;
    // Mantém o consumo original de 1 rng() para não embaralhar relíquias do chunk.
    const seedJitter = rng();
    const vis = mulberry32(Math.floor(seedJitter * 0xffffffff) ^ 0x9e3779b9);
    this.visualScale = 0.78 + vis() * 0.58;
    this.horizonRadius = 6.0 * this.visualScale;
    this.lensRadius = 26 * this.visualScale;
    this.diskTilt = Math.PI / (2.25 + vis() * 0.7);
    this.diskSpin = (seedJitter - 0.5) * 1.35;
    this.glowHue = vis();
    this.showLensedRing = vis() > 0.38;

    this.object3D = this._buildVisual(vis);
    this.object3D.position.copy(this.position);
    this.object3D.scale.setScalar(this.visualScale);
    this.object3D.userData.landmarkType = 'blackHole';
  }

  _buildVisual(rng) {
    const group = new THREE.Group();
    const rimPalette = ['#ffe6c2', '#ffd2a8', '#f3e7ff', '#d9f3ff'];
    const glowPalette = ['#6f96c9', '#c9a06f', '#8f7ad4', '#6fb8b0'];
    const rimColor = rimPalette[Math.floor(this.glowHue * rimPalette.length) % rimPalette.length];
    const glowColor = glowPalette[Math.floor(rng() * glowPalette.length) % glowPalette.length];

    // Horizonte de eventos esférico real (3D) com borda Fresnel incandescente
    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(6.0, 40, 32),
      createEventHorizonMaterial({ rimColor, rimIntensity: 2.6 + rng() * 0.7 }),
    );
    group.add(horizon);

    // Halo gravitacional azul-âmbar suave ao redor da singularidade
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2.0),
        color: new THREE.Color(glowColor),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    glow.scale.setScalar(26 + rng() * 8);
    group.add(glow);
    group.userData.glow = glow;
    group.userData.glowBase = glow.scale.x;

    // Disco de acreção turbulento em espiral (corrige o antigo plano marrom sem textura)
    const diskMat = createAccretionDiskMaterial({
      innerRadius: 0.31,
      outerRadius: 0.98,
      opacity: 0.94,
    });
    const accretionDisk = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), diskMat);
    accretionDisk.rotation.x = this.diskTilt;
    accretionDisk.rotation.z = this.diskSpin;
    group.add(accretionDisk);
    group.userData.disk = accretionDisk;
    group.userData.diskMat = diskMat;

    // Segundo anel secundário simulando a imagem dobrada do disco pela lente gravitacional
    const lensedRingMat = createAccretionDiskMaterial({
      innerRadius: 0.33,
      outerRadius: 0.62,
      opacity: 0.45,
    });
    const lensedRing = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), lensedRingMat);
    lensedRing.rotation.x = 0.14;
    lensedRing.visible = this.showLensedRing;
    group.add(lensedRing);
    group.userData.lensedRingMat = lensedRingMat;

    return group;
  }

  update(dt, elapsed, viewPosition) {
    this.object3D.position.copy(this.position);

    this.object3D.userData.diskMat.uniforms.uTime.value = elapsed;
    this.object3D.userData.lensedRingMat.uniforms.uTime.value = elapsed * 1.15;
    this.object3D.userData.disk.rotation.x = this.diskTilt + 0.06 * Math.sin(elapsed * 0.11);

    const pulse = 0.88 + 0.12 * Math.sin(elapsed * 0.35);
    const glowBase = this.object3D.userData.glowBase || 28;
    this.object3D.userData.glow.scale.setScalar(glowBase * pulse);
    this.object3D.userData.glow.material.opacity = 0.18 + 0.08 * Math.sin(elapsed * 0.35);

    if (viewPosition) {
      this.object3D.lookAt(viewPosition);
    }
  }

  getPull(playerPosition) {
    const toBH = new THREE.Vector3().copy(this.position).sub(playerPosition);
    const dist = toBH.length();
    if (dist > this.pullRadius) return null;
    if (dist < 1) return null;
    const strength = (1 - dist / this.pullRadius) * this.pullStrength;
    return { direction: toBH.clone().normalize(), strength };
  }

  isInDangerZone(playerPosition) {
    return playerPosition.distanceTo(this.position) < this.dangerRadius;
  }

  dispose() {
    this.object3D.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
  }
}
