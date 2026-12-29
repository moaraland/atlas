import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { createAccretionDiskMaterial, createEventHorizonMaterial } from './AccretionShader.js';

export class BlackHole {
  constructor(rng, position) {
    this.position = position.clone();
    this.pullRadius = 120;
    this.pullStrength = 18;
    this.dangerRadius = 25;
    this.horizonRadius = 6.0;
    this.lensRadius = 26;

    this.object3D = this._buildVisual(rng);
    this.object3D.position.copy(this.position);
  }

  _buildVisual(rng) {
    const group = new THREE.Group();

    // Horizonte de eventos esférico real (3D) com borda Fresnel incandescente
    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(6.0, 40, 32),
      createEventHorizonMaterial({ rimColor: '#ffe6c2', rimIntensity: 3.0 }),
    );
    group.add(horizon);

    // Halo gravitacional azul-âmbar suave ao redor da singularidade
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2.0),
        color: new THREE.Color('#6f96c9'),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    glow.scale.setScalar(28);
    group.add(glow);
    group.userData.glow = glow;

    // Disco de acreção turbulento em espiral (corrige o antigo plano marrom sem textura)
    const diskMat = createAccretionDiskMaterial({
      innerRadius: 0.31,
      outerRadius: 0.98,
      opacity: 0.94,
    });
    const accretionDisk = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), diskMat);
    accretionDisk.rotation.x = Math.PI / 2.65;
    accretionDisk.rotation.z = (rng() - 0.5) * 0.5;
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
    group.add(lensedRing);
    group.userData.lensedRingMat = lensedRingMat;

    return group;
  }

  update(dt, elapsed, viewPosition) {
    this.object3D.position.copy(this.position);

    this.object3D.userData.diskMat.uniforms.uTime.value = elapsed;
    this.object3D.userData.lensedRingMat.uniforms.uTime.value = elapsed * 1.15;
    this.object3D.userData.disk.rotation.x = Math.PI / 2.65 + 0.06 * Math.sin(elapsed * 0.11);

    const pulse = 0.88 + 0.12 * Math.sin(elapsed * 0.35);
    this.object3D.userData.glow.scale.setScalar(28 * pulse);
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
