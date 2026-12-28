import * as THREE from 'three';
import { WORLD } from '../constants.js';
import { mulberry32, chunkSeed } from '../core/Rng.js';
import { randInt } from '../utils/MathUtils.js';
import { createNebulaCloud, disposeNebulaCloud } from './NebulaClouds.js';
import { Relic } from './Relics.js';
import { planRelicPositions } from './relicSpawn.js';
import { Shockwave } from './Shockwaves.js';
import { BlackHole } from './BlackHole.js';
import { Magnetar } from './Magnetar.js';
import { assetLoader } from '../assets/AssetLoader.js';
import { getSkyProfile } from '../data/skyProfiles.js';
import { VEILS } from '../data/veils.js';
import {
  createBinaryStar,
  createOpenCluster,
  createPlanetaryNebula,
  createProceduralAsteroidField,
  createSupernovaRemnant,
  disposeLandmark,
} from './SkyLandmarks.js';
import {
  getVeilProfile,
  getLightStageConfig,
  makeRelicKey,
  SessionRelicTracker,
} from '../core/VeilsAndLight.js';

export function chunkKey(cx, cy, cz) {
  return `${cx}|${cy}|${cz}`;
}

export class ChunkManager {
  constructor(scene, bus = null) {
    this.scene = scene;
    this.chunks = new Map();
    this.currentKey = null;
    this.activeBlackHoles = [];
    this.activeMagnetars = [];
    this.veil = 1;
    this.veilProfile = getVeilProfile(1);
    this.magnetRadius = getLightStageConfig(0).magnetRadius;
    this.relicTracker = new SessionRelicTracker();

    bus?.on('veil-changed', (veil) => this.setVeil(veil));
    bus?.on('light-stage-changed', ({ stage }) => this.setLightStage(stage));
  }

  setVeil(veil) {
    this.veil = veil;
    this.veilProfile = getVeilProfile(veil);
  }

  setLightStage(stage) {
    this.magnetRadius = getLightStageConfig(stage).magnetRadius;
  }

  _createChunk(cx, cy, cz) {
    const rng = mulberry32(chunkSeed(cx, cy, cz));
    const cKey = chunkKey(cx, cy, cz);
    const profile = this.veilProfile;
    const size = WORLD.chunkSize;
    const origin = new THREE.Vector3(cx * size, cy * size, cz * size);

    const group = new THREE.Group();
    const nebulas = [];
    const relics = [];
    const shockwaves = [];
    const landmarks = [];
    let blackHole = null;
    let magnetar = null;
    const sky = getSkyProfile(this.veil);

    const nebulaCount = randInt(rng, sky.nebulaCount.min, sky.nebulaCount.max);
    for (let i = 0; i < nebulaCount; i++) {
      const kind = rng() < sky.darkNebulaChance ? 'dark' : rng() < 0.45 ? 'reflection' : 'emission';
      const cloud = createNebulaCloud(rng, sky.nebula, { kind, opacity: sky.nebulaOpacity });
      cloud.position.set(
        origin.x + rng() * size,
        origin.y + rng() * size,
        origin.z + rng() * size,
      );
      group.add(cloud);
      nebulas.push(cloud);
    }

    const placeLandmark = (object) => {
      group.add(object);
      landmarks.push(object);
    };

    if (rng() < sky.clusterChance) {
      placeLandmark(
        createOpenCluster(
          rng,
          new THREE.Vector3(origin.x + rng() * size, origin.y + rng() * size, origin.z + rng() * size),
        ),
      );
    }
    if (rng() < sky.binaryChance) {
      placeLandmark(
        createBinaryStar(
          rng,
          new THREE.Vector3(origin.x + rng() * size, origin.y + rng() * size, origin.z + rng() * size),
        ),
      );
    }
    if (rng() < sky.planetaryChance) {
      placeLandmark(
        createPlanetaryNebula(
          rng,
          new THREE.Vector3(origin.x + rng() * size, origin.y + rng() * size, origin.z + rng() * size),
        ),
      );
    }
    if (rng() < sky.supernovaChance) {
      placeLandmark(
        createSupernovaRemnant(
          rng,
          new THREE.Vector3(origin.x + rng() * size, origin.y + rng() * size, origin.z + rng() * size),
        ),
      );
    }

    if (rng() < profile.anomalies.shockwave) {
      const pos = new THREE.Vector3(
        origin.x + rng() * size,
        origin.y + rng() * size,
        origin.z + rng() * size,
      );
      const shockwave = new Shockwave(rng, pos);
      group.add(shockwave.object3D);
      shockwaves.push(shockwave);
    }

    const blackHoleChance = Math.min(
      VEILS.maxBlackHoleChance,
      profile.anomalies.blackHole + sky.blackHoleBonus,
    );
    if (rng() < blackHoleChance) {
      const pos = new THREE.Vector3(
        origin.x + size * 0.5,
        origin.y + size * 0.5,
        origin.z + size * 0.5,
      );
      blackHole = new BlackHole(rng, pos);
      group.add(blackHole.object3D);
    }

    const relicCount = randInt(rng, WORLD.relicsPerChunk.min, WORLD.relicsPerChunk.max);
    const anchors = [
      ...nebulas.map((cloud) => cloud.position),
      ...shockwaves.map((sw) => sw.position),
    ];
    if (blackHole) anchors.push(blackHole.position);
    if (magnetar) anchors.push(magnetar.position);

    const startFocus =
      cx === 0 && cy === 0 && cz === 0 ? { x: 0, y: 0, z: 0 } : null;
    const planned = planRelicPositions({
      rng,
      origin,
      size,
      count: relicCount,
      anchors,
      startFocus,
    });

    for (let i = 0; i < relicCount; i++) {
      const relicSeed = Math.floor(rng() * 0xffffffff);
      const relicId = makeRelicKey(cKey, i);
      if (this.relicTracker.isKeyCollected(relicId)) continue;

      const plannedPos = planned[i] || {
        x: origin.x + rng() * size,
        y: origin.y + rng() * size,
        z: origin.z + rng() * size,
      };
      const pos = new THREE.Vector3(plannedPos.x, plannedPos.y, plannedPos.z);
      const relic = new Relic(mulberry32(relicSeed), pos, {
        id: relicId,
        rarityWeights: profile.rarities,
      });
      group.add(relic.object3D);
      relics.push(relic);
    }

    const pulsarChance = Math.max(profile.anomalies.magnetar, sky.pulsarChance);
    if (rng() < pulsarChance) {
      const anchor = relics[0]?.position;
      const pos = anchor
        ? anchor.clone().add(new THREE.Vector3((rng() - 0.5) * 36, (rng() - 0.5) * 28, (rng() - 0.5) * 36))
        : new THREE.Vector3(origin.x + rng() * size, origin.y + rng() * size, origin.z + rng() * size);
      magnetar = new Magnetar(rng, pos);
      group.add(magnetar.object3D);
    }

    let propsMesh = assetLoader.createChunkPropsInstancedMesh(rng, origin, size, 12);
    if (!propsMesh && rng() < sky.asteroidChance) {
      propsMesh = createProceduralAsteroidField(rng, origin, size, 10);
    }
    if (propsMesh) {
      group.add(propsMesh);
    }

    this.scene.add(group);
    return { group, nebulas, relics, shockwaves, blackHole, magnetar, propsMesh, landmarks };
  }

  _disposeChunk(chunk) {
    chunk.nebulas.forEach((n) => disposeNebulaCloud(n));
    chunk.relics.forEach((r) => r.dispose());
    chunk.shockwaves.forEach((s) => s.dispose());
    if (chunk.blackHole) chunk.blackHole.dispose();
    if (chunk.magnetar) chunk.magnetar.dispose();
    if (chunk.propsMesh) chunk.propsMesh.dispose();
    if (chunk.landmarks) {
      for (const landmark of chunk.landmarks) disposeLandmark(landmark);
    }
    this.scene.remove(chunk.group);
  }

  // Reinicia chunks ativos (ex.: quando novos modelos .glb externos terminam de carregar)
  rebuildChunks() {
    this.dispose();
    this.currentKey = null;
  }

  update(
    dt,
    elapsed,
    playerPosition,
    playerPrevPosition,
    cameraPosition = playerPosition,
    canCollect = true,
    playerSpeedRatio = 0,
  ) {
    const size = WORLD.chunkSize;
    const cx = Math.floor(playerPosition.x / size);
    const cy = Math.floor(playerPosition.y / size);
    const cz = Math.floor(playerPosition.z / size);
    const key = chunkKey(cx, cy, cz);

    if (key !== this.currentKey) {
      this.currentKey = key;
      const keep = new Set();
      const r = WORLD.loadRadius;
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dz = -r; dz <= r; dz++) {
            const kx = cx + dx;
            const ky = cy + dy;
            const kz = cz + dz;
            const k = chunkKey(kx, ky, kz);
            keep.add(k);
            if (!this.chunks.has(k)) {
              this.chunks.set(k, this._createChunk(kx, ky, kz));
            }
          }
        }
      }
      for (const [k, chunk] of this.chunks) {
        if (!keep.has(k)) {
          this._disposeChunk(chunk);
          this.chunks.delete(k);
        }
      }
    }

    const collectedThisFrame = [];
    this.activeBlackHoles = [];
    this.activeMagnetars = [];
    for (const chunk of this.chunks.values()) {
      for (const relic of chunk.relics) {
        const justCollected = relic.update(
          dt,
          elapsed,
          playerPosition,
          playerPrevPosition,
          this.magnetRadius,
          canCollect,
          cameraPosition,
          playerSpeedRatio,
        );
        if (canCollect && justCollected) {
          if (relic.id) this.relicTracker.markKeyCollected(relic.id);
          collectedThisFrame.push(relic);
        }
      }
      for (const sw of chunk.shockwaves) {
        sw.update(dt, elapsed);
      }
      if (chunk.blackHole) {
        chunk.blackHole.update(dt, elapsed, cameraPosition);
        this.activeBlackHoles.push(chunk.blackHole);
      }
      if (chunk.magnetar) {
        chunk.magnetar.update(dt, elapsed);
        this.activeMagnetars.push(chunk.magnetar);
      }
      if (chunk.landmarks) {
        for (const landmark of chunk.landmarks) {
          if (landmark.userData?.spin) landmark.rotation.z += landmark.userData.spin * dt;
        }
      }
    }

    for (const relic of collectedThisFrame) {
      this._removeRelicFromScene(relic);
    }

    return collectedThisFrame;
  }

  _removeRelicFromScene(relic) {
    for (const chunk of this.chunks.values()) {
      const idx = chunk.relics.indexOf(relic);
      if (idx !== -1) {
        chunk.group.remove(relic.object3D);
        relic.dispose();
        chunk.relics.splice(idx, 1);
        return;
      }
    }
  }

  dispose() {
    for (const chunk of this.chunks.values()) {
      this._disposeChunk(chunk);
    }
    this.chunks.clear();
  }

  getBlackHolePull(playerPosition) {
    for (const bh of this.activeBlackHoles) {
      const pull = bh.getPull(playerPosition);
      if (pull) return pull;
    }
    return null;
  }

  getMagnetarPulseCollision(playerPosition) {
    for (const m of this.activeMagnetars) {
      if (m.checkPulseCollision(playerPosition)) return true;
    }
    return false;
  }

  getActiveBlackHoles() {
    return this.activeBlackHoles;
  }

  getActiveMagnetars() {
    return this.activeMagnetars;
  }

  getActiveRelics() {
    const all = [];
    for (const chunk of this.chunks.values()) all.push(...chunk.relics);
    return all;
  }

  getActiveShockwaves() {
    const all = [];
    for (const chunk of this.chunks.values()) all.push(...chunk.shockwaves);
    return all;
  }
}
