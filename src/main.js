import * as THREE from 'three';
import './style.css';
import { createSceneSetup } from './world/SceneSetup.js';
import { VeilAtmosphere } from './world/VeilAtmosphere.js';
import { Starfield } from './world/Starfield.js';
import { SpiralGalaxies } from './world/SpiralGalaxies.js';
import { DeepSky } from './world/DeepSky.js';
import { Auroras } from './world/Auroras.js';
import { PassingComets } from './world/PassingComets.js';
import { InputManager, requestPointerLockSafe } from './core/InputManager.js';
import { PlayerController } from './player/PlayerController.js';
import { PlayerTrail } from './player/PlayerTrail.js';
import { PostFX } from './fx/PostFX.js';
import { EventBus } from './core/EventBus.js';
import { GameState } from './core/GameState.js';
import { JournalStorage } from './core/JournalStorage.js';
import { StartScreen } from './ui/StartScreen.js';
import { ChunkManager } from './world/ChunkManager.js';
import { CosmicMonuments } from './world/CosmicMonuments.js';
import { Hud } from './ui/Hud.js';
import { Toast } from './ui/Toast.js';
import { Radar } from './ui/Radar.js';
import { DisorientedEffect } from './fx/DisorientedEffect.js';
import { StatusBadge } from './ui/StatusBadge.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { AmbientPad } from './audio/AmbientPad.js';
import { Sfx } from './audio/Sfx.js';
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
const spiralGalaxies = new SpiralGalaxies(scene, 108);
const deepSky = new DeepSky(scene);
const auroras = new Auroras(scene);
const passingComets = new PassingComets(scene);
const input = new InputManager(canvas, bus);
const player = new PlayerController(scene, camera, input, bus);
const trail = new PlayerTrail(scene, bus);
const postFX = new PostFX(renderer, scene, camera);
const atmosphere = new VeilAtmosphere({ scene, hemiLight, keyLight, rimLight, postFX, bus });
const chunkManager = new ChunkManager(scene, bus);
const cosmicMonuments = new CosmicMonuments(scene);

const hud = new Hud(hudRoot, bus, state);
new Toast(hudRoot, bus);
const radar = new Radar(hudRoot, bus);
const disoriented = new DisorientedEffect(bus);
new StatusBadge(hudRoot, bus);

const audio = new AudioEngine(bus);
const ambientPad = new AmbientPad(audio, bus);
const sfx = new Sfx(audio, bus);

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
  ambientPad.start();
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
      cosmicMonuments.applyExternalNoiseTexture(noiseTex);
    }

    chunkManager.rebuildChunks();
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

  cosmicMonuments.update(dt, elapsed, player.position);
  updateLightingFocus(player.position);

  const collected = chunkManager.update(
    dt,
    elapsed,
    player.position,
    player.prevPosition,
    camera.position,
    running,
  );
  if (running) {
    collected.forEach((relic) => state.collectRelic(relic));
    const relics = chunkManager.getActiveRelics();
    const shockwaves = chunkManager.getActiveShockwaves();
    const blackHoles = chunkManager.getActiveBlackHoles();
    const magnetars = chunkManager.getActiveMagnetars();
    const monuments = cosmicMonuments.getActiveMonuments();
    radar.update(
      player.position,
      player.getForward(),
      relics,
      shockwaves,
      blackHoles,
      magnetars,
      monuments,
    );
    bus.emit('starchart-data', {
      relics,
      shockwaves,
      blackHoles,
      magnetars,
      monuments,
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
  spiralGalaxies.update(camera.position, elapsed);
  deepSky.update(camera.position, elapsed, dt);
  auroras.update(camera.position, elapsed);
  passingComets.update(dt, elapsed, player.position);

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
  chunkManager,
  cosmicMonuments,
  disoriented,
  collectionPanel,
  starChart,
  radar,
  postFX,
  assetLoader,
  spiralGalaxies,
  passingComets,
  goToNearestMonument(filterCategory = null) {
    const list = cosmicMonuments
      .getActiveMonuments()
      .filter((m) => !filterCategory || m.category === filterCategory || m.variant === filterCategory);
    if (list.length === 0) return 'nenhum monumento ativo';
    let nearest = list[0];
    let best = Infinity;
    for (const m of list) {
      const d = m.position.distanceTo(player.position);
      if (d < best) {
        best = d;
        nearest = m;
      }
    }
    const standOff = nearest.category === 'nebula-monument' ? 230 : nearest.radius * 2.35;
    player.position.copy(nearest.position).add(new THREE.Vector3(0, standOff * 0.18, standOff));
    player.prevPosition.copy(player.position);
    return `aproximado de ${nearest.label} (${nearest.variant})`;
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
