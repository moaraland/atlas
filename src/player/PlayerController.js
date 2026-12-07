import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { PALETTE, PLAYER, CAMERA } from '../constants.js';
import { LIGHT_CAPS, LIGHT_PULSE, LIGHT_HUSH } from '../data/lightStages.js';
import { getLightStageConfig } from '../core/VeilsAndLight.js';
import { damp, clamp, lerp } from '../utils/MathUtils.js';
import { assetLoader } from '../assets/AssetLoader.js';

const FORWARD = new THREE.Vector3(0, 0, -1);
const RIGHT = new THREE.Vector3(1, 0, 0);
const LOCAL_UP = new THREE.Vector3(0, 1, 0);

export class PlayerController {
  constructor(scene, camera, input, bus = null) {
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
    this.ringMat = null;
    this.innerRing = null;
    this.outerRing = null;

    this.lightStage = 0;
    this.stageConfig = getLightStageConfig(0);
    this.hushed = false;
    this.hushBlend = 0;
    this.awakenPulseTime = -1;
    this.awakenPulseAmp = 0;

    this._curHaloBaseScale = this.stageConfig.haloBaseScale;
    this._curHaloScaleMult = this.stageConfig.haloScaleMult;
    this._curHaloBaseOpacity = this.stageConfig.haloBaseOpacity;
    this._curHaloSurgeOpacity = this.stageConfig.haloSurgeOpacity;
    this._curHaloTint = new THREE.Color(this.stageConfig.haloTint);
    this._targetHaloTint = new THREE.Color(this.stageConfig.haloTint);
    this._curProbeLightIntensity = this.stageConfig.probeLightIntensity;
    this._curProbeLightDistance = this.stageConfig.probeLightDistance;
    this._curCoreBase = this.stageConfig.coreEmissiveBase;
    this._curCoreSurgeMax = this.stageConfig.coreEmissiveSurgeMax;
    this._curRingEmissive = this.stageConfig.ringEmissiveIntensity;
    this._curRingColor = new THREE.Color(this.stageConfig.ringEmissiveColor);
    this._targetRingColor = new THREE.Color(this.stageConfig.ringEmissiveColor);
    this._curRingSpinMult = this.stageConfig.ringSpinMult;

    const externalModel = assetLoader.instantiateModel('player', 1.1);
    if (externalModel) {
      this._setExternalBody(externalModel);
    } else {
      this._buildProceduralBody();
    }

    // Luz local da sonda para iluminar relíquias próximas com reflexos PBR
    this.probeLight = new THREE.PointLight(
      PALETTE.playerGlow,
      this.stageConfig.probeLightIntensity,
      this.stageConfig.probeLightDistance,
      1.7,
    );
    this.rig.add(this.probeLight);

    const haloMaterial = new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.6),
      color: new THREE.Color(this.stageConfig.haloTint).multiplyScalar(1.2),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: this.stageConfig.haloBaseOpacity,
    });
    this.halo = new THREE.Sprite(haloMaterial);
    this.halo.scale.setScalar(this.stageConfig.haloBaseScale);
    this.rig.add(this.halo);

    scene.add(this.rig);

    bus?.on('light-stage-changed', ({ stage }) => this.setLightStage(stage));
    bus?.on('hush-changed', (hushed) => this.setHushed(hushed));
  }

  setLightStage(stage, { triggerPulse = true } = {}) {
    this.stageConfig = getLightStageConfig(stage);
    this.lightStage = this.stageConfig.stage;
    this._targetHaloTint.set(this.stageConfig.haloTint);
    this._targetRingColor.set(this.stageConfig.ringEmissiveColor);
    if (triggerPulse && this.lightStage > 0) {
      this.awakenPulseTime = 0;
    }
  }

  setHushed(hushed) {
    this.hushed = Boolean(hushed);
  }

  getAwakenPulseAmp() {
    return this.awakenPulseAmp;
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
    this.ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2d4b7'),
      metalness: 0.92,
      roughness: 0.18,
      emissive: new THREE.Color(this.stageConfig.ringEmissiveColor),
      emissiveIntensity: this.stageConfig.ringEmissiveIntensity,
    });

    this.innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 12, 64), this.ringMat);
    this.innerRing.castShadow = true;
    this.innerRing.receiveShadow = true;
    group.add(this.innerRing);

    this.outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 12, 72), this.ringMat);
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
        if (c.material && !c.userData.sharedAsset) {
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          mats.forEach((m) => {
            if (!m.userData?.sharedAsset) m.dispose();
          });
        }
      });
    }
    this.innerRing = null;
    this.outerRing = null;
    this.coreMat = null;
    this.ringMat = null;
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
    const spinBoost = (1 + this.surgeGlow * 2.2) * this._curRingSpinMult;
    if (this.innerRing) {
      this.innerRing.rotation.x += dt * 1.3 * spinBoost;
      this.innerRing.rotation.y += dt * 0.8 * spinBoost;
    }
    if (this.outerRing) {
      this.outerRing.rotation.z -= dt * 0.9 * spinBoost;
      this.outerRing.rotation.y -= dt * 0.5 * spinBoost;
    }

    this.surgeGlow = damp(this.surgeGlow, surging ? 1 : 0, 6, dt);
    this._updateHalo(dt);
    this._updateCamera(dt, forward);

    return { moved: this.velocity.length() * dt, surging };
  }

  _updateAwakenPulse(dt) {
    if (this.awakenPulseTime < 0) {
      this.awakenPulseAmp = 0;
      return 0;
    }
    this.awakenPulseTime += dt;
    if (this.awakenPulseTime >= LIGHT_PULSE.durationSec) {
      this.awakenPulseTime = -1;
      this.awakenPulseAmp = 0;
      return 0;
    }

    let raw;
    if (this.awakenPulseTime < LIGHT_PULSE.attackSec) {
      const u = this.awakenPulseTime / LIGHT_PULSE.attackSec;
      raw = u * u * (3 - 2 * u);
    } else {
      const u = (this.awakenPulseTime - LIGHT_PULSE.attackSec) / LIGHT_PULSE.decaySec;
      raw = Math.exp(-u * 3.6) * (1 - u);
    }

    const hushPulseMult = lerp(1, LIGHT_HUSH.pulseAmpMult, this.hushBlend);
    this.awakenPulseAmp = clamp(raw * hushPulseMult, 0, 1);
    return this.awakenPulseAmp;
  }

  _updateHalo(dt) {
    const cfg = this.stageConfig;
    const stageLambda = 2.6;
    const colorStep = 1 - Math.exp(-stageLambda * dt);

    this.hushBlend = damp(this.hushBlend, this.hushed ? 1 : 0, LIGHT_HUSH.dampLambda, dt);
    const pulse = this._updateAwakenPulse(dt);

    this._curHaloBaseScale = damp(this._curHaloBaseScale, cfg.haloBaseScale, stageLambda, dt);
    this._curHaloScaleMult = damp(this._curHaloScaleMult, cfg.haloScaleMult, stageLambda, dt);
    this._curHaloBaseOpacity = damp(this._curHaloBaseOpacity, cfg.haloBaseOpacity, stageLambda, dt);
    this._curHaloSurgeOpacity = damp(this._curHaloSurgeOpacity, cfg.haloSurgeOpacity, stageLambda, dt);
    this._curHaloTint.lerp(this._targetHaloTint, colorStep);
    this._curProbeLightIntensity = damp(
      this._curProbeLightIntensity,
      cfg.probeLightIntensity,
      stageLambda,
      dt,
    );
    this._curProbeLightDistance = damp(
      this._curProbeLightDistance,
      cfg.probeLightDistance,
      stageLambda,
      dt,
    );
    this._curCoreBase = damp(this._curCoreBase, cfg.coreEmissiveBase, stageLambda, dt);
    this._curCoreSurgeMax = damp(this._curCoreSurgeMax, cfg.coreEmissiveSurgeMax, stageLambda, dt);
    this._curRingEmissive = damp(this._curRingEmissive, cfg.ringEmissiveIntensity, stageLambda, dt);
    this._curRingColor.lerp(this._targetRingColor, colorStep);
    this._curRingSpinMult = damp(this._curRingSpinMult, cfg.ringSpinMult, stageLambda, dt);

    // A. Elementos universais (ativos também com probe.glb)
    const surgeScaleAdd = this.surgeGlow * (0.75 + (this._curHaloScaleMult - 1) * 0.45);
    const haloScale = Math.min(
      LIGHT_CAPS.haloMaxScale,
      (this._curHaloBaseScale + surgeScaleAdd) * (1 + LIGHT_PULSE.haloScaleBoost * pulse),
    );
    this.halo.scale.setScalar(haloScale);

    const baseHaloOpacity = lerp(
      this._curHaloBaseOpacity,
      this._curHaloSurgeOpacity,
      this.surgeGlow,
    );
    const haloOpacity =
      Math.min(LIGHT_CAPS.haloMaxOpacity, baseHaloOpacity + LIGHT_PULSE.haloOpacityBoost * pulse) *
      lerp(1, LIGHT_HUSH.haloOpacityMult, this.hushBlend);
    this.halo.material.opacity = haloOpacity;
    this.halo.material.color.copy(this._curHaloTint).multiplyScalar(1.2);

    const baseLightInt = Math.min(
      LIGHT_CAPS.probeLightMaxIntensity,
      this._curProbeLightIntensity + this.surgeGlow * 2.4,
    );
    const probeLightInt =
      Math.min(
        LIGHT_CAPS.probeLightMaxIntensity,
        baseLightInt * (1 + LIGHT_PULSE.probeLightBoost * pulse),
      ) * lerp(1, LIGHT_HUSH.probeLightMult, this.hushBlend);
    this.probeLight.intensity = probeLightInt;
    this.probeLight.distance = this._curProbeLightDistance;

    // B. Reforço do corpo procedural (somente quando não há probe.glb)
    const bodyHushMult = lerp(1, LIGHT_HUSH.bodyEmissiveMult, this.hushBlend);
    if (this.coreMat) {
      const coreInt = lerp(this._curCoreBase, this._curCoreSurgeMax, this.surgeGlow);
      this.coreMat.emissiveIntensity = coreInt * bodyHushMult;
    }
    if (this.ringMat) {
      this.ringMat.emissiveIntensity = this._curRingEmissive * bodyHushMult;
      this.ringMat.emissive.copy(this._curRingColor);
    }
  }

  dispose() {
    this.rig.traverse((child) => {
      if (child.geometry && !child.userData.sharedAsset) child.geometry.dispose();
      if (child.material && !child.userData.sharedAsset) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m.userData?.sharedAsset) m.dispose();
        });
      }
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
