import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { PALETTE, PLAYER, CAMERA } from '../constants.js';
import { damp, clamp } from '../utils/MathUtils.js';

const FORWARD = new THREE.Vector3(0, 0, -1);
const RIGHT = new THREE.Vector3(1, 0, 0);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

export class PlayerController {
  constructor(scene, camera, input) {
    this.camera = camera;
    this.input = input;

    this.rig = new THREE.Group();
    this.velocity = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    // posição no início do frame, para colisão contínua (evita atravessar
    // relíquias/shockwaves em alta velocidade)
    this.prevPosition = new THREE.Vector3();

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.12, 2),
      new THREE.MeshBasicMaterial({ color: PALETTE.playerCore, toneMapped: false }),
    );
    this.rig.add(core);

    const haloMaterial = new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.6),
      color: PALETTE.playerGlow,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.3,
    });
    this.halo = new THREE.Sprite(haloMaterial);
    this.halo.scale.setScalar(0.7);
    this.rig.add(this.halo);

    scene.add(this.rig);

    this.surgeGlow = 0;
  }

  get position() {
    return this.rig.position;
  }

  getForward(target = new THREE.Vector3()) {
    return target.copy(FORWARD).applyQuaternion(this.quaternion);
  }

  getSpeedRatio() {
    return clamp(this.velocity.length() / PLAYER.maxSpeedSurge, 0, 1);
  }

  update(dt) {
    this.prevPosition.copy(this.rig.position);
    this.quaternion.setFromEuler(new THREE.Euler(this.input.pitch, this.input.yaw, 0, 'YXZ'));

    const move = this.input.getMoveInput();
    const surging = this.input.isSurging();

    const forward = this.getForward();
    const yawQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.input.yaw, 0));
    const right = RIGHT.clone().applyQuaternion(yawQuat);

    const desired = new THREE.Vector3();
    desired.addScaledVector(forward, move.z);
    desired.addScaledVector(right, move.x);
    if (desired.lengthSq() > 0) desired.normalize();

    const maxSpeed = surging ? PLAYER.maxSpeedSurge : PLAYER.maxSpeed;
    desired.multiplyScalar(maxSpeed);

    this.velocity.x = damp(this.velocity.x, desired.x, PLAYER.damping, dt);
    this.velocity.y = damp(this.velocity.y, desired.y, PLAYER.damping, dt);
    this.velocity.z = damp(this.velocity.z, desired.z, PLAYER.damping, dt);

    this.rig.position.addScaledVector(this.velocity, dt);
    this.rig.quaternion.copy(this.quaternion);

    this.surgeGlow = damp(this.surgeGlow, surging ? 1 : 0, 6, dt);
    this._updateHalo();

    this._updateCamera(dt, forward);

    return { moved: this.velocity.length() * dt, surging };
  }

  _updateHalo() {
    const scale = 0.7 + this.surgeGlow * 0.5;
    this.halo.scale.setScalar(scale);
    this.halo.material.opacity = 0.3 + this.surgeGlow * 0.5;
  }

  dispose() {
    this.rig.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    this.rig.removeFromParent();
  }

  _updateCamera(dt, forward) {
    const back = forward.clone().multiplyScalar(-1);
    const desiredCamPos = this.rig.position
      .clone()
      .addScaledVector(back, CAMERA.followDistance)
      .addScaledVector(WORLD_UP, CAMERA.followHeight);

    this.camera.position.x = damp(this.camera.position.x, desiredCamPos.x, CAMERA.followDamp, dt);
    this.camera.position.y = damp(this.camera.position.y, desiredCamPos.y, CAMERA.followDamp, dt);
    this.camera.position.z = damp(this.camera.position.z, desiredCamPos.z, CAMERA.followDamp, dt);

    this.camera.quaternion.slerp(this.quaternion, 1 - Math.exp(-CAMERA.followDamp * dt));

    const targetFov = CAMERA.fov + this.surgeGlow * 6;
    this.camera.fov = damp(this.camera.fov, targetFov, 4, dt);
    this.camera.updateProjectionMatrix();
  }
}
