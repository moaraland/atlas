import * as THREE from 'three';
import { PALETTE } from '../constants.js';
import { randRange, distToSegment } from '../utils/MathUtils.js';

function buildRingLoop(radius, segments, color) {
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
    fog: false, // visível de longe: desviar é parte do jogo
  });
  return new THREE.LineLoop(geometry, material);
}

function buildSpikyCore(radius, spikeCount, color, rng) {
  const positions = [];
  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / spikeCount) * Math.PI * 2 + rng() * 0.3;
    const len = radius * (0.4 + rng() * 0.6);
    positions.push(0, 0, 0, Math.cos(angle) * len, 0, Math.sin(angle) * len);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.4,
    toneMapped: false,
    fog: false,
  });
  return new THREE.LineSegments(geometry, material);
}

export class Shockwave {
  constructor(rng, position) {
    this.baseRadius = randRange(rng, 4, 8);
    this.position = position.clone();
    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);

    const color = new THREE.Color(PALETTE.shockwave);
    this.outerRing = buildRingLoop(this.baseRadius, 64, color);
    this.innerRing = buildRingLoop(this.baseRadius * 0.62, 48, color);
    this.core = buildSpikyCore(this.baseRadius * 0.5, 10, PALETTE.shockwaveCore, rng);

    this.object3D.add(this.outerRing, this.innerRing, this.core);
    this.object3D.rotation.x = rng() * Math.PI;
    this.object3D.rotation.z = rng() * Math.PI;

    this.pulsePhase = rng() * Math.PI * 2;
    this.pulseSpeed = randRange(rng, 0.35, 0.6);
    this.rotSpeed = randRange(rng, 0.05, 0.15) * (rng() > 0.5 ? 1 : -1);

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

    this.object3D.rotateY(this.rotSpeed * dt);
    this.core.rotation.y += this.rotSpeed * 2.2 * dt;
  }

  checkCollision(playerPosition, playerPrevPosition) {
    const dist = playerPrevPosition
      ? distToSegment(this.position, playerPrevPosition, playerPosition)
      : playerPosition.distanceTo(this.position);
    return dist < this.currentRadius;
  }

  dispose() {
    this.object3D.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
  }
}
