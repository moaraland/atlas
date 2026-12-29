import * as THREE from 'three';
import { createDiffractionTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { RARITY, PLAYER, RELIC } from '../constants.js';
import { pickWeighted, randRange, distToSegment } from '../utils/MathUtils.js';
import { assetLoader } from '../assets/AssetLoader.js';
import {
  magnetPullDistance,
  relicApproachFactor,
  relicApproachWarmth,
  relicBeaconWorldSize,
  shouldCollectRelic,
} from './relicLogic.js';

const WARM_HALO = new THREE.Color('#ffe6b0');

const NAME_A = [
  'Eco', 'Sussurro', 'Fragmento', 'Vestígio', 'Suspiro', 'Memória',
  'Cinza', 'Véu', 'Miragem', 'Pulso', 'Resquício', 'Lampejo',
  'Orvalho', 'Brilho', 'Névoa', 'Rastro', 'Ressonância', 'Centelha',
  'Prisma', 'Reflexo', 'Sombras', 'Cristal', 'Lótus', 'Aurora',
];
const NAME_B = [
  'da Deriva', 'do Vazio', 'Silencioso', 'Distante', 'Perdido',
  'Esquecido', 'da Poeira', 'Estelar', 'Antigo', 'Errante', 'sem Nome', 'do Além',
  'do Horizonte', 'da Nebulosa', 'do Éter', 'do Abismo', 'do Infinito', 'do Cosmos',
  'Flutuante', 'Lunar', 'das Marés', 'do Crepúsculo', 'do Silêncio', 'da Aurora',
];

function generateRelicName(rng) {
  const a = NAME_A[Math.floor(rng() * NAME_A.length)];
  const b = NAME_B[Math.floor(rng() * NAME_B.length)];
  return `${a} ${b}`;
}

const RARITY_ENTRIES = Object.entries(RARITY).map(([key, v]) => ({ key, weight: v.weight }));

export function pickRarity(rng, rarityWeights = null) {
  if (rarityWeights) {
    const entries = Object.keys(RARITY).map((key) => ({
      key,
      weight: rarityWeights[key] ?? RARITY[key].weight,
    }));
    return pickWeighted(rng, entries);
  }
  return pickWeighted(rng, RARITY_ENTRIES);
}

// Geometrias compartilhadas entre relíquias para reduzir alocação e uso de VRAM nos chunks
let sharedGeos = null;
function getSharedGeos() {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    comumOuter: new THREE.TorusGeometry(1.0, 0.055, 16, 64),
    comumInner: new THREE.TorusGeometry(0.66, 0.032, 14, 52),
    comumSeed: new THREE.OctahedronGeometry(0.22, 0),
    raroCrystal: new THREE.OctahedronGeometry(0.64, 0),
    raroCage: new THREE.TorusGeometry(0.92, 0.026, 12, 56),
    epicaCore: new THREE.SphereGeometry(0.46, 28, 24),
    epicaCrown: new THREE.TorusGeometry(0.84, 0.028, 14, 64),
    epicaShard: new THREE.OctahedronGeometry(0.11, 0),
  };
  return sharedGeos;
}

export class Relic {
  constructor(rng, position, options = {}) {
    this.id = options.id ?? null;
    this.rarity = pickRarity(rng, options.rarityWeights ?? null);
    this.config = RARITY[this.rarity];
    this.name = generateRelicName(rng);
    this.lightValue = this.config.light;
    this.collected = false;

    this.position = position.clone();
    this.spinAxis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    this.spinSpeed = randRange(rng, 0.22, 0.52);
    this.bobPhase = rng() * Math.PI * 2;
    this.satellites = null;
    this.ownedMaterials = [];

    this.object3D = this._buildVisual(rng);
    this.object3D.position.copy(this.position);
  }

  _trackMat(mat) {
    this.ownedMaterials.push(mat);
    return mat;
  }

  _buildVisual(rng) {
    const group = new THREE.Group();
    const color = new THREE.Color(this.config.color);
    const geos = getSharedGeos();

    // Tenta usar modelo .glb externo se disponível em public/models/relics/
    const externalKey = `relic-${this.rarity}`;
    const externalModel = assetLoader.instantiateModel(externalKey, 1.9, {
      emissiveTint: color,
      emissiveBoost: this.rarity === 'epica' ? 1.5 : 1.0,
      fog: false,
    });

    if (externalModel) {
      externalModel.rotation.set(rng() * Math.PI, rng() * Math.PI, 0);
      group.add(externalModel);
      group.userData.spinPart = externalModel;
    } else if (this.rarity === 'comum') {
      // Astrolábio metálico antigo com pérola emissiva central
      const spinGroup = new THREE.Group();
      const pbrProps = assetLoader.getPbrMaterialProps('metal');

      const metalMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          color: color.clone().lerp(new THREE.Color('#fff1d0'), 0.35),
          emissive: color,
          emissiveIntensity: 0.78,
          metalness: 0.92,
          roughness: 0.22,
          fog: false,
          ...pbrProps,
        }),
      );

      const coreMat = this._trackMat(
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#fff8e8'),
          emissive: color,
          emissiveIntensity: 2.0,
          roughness: 0.12,
          clearcoat: 1.0,
          fog: false,
        }),
      );

      const outerRing = new THREE.Mesh(geos.comumOuter, metalMat);
      outerRing.castShadow = true;
      outerRing.receiveShadow = true;
      spinGroup.add(outerRing);

      const innerRing = new THREE.Mesh(geos.comumInner, metalMat);
      innerRing.rotation.x = Math.PI / 2.6;
      innerRing.rotation.y = 0.5;
      innerRing.castShadow = true;
      spinGroup.add(innerRing);
      group.userData.counterSpinPart = innerRing;

      const seed = new THREE.Mesh(geos.comumSeed, coreMat);
      spinGroup.add(seed);

      spinGroup.rotation.x = rng() * Math.PI;
      group.add(spinGroup);
      group.userData.spinPart = spinGroup;
    } else if (this.rarity === 'raro') {
      // Cristal facetado iridescente engastado em meridianos metálicos
      const spinGroup = new THREE.Group();
      const pbrProps = assetLoader.getPbrMaterialProps('crystal');

      const crystalMat = this._trackMat(
        new THREE.MeshPhysicalMaterial({
          color: color.clone().lerp(new THREE.Color('#e8fffb'), 0.3),
          emissive: color,
          emissiveIntensity: 1.35,
          metalness: 0.12,
          roughness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          iridescence: 0.85,
          iridescenceIOR: 1.4,
          fog: false,
          ...pbrProps,
        }),
      );

      const frameMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#cfeef0'),
          emissive: color,
          emissiveIntensity: 0.55,
          metalness: 0.9,
          roughness: 0.2,
          fog: false,
        }),
      );

      const crystal = new THREE.Mesh(geos.raroCrystal, crystalMat);
      crystal.castShadow = true;
      spinGroup.add(crystal);

      const meridianA = new THREE.Mesh(geos.raroCage, frameMat);
      meridianA.rotation.x = Math.PI / 4;
      const meridianB = new THREE.Mesh(geos.raroCage, frameMat);
      meridianB.rotation.y = Math.PI / 2;
      meridianB.rotation.x = -Math.PI / 4;
      const cageGroup = new THREE.Group();
      cageGroup.add(meridianA, meridianB);
      spinGroup.add(cageGroup);
      group.userData.counterSpinPart = cageGroup;

      group.add(spinGroup);
      group.userData.spinPart = spinGroup;
    } else {
      // Relíquia Épica: orbe incandescente + coroas orbitais + fragmentos cristalinos
      const spinGroup = new THREE.Group();

      const orbMat = this._trackMat(
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#f7ebff'),
          emissive: color,
          emissiveIntensity: 2.35,
          roughness: 0.1,
          metalness: 0.15,
          clearcoat: 1.0,
          iridescence: 1.0,
          fog: false,
        }),
      );
      const core = new THREE.Mesh(geos.epicaCore, orbMat);
      spinGroup.add(core);

      const crownMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#f2dcff'),
          emissive: color,
          emissiveIntensity: 1.05,
          metalness: 0.94,
          roughness: 0.16,
          fog: false,
        }),
      );
      const crownA = new THREE.Mesh(geos.epicaCrown, crownMat);
      crownA.rotation.x = Math.PI / 3;
      const crownB = new THREE.Mesh(geos.epicaCrown, crownMat);
      crownB.scale.setScalar(1.18);
      crownB.rotation.x = -Math.PI / 3.2;
      crownB.rotation.z = 0.6;
      const crownGroup = new THREE.Group();
      crownGroup.add(crownA, crownB);
      spinGroup.add(crownGroup);
      group.userData.counterSpinPart = crownGroup;

      group.add(spinGroup);
      group.userData.spinPart = spinGroup;

      const shardMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#ffffff'),
          emissive: color,
          emissiveIntensity: 2.1,
          metalness: 0.5,
          roughness: 0.15,
          fog: false,
        }),
      );

      this.satellites = [];
      const count = 7;
      for (let i = 0; i < count; i++) {
        const shard = new THREE.Mesh(geos.epicaShard, shardMat);
        shard.scale.setScalar(0.85 + rng() * 0.55);
        const radius = 1.2 + rng() * 0.55;
        const speed = randRange(rng, 0.4, 0.85) * (rng() > 0.5 ? 1 : -1);
        const angle0 = rng() * Math.PI * 2;
        const tilt = rng() * Math.PI;
        group.add(shard);
        this.satellites.push({ mesh: shard, radius, speed, angle0, tilt });
      }
    }

    const haloMaterial = this._trackMat(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(1.35),
        color: color.clone().multiplyScalar(1.28),
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.halo = new THREE.Sprite(haloMaterial);
    this.haloBaseScale = RELIC.haloBaseScale[this.rarity] ?? RELIC.haloBaseScale.comum;
    this.halo.scale.setScalar(this.haloBaseScale);
    this.haloColor = color.clone().multiplyScalar(1.28);
    group.add(this.halo);

    const diffractionMaterial = this._trackMat(
      new THREE.SpriteMaterial({
        map: createDiffractionTexture(),
        color: color.clone().lerp(new THREE.Color('#fff6dc'), 0.28).multiplyScalar(1.2),
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        rotation: rng() * Math.PI,
      }),
    );
    this.diffraction = new THREE.Sprite(diffractionMaterial);
    this.diffractionBaseScale = RELIC.diffractionScale[this.rarity] ?? RELIC.diffractionScale.comum;
    this.diffraction.scale.set(this.diffractionBaseScale, this.diffractionBaseScale, 1);
    group.add(this.diffraction);

    return group;
  }

  update(
    dt,
    elapsed,
    playerPosition,
    playerPrevPosition,
    magnetRadius = PLAYER.magnetRadius,
    canCollect = true,
    cameraPosition = playerPosition,
    playerSpeedRatio = 0,
  ) {
    if (this.collected) return false;

    const spinPart = this.object3D.userData.spinPart;
    if (spinPart) spinPart.rotateOnAxis(this.spinAxis, this.spinSpeed * dt);

    const counterSpin = this.object3D.userData.counterSpinPart;
    if (counterSpin) {
      counterSpin.rotation.y -= this.spinSpeed * 1.4 * dt;
      counterSpin.rotation.z += this.spinSpeed * 0.7 * dt;
    }

    if (this.satellites) {
      for (const sat of this.satellites) {
        const angle = sat.angle0 + elapsed * sat.speed;
        sat.mesh.position.set(
          Math.cos(angle) * sat.radius,
          Math.sin(angle * 0.7 + sat.tilt) * sat.radius * 0.42,
          Math.sin(angle) * sat.radius,
        );
        sat.mesh.rotation.x += dt * 1.5;
        sat.mesh.rotation.y += dt * 1.1;
      }
    }

    const toPlayer = playerPosition.clone().sub(this.position);
    const dist = toPlayer.length();

    if (canCollect) {
      const sweepDist = playerPrevPosition
        ? distToSegment(this.position, playerPrevPosition, playerPosition)
        : dist;

      if (shouldCollectRelic(sweepDist, RELIC.collectRadius)) {
        this.collected = true;
        return true;
      }

      const pull = magnetPullDistance({
        dist,
        magnetRadius,
        magnetStrength: RELIC.magnetStrength,
        speedRatio: playerSpeedRatio,
        dt,
      });
      if (pull > 0) {
        this.position.addScaledVector(toPlayer.normalize(), pull);
      }
    }

    const bob = Math.sin(elapsed * 0.6 + this.bobPhase) * 0.4;
    this.object3D.position.copy(this.position);
    this.object3D.position.y += bob;

    const camDist = cameraPosition ? cameraPosition.distanceTo(this.object3D.position) : dist;
    const approach = relicApproachFactor(dist);
    const pulse = 0.86 + 0.22 * Math.sin(elapsed * 1.4 + this.bobPhase);
    const haloSize = relicBeaconWorldSize({
      distance: camDist,
      baseScale: this.haloBaseScale * pulse,
      approachFactor: approach,
    });
    const diffractionSize = relicBeaconWorldSize({
      distance: camDist,
      baseScale: this.diffractionBaseScale * (0.94 + 0.08 * pulse),
      approachFactor: approach,
    });

    const distCalm = 1 - 0.3 * THREE.MathUtils.smoothstep(camDist, 240, 1000);

    this.halo.scale.setScalar(haloSize);
    this.halo.material.opacity = (0.36 + 0.14 * pulse) * distCalm + approach * 0.2;
    this.halo.material.color.copy(this.haloColor).lerp(WARM_HALO, relicApproachWarmth(approach));

    this.diffraction.scale.set(diffractionSize, diffractionSize, 1);
    this.diffraction.material.opacity = (0.42 + 0.13 * pulse) * distCalm + approach * 0.18;
    this.diffraction.material.rotation += dt * (0.12 + approach * 0.18);
    this.diffraction.material.color
      .copy(this.haloColor)
      .lerp(WARM_HALO, relicApproachWarmth(approach) * 0.85);

    return false;
  }

  dispose() {
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
  }
}
