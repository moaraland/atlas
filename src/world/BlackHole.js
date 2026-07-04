import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';

export class BlackHole {
  constructor(rng, position) {
    this.position = position.clone();
    this.pullRadius = 120;
    this.pullStrength = 18;
    this.dangerRadius = 25;

    this.object3D = this._buildVisual(rng);
    this.object3D.position.copy(this.position);
  }

  _buildVisual(rng) {
    const group = new THREE.Group();

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(6, 48),
      new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false }),
    );
    group.add(shadow);

    const photonRing = new THREE.Mesh(
      new THREE.RingGeometry(6.1, 7.0, 72),
      new THREE.MeshBasicMaterial({
        color: 0xffe9c9,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    group.add(photonRing);
    group.userData.photonRing = photonRing;

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2),
        color: 0x4a6c8f,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
    );
    glow.scale.setScalar(22);
    group.add(glow);
    group.userData.glow = glow;

    const accretionDisk = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshBasicMaterial({
        color: 0x8a5a3a,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    accretionDisk.rotation.x = Math.PI / 2.8;
    group.add(accretionDisk);
    group.userData.disk = accretionDisk;

    group.rotation.x = (rng() - 0.5) * 0.3;
    group.rotation.y = rng() * Math.PI * 2;
    return group;
  }

  update(dt, elapsed, playerPosition) {
    this.object3D.position.copy(this.position);

    const rotSpeed = 0.015 + 0.01 * Math.sin(elapsed * 0.1);
    this.object3D.userData.photonRing.rotation.z += dt * rotSpeed;
    this.object3D.userData.disk.rotation.z += dt * rotSpeed * 0.6;
    this.object3D.userData.disk.rotation.x = Math.PI / 2.8 + 0.08 * Math.sin(elapsed * 0.07);

    const pulse = 0.85 + 0.15 * Math.sin(elapsed * 0.3);
    this.object3D.userData.glow.scale.setScalar(22 * pulse);
    this.object3D.userData.glow.material.opacity = 0.15 + 0.1 * Math.sin(elapsed * 0.3);

    this.object3D.lookAt(playerPosition);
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
