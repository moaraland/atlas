import * as THREE from 'three';
import './style.css';
import { createSceneSetup } from './world/SceneSetup.js';
import { Starfield } from './world/Starfield.js';
import { DeepSky } from './world/DeepSky.js';
import { Auroras } from './world/Auroras.js';
import { InputManager } from './core/InputManager.js';
import { PlayerController } from './player/PlayerController.js';
import { PlayerTrail } from './player/PlayerTrail.js';
import { PostFX } from './fx/PostFX.js';
import { EventBus } from './core/EventBus.js';
import { GameState } from './core/GameState.js';
import { StartScreen } from './ui/StartScreen.js';
import { ChunkManager } from './world/ChunkManager.js';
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

const canvas = document.getElementById('scene');
if (!canvas) throw new Error('Elemento #scene não encontrado no HTML');
const hudRoot = document.getElementById('hud-root');
if (!hudRoot) throw new Error('Elemento #hud-root não encontrado no HTML');

const bus = new EventBus();
const state = new GameState(bus);

const { scene, camera, renderer } = createSceneSetup(canvas);
const starfield = new Starfield(scene, 42);
const deepSky = new DeepSky(scene);
const auroras = new Auroras(scene);
const input = new InputManager(canvas, bus);
const player = new PlayerController(scene, camera, input);
const trail = new PlayerTrail(scene);
const postFX = new PostFX(renderer, scene, camera);
const chunkManager = new ChunkManager(scene);

const hud = new Hud(hudRoot, bus, state);
new Toast(hudRoot, bus);
const radar = new Radar(hudRoot, bus);
const disoriented = new DisorientedEffect(bus);
new StatusBadge(hudRoot, bus);

const audio = new AudioEngine(bus);
const ambientPad = new AmbientPad(audio);
const sfx = new Sfx(audio, bus);

new PoeticText(hudRoot, bus);
new CollectionPanel(hudRoot, bus, state);
const starChart = new StarChart(hudRoot, bus);

// Q (silêncio) suaviza também o brilho da cena, não só o volume
bus.on('hush-changed', (hushed) => postFX.setBloomTarget(hushed ? 0.45 : 0.85));

let running = false;
let wasSurging = false;
new StartScreen(hudRoot, () => {
  running = true;
  hud.show();
  radar.show();
  audio.start();
  ambientPad.start();
  updateZoneLabel();
  canvas.requestPointerLock();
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

  if (running) {
    const { moved, surging } = player.update(dt);

    const bhPull = chunkManager.getBlackHolePull(player.position);
    if (bhPull) {
      player.velocity.addScaledVector(bhPull.direction, bhPull.strength * dt);
    }

    state.addDrift(moved);
    trail.update(dt, player.position, surging);
    if (surging && !wasSurging) sfx.surgeWhoosh();
    wasSurging = surging;

    zoneTimer += dt;
    if (zoneTimer > 1.5) {
      zoneTimer = 0;
      updateZoneLabel();
    }
  }

  const collected = chunkManager.update(dt, elapsed, player.position, player.prevPosition);
  if (running) {
    collected.forEach((relic) => state.collectRelic(relic));
    const relics = chunkManager.getActiveRelics();
    const shockwaves = chunkManager.getActiveShockwaves();
    const blackHoles = chunkManager.getActiveBlackHoles();
    const magnetars = chunkManager.getActiveMagnetars();
    radar.update(player.position, player.getForward(), relics, shockwaves, blackHoles, magnetars);
    bus.emit('starchart-data', {
      relics, shockwaves, blackHoles, magnetars,
      playerPos: player.position,
      forward: player.getForward(),
    });

    if (!disoriented.active) {
      for (const sw of chunkManager.getActiveShockwaves()) {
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

  starfield.update(camera.position, elapsed);
  deepSky.update(camera.position, elapsed, dt);
  auroras.update(camera.position, elapsed);

  postFX.render(dt, elapsed);
}

animate();

// Ganchos de depuração (inofensivos em produção; sem efeito se não usados)
window.__deriva = {
  player,
  state,
  chunkManager,
  disoriented,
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
