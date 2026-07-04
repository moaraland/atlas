import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';

// Cenário profundo: objetos interestelares distantes que acompanham a câmera
// (como o starfield), puramente contemplativos — buraco negro com disco de
// acreção, magnetar pulsante e cometas cruzando o céu lentamente.
// Tudo procedural; nenhum asset externo.

const SKY_RADIUS = 640;
const COMET_RESPAWN_MARGIN = 1.05;

function createAccretionTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // anel de acreção: gradiente radial quente com centro vazio
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0.0, 'rgba(0,0,0,0)');
  gradient.addColorStop(0.34, 'rgba(0,0,0,0)');
  gradient.addColorStop(0.42, 'rgba(255,190,120,0.85)');
  gradient.addColorStop(0.5, 'rgba(255,225,190,0.95)');
  gradient.addColorStop(0.6, 'rgba(230,140,80,0.5)');
  gradient.addColorStop(0.78, 'rgba(160,70,40,0.16)');
  gradient.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function buildBlackHole() {
  const group = new THREE.Group();

  // sombra do horizonte de eventos: disco negro que oculta as estrelas atrás
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(9, 48),
    new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }),
  );
  group.add(shadow);

  // anel de fótons: círculo fino e brilhante na borda da sombra
  const photonRing = new THREE.Mesh(
    new THREE.RingGeometry(9.1, 9.7, 96),
    new THREE.MeshBasicMaterial({
      color: 0xffe9c9,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  group.add(photonRing);

  // disco de acreção inclinado
  const disk = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 64),
    new THREE.MeshBasicMaterial({
      map: createAccretionTexture(),
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  disk.rotation.x = Math.PI / 2.35;
  group.add(disk);
  group.userData.disk = disk;

  return group;
}

function buildMagnetar() {
  const group = new THREE.Group();

  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(3),
      color: 0xcfe0ff,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
  );
  core.scale.setScalar(7);
  group.add(core);
  group.userData.core = core;

  // anéis de pulso que se expandem e somem (reutilizados em ciclo)
  group.userData.pulses = [];
  for (let i = 0; i < 2; i++) {
    const pulse = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(0.7),
        color: 0x9fb8ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
    );
    group.add(pulse);
    group.userData.pulses.push({ sprite: pulse, phase: i * 0.5 });
  }

  return group;
}

const COMET_TAIL_POINTS = 26;

function buildComet() {
  const group = new THREE.Group();

  const head = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.4),
      color: 0xd8ecff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
  );
  head.scale.setScalar(3);
  group.add(head);

  const positions = new Float32Array(COMET_TAIL_POINTS * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const tail = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map: createRadialGlowTexture(2.4),
      color: 0x9fc6ee,
      size: 2.2,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      toneMapped: false,
      fog: false,
    }),
  );
  tail.frustumCulled = false;
  group.add(tail);
  group.userData.tail = tail;

  return group;
}

function randomUnitVector() {
  const v = new THREE.Vector3(
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
  );
  return v.lengthSq() > 0.001 ? v.normalize() : v.set(1, 0, 0);
}

export class DeepSky {
  constructor(scene) {
    this.group = new THREE.Group();

    this.blackHole = buildBlackHole();
    this.blackHole.position
      .copy(new THREE.Vector3(0.45, 0.18, -0.87).normalize())
      .multiplyScalar(SKY_RADIUS * 0.92);
    this.group.add(this.blackHole);

    this.magnetar = buildMagnetar();
    this.magnetar.position
      .copy(new THREE.Vector3(-0.7, 0.35, 0.55).normalize())
      .multiplyScalar(SKY_RADIUS);
    this.group.add(this.magnetar);

    this.comets = [];
    for (let i = 0; i < 3; i++) {
      const comet = buildComet();
      this.group.add(comet);
      this.comets.push({ group: comet, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0 });
      this._respawnComet(this.comets[i], true);
    }

    scene.add(this.group);
  }

  _respawnComet(comet, scatter = false) {
    comet.pos.copy(randomUnitVector()).multiplyScalar(SKY_RADIUS * (scatter ? 0.4 + Math.random() * 0.5 : 0.95));
    // direção tangencial ao céu, para o cometa "cruzar" o campo de visão
    const radial = comet.pos.clone().normalize();
    comet.dir.crossVectors(radial, randomUnitVector()).normalize();
    comet.speed = 5 + Math.random() * 7;
  }

  dispose() {
    [this.blackHole, this.magnetar, ...this.comets.map(c => c.group)].forEach((obj) => {
      obj.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    });
    this.group.remove(...this.group.children);
  }

  update(cameraPosition, elapsed, dt) {
    this.group.position.copy(cameraPosition);

    // buraco negro: rotação lenta do disco + cintilação do anel de fótons
    this.blackHole.userData.disk.rotation.z += dt * 0.02;
    this.blackHole.lookAt(cameraPosition);

    // magnetar: núcleo respirando + pulsos periódicos que se expandem
    const beat = 0.85 + 0.15 * Math.sin(elapsed * 2.1);
    this.magnetar.userData.core.scale.setScalar(7 * beat);
    for (const pulse of this.magnetar.userData.pulses) {
      const t = ((elapsed * 0.14 + pulse.phase) % 1);
      pulse.sprite.scale.setScalar(6 + t * 52);
      pulse.sprite.material.opacity = 0.28 * (1 - t) * (1 - t);
    }

    // cometas: avançam devagar; ao sair do domo, renascem noutro ponto
    for (const comet of this.comets) {
      comet.pos.addScaledVector(comet.dir, comet.speed * dt);
      if (comet.pos.length() > SKY_RADIUS * COMET_RESPAWN_MARGIN) this._respawnComet(comet);
      comet.group.position.copy(comet.pos);

      const tailAttr = comet.group.userData.tail.geometry.getAttribute('position');
      for (let i = 0; i < COMET_TAIL_POINTS; i++) {
        const back = (i + 1) * 1.7;
        tailAttr.array[i * 3] = -comet.dir.x * back;
        tailAttr.array[i * 3 + 1] = -comet.dir.y * back;
        tailAttr.array[i * 3 + 2] = -comet.dir.z * back;
      }
      tailAttr.needsUpdate = true;
    }
  }
}
