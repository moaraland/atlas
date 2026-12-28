import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';

const FX_LIFE = 0.85;
const PARTICLE_COUNT = 22;

export class RelicCaptureFx {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
    this.glowMap = createRadialGlowTexture(1.8);
  }

  spawn(position, colorHex, playerPosition) {
    const color = new THREE.Color(colorHex || '#d8c37a');
    const group = new THREE.Group();
    group.position.copy(position);

    const flashMat = new THREE.SpriteMaterial({
      map: this.glowMap,
      color: color.clone().lerp(new THREE.Color('#fff8e8'), 0.45),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const flash = new THREE.Sprite(flashMat);
    flash.scale.setScalar(3.2);
    group.add(flash);

    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const velocities = [];
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 4 + Math.random() * 7;
      velocities.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
        ),
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pointsMat = new THREE.PointsMaterial({
      map: this.glowMap,
      color,
      size: 1.35,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const points = new THREE.Points(geo, pointsMat);
    group.add(points);
    this.scene.add(group);

    this.bursts.push({
      group,
      flash,
      flashMat,
      points,
      pointsMat,
      geo,
      velocities,
      age: 0,
      origin: position.clone(),
      target: playerPosition.clone(),
    });
  }

  update(dt, playerPosition) {
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const burst = this.bursts[i];
      burst.age += dt;
      const t = Math.min(1, burst.age / FX_LIFE);
      if (playerPosition) burst.target.copy(playerPosition);

      burst.flash.scale.setScalar(3.2 + t * 11);
      burst.flashMat.opacity = 0.95 * (1 - t) * (1 - t);

      const attr = burst.geo.getAttribute('position');
      for (let p = 0; p < PARTICLE_COUNT; p += 1) {
        const ix = p * 3;
        const world = new THREE.Vector3(
          burst.origin.x + attr.array[ix],
          burst.origin.y + attr.array[ix + 1],
          burst.origin.z + attr.array[ix + 2],
        );
        const home = burst.target.clone().sub(world);
        const pull = 6 + t * 18;
        burst.velocities[p].addScaledVector(home.normalize(), pull * dt);
        burst.velocities[p].multiplyScalar(0.92);
        attr.array[ix] += burst.velocities[p].x * dt;
        attr.array[ix + 1] += burst.velocities[p].y * dt;
        attr.array[ix + 2] += burst.velocities[p].z * dt;
      }
      attr.needsUpdate = true;
      burst.pointsMat.opacity = 0.9 * (1 - t);
      burst.pointsMat.size = 1.35 * (1 - t * 0.45);

      if (burst.age >= FX_LIFE) {
        this.scene.remove(burst.group);
        burst.flashMat.dispose();
        burst.pointsMat.dispose();
        burst.geo.dispose();
        this.bursts.splice(i, 1);
      }
    }
  }

  dispose() {
    for (const burst of this.bursts) {
      this.scene.remove(burst.group);
      burst.flashMat.dispose();
      burst.pointsMat.dispose();
      burst.geo.dispose();
    }
    this.bursts.length = 0;
  }
}
