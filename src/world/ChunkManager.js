import * as THREE from 'three';
import { LANDMARK, WORLD } from '../constants.js';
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
import {
  appearFade,
  canPlaceLandmark,
  landmarkFadeOpacity,
  planChunkLandmarkCandidate,
  planOpeningBlackHole,
  shouldPersistLandmark,
  suppressDeepSkyCopy,
} from './landmarkPlacement.js';
import { applyLandmarkFade } from './landmarkFade.js';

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
    this.heldLandmarks = new Map();
    this.openingBlackHole = null;
    this.sessionStart = {
      position: { x: 0, y: 0, z: 0 },
      forward: { x: 0, y: 0, z: -1 },
    };
    this.landmarkClock = 0;
    this.deepSkyRef = null;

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

  setSessionStart(position, forward) {
    this.sessionStart = {
      position: { x: position.x, y: position.y, z: position.z },
      forward: { x: forward.x, y: forward.y, z: forward.z },
    };
  }

  bindDeepSky(deepSky) {
    this.deepSkyRef = deepSky;
  }

  _occupiedLandmarks(cameraPosition) {
    // Céu profundo entra só como referência de fade; o espaçamento vale entre marcos de mundo.
    const occupied = [];
    if (this.openingBlackHole) {
      occupied.push({
        type: 'blackHole',
        source: 'opening',
        position: this.openingBlackHole.position,
      });
    }
    for (const chunk of this.chunks.values()) {
      if (chunk.blackHole) {
        occupied.push({ type: 'blackHole', source: 'chunk', position: chunk.blackHole.position });
      }
      if (chunk.magnetar) {
        occupied.push({ type: 'magnetar', source: 'chunk', position: chunk.magnetar.position });
      }
    }
    for (const held of this.heldLandmarks.values()) {
      if (held.blackHole) {
        occupied.push({ type: 'blackHole', source: 'held', position: held.blackHole.position });
      }
      if (held.magnetar) {
        occupied.push({ type: 'magnetar', source: 'held', position: held.magnetar.position });
      }
    }
    return occupied;
  }

  _ensureOpeningBlackHole(cameraPosition) {
    if (this.openingBlackHole) return;
    // O céu profundo some quando o marco de mundo entra em vista; não empurra a abertura.
    const planned = planOpeningBlackHole({
      origin: this.sessionStart.position,
      forward: this.sessionStart.forward,
      occupied: [],
    });
    const rng = mulberry32(0x51f15e);
    const pos = new THREE.Vector3(planned.position.x, planned.position.y, planned.position.z);
    this.openingBlackHole = new BlackHole(rng, pos);
    this.openingBlackHole.object3D.userData.bornAt = this.landmarkClock;
    this.openingBlackHole.object3D.userData.landmarkSource = 'opening';
    this.scene.add(this.openingBlackHole.object3D);
  }

  _createChunk(cx, cy, cz, cameraPosition) {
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
    const held = this.heldLandmarks.get(cKey);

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
    const wantsBlackHole = rng() < blackHoleChance;
    const blackHolePos = new THREE.Vector3(
      origin.x + size * 0.5,
      origin.y + size * 0.5,
      origin.z + size * 0.5,
    );
    if (wantsBlackHole) {
      const spawned = new BlackHole(rng, blackHolePos);
      spawned.object3D.userData.bornAt = this.landmarkClock;
      spawned.object3D.userData.chunkKey = cKey;
      const occupied = this._occupiedLandmarks(cameraPosition);
      if (held?.blackHole) {
        spawned.dispose();
        blackHole = held.blackHole;
        group.add(blackHole.object3D);
      } else if (canPlaceLandmark({ type: 'blackHole', position: blackHolePos, occupied })) {
        blackHole = spawned;
        group.add(blackHole.object3D);
      } else {
        spawned.dispose();
      }
    } else if (held?.blackHole) {
      blackHole = held.blackHole;
      group.add(blackHole.object3D);
    }

    const relicCount = randInt(rng, WORLD.relicsPerChunk.min, WORLD.relicsPerChunk.max);
    const anchors = [
      ...nebulas.map((cloud) => cloud.position),
      ...shockwaves.map((sw) => sw.position),
    ];
    if (wantsBlackHole || blackHole) anchors.push(blackHolePos);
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
    const wantsMagnetar = rng() < pulsarChance;
    if (wantsMagnetar) {
      const anchor = relics[0]?.position;
      const candidate = planChunkLandmarkCandidate({
        type: 'magnetar',
        origin,
        size,
        rng,
        relicAnchor: anchor,
      });
      const pos = new THREE.Vector3(candidate.x, candidate.y, candidate.z);
      const spawned = new Magnetar(rng, pos);
      spawned.object3D.userData.bornAt = this.landmarkClock;
      spawned.object3D.userData.chunkKey = cKey;
      const occupied = this._occupiedLandmarks(cameraPosition);
      if (held?.magnetar) {
        spawned.dispose();
        magnetar = held.magnetar;
        group.add(magnetar.object3D);
      } else if (canPlaceLandmark({ type: 'magnetar', position: pos, occupied })) {
        magnetar = spawned;
        group.add(magnetar.object3D);
      } else {
        spawned.dispose();
      }
    } else if (held?.magnetar) {
      magnetar = held.magnetar;
      group.add(magnetar.object3D);
    }

    if (held) this.heldLandmarks.delete(cKey);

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

  _detachLandmark(object3D) {
    if (!object3D) return;
    object3D.parent?.remove(object3D);
    this.scene.add(object3D);
  }

  _disposeChunk(chunk, cameraPosition, { allowHold = true } = {}) {
    chunk.nebulas.forEach((n) => disposeNebulaCloud(n));
    chunk.relics.forEach((r) => r.dispose());
    chunk.shockwaves.forEach((s) => s.dispose());
    if (chunk.propsMesh) chunk.propsMesh.dispose();
    if (chunk.landmarks) {
      for (const landmark of chunk.landmarks) disposeLandmark(landmark);
    }

    const cam = cameraPosition || { x: 0, y: 0, z: 0 };
    const key = chunk.blackHole?.object3D.userData.chunkKey || chunk.magnetar?.object3D.userData.chunkKey;
    const hold = { blackHole: null, magnetar: null };

    if (chunk.blackHole) {
      const dist = chunk.blackHole.position.distanceTo(cam);
      if (allowHold && shouldPersistLandmark(dist)) {
        this._detachLandmark(chunk.blackHole.object3D);
        hold.blackHole = chunk.blackHole;
      } else {
        chunk.blackHole.dispose();
      }
    }
    if (chunk.magnetar) {
      const dist = chunk.magnetar.position.distanceTo(cam);
      if (allowHold && shouldPersistLandmark(dist)) {
        this._detachLandmark(chunk.magnetar.object3D);
        hold.magnetar = chunk.magnetar;
      } else {
        chunk.magnetar.dispose();
      }
    }

    if (key && (hold.blackHole || hold.magnetar)) {
      this.heldLandmarks.set(key, hold);
    }

    this.scene.remove(chunk.group);
  }

  rebuildChunks() {
    this.dispose();
    this.currentKey = null;
  }

  _landmarkFade(object3D, position, cameraPosition) {
    const dist = position.distanceTo(cameraPosition);
    const bornAt = object3D.userData.bornAt ?? 0;
    const fade = landmarkFadeOpacity(dist) * appearFade(this.landmarkClock - bornAt);
    applyLandmarkFade(object3D, fade);
    return fade;
  }

  _updateHeldLandmarks(dt, elapsed, cameraPosition) {
    for (const [key, held] of this.heldLandmarks) {
      let keep = false;
      if (held.blackHole) {
        held.blackHole.update(dt, elapsed, cameraPosition);
        const fade = this._landmarkFade(held.blackHole.object3D, held.blackHole.position, cameraPosition);
        if (shouldPersistLandmark(held.blackHole.position.distanceTo(cameraPosition)) && fade > 0.01) {
          keep = true;
          this.activeBlackHoles.push(held.blackHole);
        } else {
          this.scene.remove(held.blackHole.object3D);
          held.blackHole.dispose();
          held.blackHole = null;
        }
      }
      if (held.magnetar) {
        held.magnetar.update(dt, elapsed);
        const fade = this._landmarkFade(held.magnetar.object3D, held.magnetar.position, cameraPosition);
        if (shouldPersistLandmark(held.magnetar.position.distanceTo(cameraPosition)) && fade > 0.01) {
          keep = true;
          this.activeMagnetars.push(held.magnetar);
        } else {
          this.scene.remove(held.magnetar.object3D);
          held.magnetar.dispose();
          held.magnetar = null;
        }
      }
      if (!keep) this.heldLandmarks.delete(key);
    }
  }

  _syncDeepSky(cameraPosition, dt = 0.016) {
    if (!this.deepSkyRef) return;
    const world = [];
    for (const bh of this.activeBlackHoles) {
      world.push({ type: 'blackHole', position: bh.position });
    }
    for (const mag of this.activeMagnetars) {
      world.push({ type: 'magnetar', position: mag.position });
    }
    const hideBH = suppressDeepSkyCopy({
      type: 'blackHole',
      cameraPosition,
      worldLandmarks: world,
    });
    const hideMag = suppressDeepSkyCopy({
      type: 'magnetar',
      cameraPosition,
      worldLandmarks: world,
    });
    const prev = this.deepSkyRef.skyFade || { blackHole: 1, magnetar: 1 };
    const step = Math.min(1, Math.max(0.02, dt) * 1.8);
    const nextBH = hideBH ? Math.max(0, prev.blackHole - step) : Math.min(1, prev.blackHole + step);
    const nextMag = hideMag ? Math.max(0, prev.magnetar - step) : Math.min(1, prev.magnetar + step);
    this.deepSkyRef.setSkyLandmarkFade({ blackHole: nextBH, magnetar: nextMag });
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
    this.landmarkClock += dt;
    this._ensureOpeningBlackHole(cameraPosition);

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
              this.chunks.set(k, this._createChunk(kx, ky, kz, cameraPosition));
            }
          }
        }
      }
      for (const [k, chunk] of this.chunks) {
        if (!keep.has(k)) {
          this._disposeChunk(chunk, cameraPosition, { allowHold: true });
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
        this._landmarkFade(chunk.blackHole.object3D, chunk.blackHole.position, cameraPosition);
        this.activeBlackHoles.push(chunk.blackHole);
      }
      if (chunk.magnetar) {
        chunk.magnetar.update(dt, elapsed);
        this._landmarkFade(chunk.magnetar.object3D, chunk.magnetar.position, cameraPosition);
        this.activeMagnetars.push(chunk.magnetar);
      }
      if (chunk.landmarks) {
        for (const landmark of chunk.landmarks) {
          if (landmark.userData?.spin) landmark.rotation.z += landmark.userData.spin * dt;
        }
      }
    }

    if (this.openingBlackHole) {
      this.openingBlackHole.update(dt, elapsed, cameraPosition);
      this._landmarkFade(
        this.openingBlackHole.object3D,
        this.openingBlackHole.position,
        cameraPosition,
      );
      this.activeBlackHoles.push(this.openingBlackHole);
    }

    this._updateHeldLandmarks(dt, elapsed, cameraPosition);
    this._syncDeepSky(cameraPosition, dt);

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
      this._disposeChunk(chunk, null, { allowHold: false });
    }
    this.chunks.clear();
    for (const held of this.heldLandmarks.values()) {
      if (held.blackHole) {
        this.scene.remove(held.blackHole.object3D);
        held.blackHole.dispose();
      }
      if (held.magnetar) {
        this.scene.remove(held.magnetar.object3D);
        held.magnetar.dispose();
      }
    }
    this.heldLandmarks.clear();
    if (this.openingBlackHole) {
      this.scene.remove(this.openingBlackHole.object3D);
      this.openingBlackHole.dispose();
      this.openingBlackHole = null;
    }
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

  getWorldLandmarks() {
    const all = [];
    for (const bh of this.activeBlackHoles) {
      all.push({ type: 'blackHole', position: bh.position, source: bh.object3D.userData.landmarkSource || 'chunk' });
    }
    for (const mag of this.activeMagnetars) {
      all.push({ type: 'magnetar', position: mag.position, source: 'chunk' });
    }
    return all;
  }
}
