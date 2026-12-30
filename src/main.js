import * as THREE from 'three';
import './style.css';
import { createSceneSetup } from './world/SceneSetup.js';
import { VeilAtmosphere } from './world/VeilAtmosphere.js';
import { Starfield } from './world/Starfield.js';
import { SpiralGalaxies } from './world/SpiralGalaxies.js';
import { DeepSky } from './world/DeepSky.js';
import { Auroras } from './world/Auroras.js';
import { PassingComets } from './world/PassingComets.js';
import { CosmicBackdrop } from './world/CosmicBackdrop.js';
import { PillarsOfCreation } from './world/PillarsOfCreation.js';
import { PlanetaryBodies } from './world/PlanetaryBodies.js';
import { CAMERA } from './constants.js';
import { getSkyProfile } from './data/skyProfiles.js';
import { InputManager, requestPointerLockSafe } from './core/InputManager.js';
import { PlayerController } from './player/PlayerController.js';
import { PlayerTrail } from './player/PlayerTrail.js';
import { PostFX } from './fx/PostFX.js';
import {
  collectBlackHoleLenses,
  markBlackHoleObject,
  markForegroundObject,
} from './fx/gravitationalLensing.js';
import { EventBus } from './core/EventBus.js';
import { GameState } from './core/GameState.js';
import { JournalStorage } from './core/JournalStorage.js';
import { StartScreen } from './ui/StartScreen.js';
import { ChunkManager } from './world/ChunkManager.js';
import { Hud } from './ui/Hud.js';
import { Toast } from './ui/Toast.js';
import { Radar } from './ui/Radar.js';
import { DisorientedEffect } from './fx/DisorientedEffect.js';
import { StatusBadge } from './ui/StatusBadge.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { AmbientPad } from './audio/AmbientPad.js';
import { Soundtrack } from './audio/Soundtrack.js';
import { MusicDirector } from './audio/MusicDirector.js';
import { Sfx } from './audio/Sfx.js';
import { RelicCaptureFx } from './fx/RelicCaptureFx.js';
import { relicApproachFactor } from './world/relicLogic.js';
import { PoeticText } from './ui/PoeticText.js';
import { CollectionPanel } from './ui/CollectionPanel.js';
import { StarChart } from './ui/StarChart.js';
import { getZoneName, getZoneDistance } from './world/ZoneNaming.js';
import { assetLoader } from './assets/AssetLoader.js';

const canvas = document.getElementById('scene');
if (!canvas) throw new Error('Elemento #scene não encontrado no HTML');
const hudRoot = document.getElementById('hud-root');
if (!hudRoot) throw new Error('Elemento #hud-root não encontrado no HTML');

const bus = new EventBus();
const state = new GameState(bus);
const journal = new JournalStorage();

// Diário persistido separado da sessão fresca: grava conquistas sem alterar o início no Véu I / Estágio 0
bus.on('relic-collected', (relic) => journal.recordRelic(relic));
bus.on('veil-changed', (veil) => journal.recordVeil(veil));

const { scene, camera, renderer, hemiLight, keyLight, rimLight, updateLightingFocus } =
  createSceneSetup(canvas);
const starfield = new Starfield(scene, 42);
const cosmicBackdrop = new CosmicBackdrop(scene, 77);
const spiralGalaxies = new SpiralGalaxies(scene, 108);
const deepSky = new DeepSky(scene);
const auroras = new Auroras(scene);
const passingComets = new PassingComets(scene);
const planets = new PlanetaryBodies(scene);
const pillars = new PillarsOfCreation(scene, {
  position: new THREE.Vector3(-90, 155, -590),
  scale: 255,
  intensity: 0.86,
});

function syncSkyVeil(veil) {
  const sky = getSkyProfile(veil);
  cosmicBackdrop.setVeil(veil);
  spiralGalaxies.setVeil(veil);
  passingComets.setVeil(veil);
  pillars.object3D.visible = true;
  pillars.setIntensity(sky.pillars ? 0.96 : 0.84);
}

bus.on('veil-changed', (veil) => syncSkyVeil(veil));
syncSkyVeil(1);
const input = new InputManager(canvas, bus);
const player = new PlayerController(scene, camera, input, bus);
const trail = new PlayerTrail(scene, bus);
markForegroundObject(player.rig, false);
markForegroundObject(trail.mesh, false);
const postFX = new PostFX(renderer, scene, camera);
const atmosphere = new VeilAtmosphere({ scene, hemiLight, keyLight, rimLight, postFX, bus });
const chunkManager = new ChunkManager(scene, bus);
chunkManager.bindDeepSky(deepSky);
chunkManager.setSessionStart(player.position, player.getForward());
const relicCaptureFx = new RelicCaptureFx(scene);

const hud = new Hud(hudRoot, bus, state);
new Toast(hudRoot, bus);
const radar = new Radar(hudRoot, bus);
const disoriented = new DisorientedEffect(bus);
new StatusBadge(hudRoot, bus);

const audio = new AudioEngine(bus);
const ambientPad = new AmbientPad(audio, bus);
const soundtrack = new Soundtrack(audio);
const music = new MusicDirector({ engine: audio, pad: ambientPad, soundtrack });
const sfx = new Sfx(audio, bus);
music.preload();

new PoeticText(hudRoot, bus);
const collectionPanel = new CollectionPanel(hudRoot, bus, state, journal);
const starChart = new StarChart(hudRoot, bus);

// Q (silêncio) aplica também silêncio visual na UI (pausa pulsações e atenua opacidades)
bus.on('hush-changed', (hushed) => {
  hudRoot.classList.toggle('is-hushed', Boolean(hushed));
});

let running = false;
let wasSurging = false;
const startScreen = new StartScreen(hudRoot, () => {
  running = true;
  input.setEnabled(true);
  hud.show();
  radar.show();
  audio.start();
  music.start();
  updateZoneLabel();
  bus.emit('game-started');
  requestPointerLockSafe(canvas);
});

// Carrega silenciosamente quaisquer assets externos presentes em public/ e aplica com fallback
assetLoader
  .loadOptionalAssets(renderer, (progress, loadedCount, totalFound) => {
    startScreen.setLoadingProgress(progress, loadedCount, totalFound);
  })
  .then((summary) => {
    if (!summary || summary.loadedCount === 0) return;

    const envTex = assetLoader.getEnvironmentTexture();
    if (envTex) {
      scene.environment = envTex;
    }

    const playerModel = assetLoader.instantiateModel('player', 1.1);
    if (playerModel) {
      player.applyExternalModel(playerModel);
    }

    const starTex = assetLoader.getFxTexture('starFlare');
    if (starTex) starfield.applyExternalStarTexture(starTex);

    const noiseTex = assetLoader.getFxTexture('noiseFbm');
    if (noiseTex) {
      auroras.applyExternalNoiseTexture(noiseTex);
      deepSky.applyExternalNoiseTexture(noiseTex);
      spiralGalaxies.applyExternalNoiseTexture(noiseTex);
      passingComets.applyExternalNoiseTexture(noiseTex);
    }

    chunkManager.rebuildChunks();
    chunkManager.bindDeepSky(deepSky);
    chunkManager.setSessionStart(player.position, player.getForward());
  });

const clock = new THREE.Clock();
let zoneTimer = 0;

function updateZoneLabel() {
  const name = getZoneName(player.position);
  const dist = getZoneDistance(player.position);
  hud.setZoneLabel(`${name} · ${dist} al`);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  disoriented.update(dt);
  input.setInverted(disoriented.active);
  atmosphere.update(dt);

  if (running) {
    const { moved, surging } = player.update(dt);
    planets.update(dt, elapsed, player.position, scene);
    if (planets.resolvePlayerProximity(player.position, player.velocity, dt)) {
      player.prevPosition.copy(player.position);
    }
    planets.resolveCameraProximity(camera.position);

    const bhPull = chunkManager.getBlackHolePull(player.position);
    if (bhPull) {
      player.velocity.addScaledVector(bhPull.direction, bhPull.strength * dt);
    }

    state.addDrift(moved);
    trail.update(dt, player.position, surging, player.getAwakenPulseAmp());
    if (surging && !wasSurging) sfx.surgeWhoosh();
    wasSurging = surging;

    zoneTimer += dt;
    if (zoneTimer > 1.5) {
      zoneTimer = 0;
      updateZoneLabel();
    }
  }

  updateLightingFocus(player.position);

  const collected = chunkManager.update(
    dt,
    elapsed,
    player.position,
    player.prevPosition,
    camera.position,
    running,
    player.getSpeedRatio(),
  );
  relicCaptureFx.update(dt, player.position);
  if (running) {
    collected.forEach((relic) => {
      relicCaptureFx.spawn(relic.position, relic.config.color, player.position);
      state.collectRelic(relic);
    });
    const relics = chunkManager.getActiveRelics();
    const shockwaves = chunkManager.getActiveShockwaves();
    const blackHoles = chunkManager.getActiveBlackHoles();
    const magnetars = chunkManager.getActiveMagnetars();
    radar.update(player.position, player.getForward(), relics, shockwaves, blackHoles, magnetars);

    let nearestRelic = null;
    let nearestDist = Infinity;
    for (const relic of relics) {
      const d = relic.position.distanceTo(player.position);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRelic = relic;
      }
    }
    sfx.setRelicApproach(
      nearestRelic ? relicApproachFactor(nearestDist) : 0,
      nearestRelic?.rarity ?? 'comum',
    );
    passingComets.setRelicHint(nearestRelic ? nearestRelic.position : null);
    bus.emit('starchart-data', {
      relics,
      shockwaves,
      blackHoles,
      magnetars,
      playerPos: player.position,
      forward: player.getForward(),
    });

    if (!disoriented.active) {
      for (const sw of shockwaves) {
        if (sw.checkCollision(player.position, player.prevPosition)) {
          disoriented.trigger();
          break;
        }
      }
      if (chunkManager.getMagnetarPulseCollision(player.position)) {
        disoriented.trigger();
      }
    }
  }

  postFX.setAberrationIntensity(disoriented.getIntensity());
  const ripple = disoriented.getShockRipple();
  postFX.setShockRipple(ripple.radius, ripple.amplitude);

  starfield.update(camera.position, elapsed, player.position, player.getSpeedRatio());
  cosmicBackdrop.update(camera.position);
  spiralGalaxies.update(camera.position, elapsed);
  deepSky.update(camera.position, elapsed, dt);
  auroras.update(camera.position, elapsed);
  passingComets.update(dt, elapsed, player.position);
  if (pillars?.object3D.visible) pillars.update(elapsed, camera.position);
  if (!running) planets.update(dt, elapsed, player.position, scene);

  const lenses = collectBlackHoleLenses({
    camera,
    deepSky,
    chunkBlackHoles: chunkManager.getActiveBlackHoles(),
  });
  const lensingActive = postFX.lensingEnabled && lenses.length > 0;
  markForegroundObject(player.rig, lensingActive);
  markForegroundObject(trail.mesh, lensingActive);
  const relicsForLens = chunkManager.getActiveRelics();
  for (const relic of relicsForLens) {
    const relicDist = relic.position.distanceTo(camera.position);
    const inFront = lenses.every((lens) => relicDist < lens.distance - lens.horizonRadius);
    // Relíquia à frente sai do passe de lente para não virar fantasma no anel.
    markForegroundObject(relic.object3D, lensingActive && inFront);
  }
  for (const burst of relicCaptureFx.bursts) {
    markForegroundObject(burst.group, lensingActive);
  }
  markBlackHoleObject(deepSky.blackHole, lensingActive);
  for (const bh of chunkManager.getActiveBlackHoles()) {
    markBlackHoleObject(bh.object3D, lensingActive);
  }
  postFX.setLenses(lenses);

  postFX.render(dt, elapsed);
}

requestAnimationFrame(animate);

// Ganchos de depuração (inofensivos em produção; sem efeito se não usados)
window.__deriva = {
  bus,
  player,
  trail,
  state,
  journal,
  atmosphere,
  audio,
  ambientPad,
  soundtrack,
  music,
  chunkManager,
  planets,
  relicCaptureFx,
  disoriented,
  collectionPanel,
  starChart,
  radar,
  postFX,
  camera,
  scene,
  deepSky,
  assetLoader,
  spiralGalaxies,
  passingComets,
  cosmicBackdrop,
  get pillars() {
    return pillars;
  },
  lookAtDeepSkyBlackHole() {
    const world = deepSky.blackHole.getWorldPosition(new THREE.Vector3());
    const dir = world.sub(camera.position).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    const euler = new THREE.Euler().setFromQuaternion(quat, 'YXZ');
    input.yaw = euler.y;
    input.pitch = euler.x;
    player.prevYaw = input.yaw;
    return 'olhando o buraco negro distante';
  },
  goToNearestBlackHole(distance = 48) {
    const holes = chunkManager.getActiveBlackHoles();
    if (holes.length === 0) return 'nenhum buraco negro de chunk ativo';
    let nearest = holes[0];
    let best = Infinity;
    for (const bh of holes) {
      const d = bh.position.distanceTo(player.position);
      if (d < best) {
        best = d;
        nearest = bh;
      }
    }
    const offset = player.position.clone().sub(nearest.position);
    if (offset.lengthSq() < 1e-4) offset.set(0, 0, 1);
    offset.normalize().multiplyScalar(distance);
    player.position.copy(nearest.position).add(offset);
    player.prevPosition.copy(player.position);
    return `perto do buraco negro (dist era ${best.toFixed(1)})`;
  },
  setLensingEnabled(enabled) {
    postFX.setLensingEnabled(enabled);
    return enabled ? 'lente ligada' : 'lente desligada';
  },
  get elapsed() {
    return clock.elapsedTime;
  },
  lookAtDeepSkyMagnetar() {
    const dir = deepSky.magnetar.position.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    const euler = new THREE.Euler().setFromQuaternion(quat, 'YXZ');
    input.yaw = euler.y;
    input.pitch = euler.x;
    player.prevYaw = input.yaw;
    return 'olhando o magnetar distante';
  },
  lookAtDirection(x, y, z) {
    const dir = new THREE.Vector3(x, y, z).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    const euler = new THREE.Euler().setFromQuaternion(quat, 'YXZ');
    input.yaw = euler.y;
    input.pitch = euler.x;
    player.prevYaw = input.yaw;
    return `olhando ${dir.x.toFixed(2)}, ${dir.y.toFixed(2)}, ${dir.z.toFixed(2)}`;
  },
  forceVeil(veil) {
    state.veil = veil;
    bus.emit('veil-changed', veil);
    chunkManager.setVeil(veil);
    return `véu ${veil}`;
  },
  goToNearestShockwave() {
    const sws = chunkManager.getActiveShockwaves();
    if (sws.length === 0) return 'nenhuma shockwave ativa';
    let nearest = sws[0];
    let best = Infinity;
    for (const sw of sws) {
      const d = sw.position.distanceTo(player.position);
      if (d < best) {
        best = d;
        nearest = sw;
      }
    }
    player.position.copy(nearest.position);
    player.prevPosition.copy(nearest.position);
    return `teleportado (dist era ${best.toFixed(1)})`;
  },
  lookAtJupiter() {
    const jupiter = planets.getJupiter();
    const dx = jupiter.position.x - player.position.x;
    const dy = jupiter.position.y - player.position.y;
    const dz = jupiter.position.z - player.position.z;
    return this.lookAtDirection(dx, dy, dz);
  },
  lookAtPillars() {
    const dx = pillars.position.x - player.position.x;
    const dy = pillars.position.y - player.position.y;
    const dz = pillars.position.z - player.position.z;
    return this.lookAtDirection(dx, dy, dz);
  },
  goNearPillars(distance = 220) {
    const approachDir = pillars.position.clone().negate().normalize();
    player.position.copy(pillars.position).addScaledVector(approachDir, distance);
    player.prevPosition.copy(player.position);
    player.velocity.set(0, 0, 0);
    this.lookAtPillars();
    return `perto dos Pilares da Criação (${distance})`;
  },
  goNearJupiter(distance = 84) {
    const jupiter = planets.getJupiter();
    player.position.set(
      jupiter.position.x + 12,
      jupiter.position.y + 6,
      jupiter.position.z + distance,
    );
    player.prevPosition.copy(player.position);
    player.velocity.set(0, 0, 0);
    this.lookAtJupiter();
    return `perto do gigante ocre (${distance})`;
  },
  lookAtIceGiant() {
    const iceGiant = planets.getIceGiant();
    const dx = iceGiant.position.x - player.position.x;
    const dy = iceGiant.position.y - player.position.y;
    const dz = iceGiant.position.z - player.position.z;
    return this.lookAtDirection(dx, dy, dz);
  },
  goNearIceGiant(distance = 74) {
    const iceGiant = planets.getIceGiant();
    const approach = new THREE.Vector3(-iceGiant.position.x, -iceGiant.position.y, -iceGiant.position.z).normalize();
    player.position
      .set(iceGiant.position.x, iceGiant.position.y, iceGiant.position.z)
      .addScaledVector(approach, distance);
    player.prevPosition.copy(player.position);
    player.velocity.set(0, 0, 0);
    this.lookAtIceGiant();
    return `perto do gigante azul-gelo (${distance})`;
  },
  lookAtRingedGiant() {
    const saturn = planets.getRingedGiant();
    const dx = saturn.position.x - player.position.x;
    const dy = saturn.position.y - player.position.y;
    const dz = saturn.position.z - player.position.z;
    return this.lookAtDirection(dx, dy, dz);
  },
  goNearRingedGiant(distance = 86) {
    const saturn = planets.getRingedGiant();
    const approach = new THREE.Vector3(-saturn.position.x, 140, -saturn.position.z).normalize();
    player.position
      .set(saturn.position.x, saturn.position.y, saturn.position.z)
      .addScaledVector(approach, distance);
    player.prevPosition.copy(player.position);
    player.velocity.set(0, 0, 0);
    this.lookAtRingedGiant();
    return `perto do gigante com anéis (${distance})`;
  },
  goNearWanderer(distance = 62) {
    const wanderer = planets.findAnyWanderer();
    if (!wanderer) return 'nenhum mundo errante encontrado';
    player.position.set(
      wanderer.position.x + 8,
      wanderer.position.y + 6,
      wanderer.position.z + distance,
    );
    player.prevPosition.copy(player.position);
    player.velocity.set(0, 0, 0);
    const dx = wanderer.position.x - player.position.x;
    const dy = wanderer.position.y - player.position.y;
    const dz = wanderer.position.z - player.position.z;
    this.lookAtDirection(dx, dy, dz);
    return `${wanderer.label} em ${wanderer.position.x.toFixed(0)}, ${wanderer.position.z.toFixed(0)}`;
  },
  snapFollowCamera() {
    const forward = player.getForward();
    const back = forward.clone().multiplyScalar(-1);
    const localUp = new THREE.Vector3(0, 1, 0).applyQuaternion(player.quaternion);
    camera.position
      .copy(player.position)
      .addScaledVector(back, CAMERA.followDistance)
      .addScaledVector(localUp, CAMERA.followHeight);
    camera.quaternion.copy(player.quaternion);
    return 'camera alinhada';
  },
  goToNearestRelic() {
    const relics = chunkManager.getActiveRelics();
    if (relics.length === 0) return 'nenhuma relíquia ativa';
    let nearest = relics[0];
    let best = Infinity;
    for (const r of relics) {
      const d = r.position.distanceTo(player.position);
      if (d < best) {
        best = d;
        nearest = r;
      }
    }
    player.position.copy(nearest.position);
    player.prevPosition.copy(nearest.position);
    return `teleportado (dist era ${best.toFixed(1)})`;
  },
};
