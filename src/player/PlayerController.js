import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { PALETTE, PLAYER, CAMERA } from '../constants.js';
import { damp, clamp } from '../utils/MathUtils.js';
import { assetLoader } from '../assets/AssetLoader.js';

const FORWARD = new THREE.Vector3(0, 0, -1);
const RIGHT = new THREE.Vector3(1, 0, 0);
const LOCAL_UP = new THREE.Vector3(0, 1, 0);

export class PlayerController {
  constructor(scene, camera, input) {
    this.camera = camera;
    this.input = input;

    this.rig = new THREE.Group();
    this.visualRoot = new THREE.Group();
    this.rig.add(this.visualRoot);

    this.velocity = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.prevPosition = new THREE.Vector3();
    this.prevYaw = input.yaw || 0;
    this.bankAngle = 0;
    this.surgeGlow = 0;
    this.spinTime = 0;

    this.bodyGroup = null;
    this.coreMat = null;
    this.innerRing = null;
    this.outerRing = null;

    const externalModel = assetLoader.instantiateModel('player', 1.1);
    if (externalModel) {
      this._setExternalBody(externalModel);
    } else {
      this._buildProceduralBody();
    }

    // Luz local da sonda para iluminar relíquias próximas com reflexos PBR
    this.probeLight = new THREE.PointLight(PALETTE.playerGlow, 2.4, 28, 1.7);
    this.rig.add(this.probeLight);

    const haloMaterial = new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.6),
      color: new THREE.Color(PALETTE.playerGlow).multiplyScalar(1.2),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.28,
    });
    this.halo = new THREE.Sprite(haloMaterial);
    this.halo.scale.setScalar(1.1);
    this.rig.add(this.halo);

    scene.add(this.rig);
  }

  _buildProceduralBody() {
    const group = new THREE.Group();

    // Núcleo cristalino emissivo HDR
    this.coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(PALETTE.playerCore),
      emissive: new THREE.Color(PALETTE.playerGlow),
      emissiveIntensity: 2.1,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 2), this.coreMat);
    core.castShadow = true;
    group.add(core);

    // Casco aerodinâmico metálico (titânio/prata fria com reflexo do IBL)
    const hullMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b9cde6'),
      metalness: 0.88,
      roughness: 0.24,
    });
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 6), hullMat);
    prow.rotation.x = -Math.PI / 2;
    prow.position.z = -0.22;
    prow.castShadow = true;
    prow.receiveShadow = true;
    group.add(prow);

    const stern = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 6), hullMat);
    stern.rotation.x = Math.PI / 2;
    stern.position.z = 0.2;
    stern.castShadow = true;
    stern.receiveShadow = true;
    group.add(stern);

    // Anéis giroscópicos em ouro pálido / liga estelar
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2d4b7'),
      metalness: 0.92,
      roughness: 0.18,
      emissive: new THREE.Color('#4a7bb8'),
      emissiveIntensity: 0.25,
    });

    this.innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 12, 64), ringMat);
    this.innerRing.castShadow = true;
    this.innerRing.receiveShadow = true;
    group.add(this.innerRing);

    this.outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 12, 72), ringMat);
    this.outerRing.rotation.x = Math.PI / 3;
    this.outerRing.castShadow = true;
    this.outerRing.receiveShadow = true;
    group.add(this.outerRing);

    this.bodyGroup = group;
    this.visualRoot.add(group);
  }

  _setExternalBody(modelInstance) {
    if (this.bodyGroup) {
      this.visualRoot.remove(this.bodyGroup);
      this.bodyGroup.traverse((c) => {
        if (c.geometry && !c.userData.sharedAsset) c.geometry.dispose();
        if (c.material && !c.userData.sharedAsset) c.material.dispose();
      });
    }
    this.innerRing = null;
    this.outerRing = null;
    this.coreMat = null;
    this.bodyGroup = modelInstance;
    this.visualRoot.add(modelInstance);
  }

  applyExternalModel(modelInstance) {
    if (modelInstance) this._setExternalBody(modelInstance);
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
    this.spinTime += dt;

    const yawDelta = this.input.yaw - this.prevYaw;
    this.prevYaw = this.input.yaw;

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

    // Banking (inclinação lateral suave) ao curvar com o mouse ou strafe A/D
    const yawRate = dt > 0.0001 ? clamp(yawDelta / dt, -4, 4) : 0;
    const targetBank = clamp(yawRate * 0.08 - move.x * 0.18, -CAMERA.bankMax, CAMERA.bankMax);
    this.bankAngle = damp(this.bankAngle, targetBank, CAMERA.bankDamp, dt);
    this.visualRoot.rotation.z = this.bankAngle * 1.45;

    // Animação giroscópica dos anéis da sonda
    const spinBoost = 1 + this.surgeGlow * 2.2;
    if (this.innerRing) {
      this.innerRing.rotation.x += dt * 1.3 * spinBoost;
      this.innerRing.rotation.y += dt * 0.8 * spinBoost;
    }
    if (this.outerRing) {
      this.outerRing.rotation.z -= dt * 0.9 * spinBoost;
      this.outerRing.rotation.y -= dt * 0.5 * spinBoost;
    }

    this.surgeGlow = damp(this.surgeGlow, surging ? 1 : 0, 6, dt);
    this._updateHalo();
    this._updateCamera(dt, forward);

    return { moved: this.velocity.length() * dt, surging };
  }

  _updateHalo() {
    const scale = 1.05 + this.surgeGlow * 0.75;
    this.halo.scale.setScalar(scale);
    this.halo.material.opacity = 0.24 + this.surgeGlow * 0.38;
    this.probeLight.intensity = 2.2 + this.surgeGlow * 2.4;
    if (this.coreMat) {
      this.coreMat.emissiveIntensity = 2.1 + this.surgeGlow * 2.2;
    }
  }

  dispose() {
    this.rig.traverse((child) => {
      if (child.geometry && !child.userData.sharedAsset) child.geometry.dispose();
      if (child.material && !child.userData.sharedAsset) child.material.dispose();
    });
    this.rig.removeFromParent();
  }

  _updateCamera(dt, forward) {
    const back = forward.clone().multiplyScalar(-1);
    const localUp = LOCAL_UP.clone().applyQuaternion(this.quaternion);
    const desiredCamPos = this.rig.position
      .clone()
      .addScaledVector(back, CAMERA.followDistance)
      .addScaledVector(localUp, CAMERA.followHeight);

    this.camera.position.x = damp(this.camera.position.x, desiredCamPos.x, CAMERA.followDamp, dt);
    this.camera.position.y = damp(this.camera.position.y, desiredCamPos.y, CAMERA.followDamp, dt);
    this.camera.position.z = damp(this.camera.position.z, desiredCamPos.z, CAMERA.followDamp, dt);

    const bankQuat = new THREE.Quaternion().setFromAxisAngle(FORWARD, -this.bankAngle * 0.55);
    const desiredCamQuat = this.quaternion.clone().multiply(bankQuat);
    this.camera.quaternion.slerp(desiredCamQuat, 1 - Math.exp(-CAMERA.followDamp * dt));

    const targetFov = CAMERA.fov + this.surgeGlow * 6.5;
    const nextFov = damp(this.camera.fov, targetFov, 4, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.002) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }
}
