import * as THREE from 'three';
import { createRadialGlowTexture, createFbmNoiseTexture } from '../utils/ProceduralTextures.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';
import { getSkyProfile } from '../data/skyProfiles.js';

// Cometas de passagem em espaço de mundo real (diferentes do fundo distante):
// poucos corpos cruzam regiões a 95–420 unidades da sonda com paralaxe real,
// núcleo brilhante, coma suave e cauda alongada em shader + micro-partículas,
// respeitando sempre uma zona livre mínima ao redor da sonda.

const MAX_COMETS = 5;
const ACTIVE_COMETS = 3;
const SPAWN_MIN_DIST = 210;
const SPAWN_MAX_DIST = 410;
const DESPAWN_DIST = 540;
const SAFE_PERIHELION = 85; // nunca cruza a linha imediata da sonda
const DUST_PARTICLES = 28;

const TAIL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TAIL_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uHeadColor;
  uniform vec3 uTailColor;
  uniform float uTime;
  uniform float uSeed;
  uniform float uFade;
  varying vec2 vUv;

  void main() {
    // vUv.x: 0 no núcleo, 1 no fim da cauda; vUv.y: 0..1 na largura
    float along = vUv.x;
    float across = (vUv.y - 0.5) * 2.0;

    // Afilamento perto do núcleo, leve abertura e dissolução longa atrás
    float halfWidth = mix(0.16, 0.95, pow(max(0.0001, along), 0.65));
    float normY = across / max(0.05, halfWidth);
    if (abs(normY) > 1.0) discard;

    float profile = exp(-normY * normY * 3.4);
    float n = texture2D(uNoise, vec2(along * 1.6 - uTime * 0.28 + uSeed, vUv.y * 1.8)).r;
    float wisps = 0.68 + 0.48 * n;

    float lengthFade = smoothstep(0.0, 0.04, along) * pow(max(0.0001, 1.0 - along), 1.65);
    vec3 col = mix(uHeadColor, uTailColor, pow(max(0.0001, along), 0.55));
    float alpha = profile * lengthFade * wisps * 0.62 * uFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

const WAKE_VERTEX = /* glsl */ `
  attribute float aProgress;
  uniform float uPixelRatio;
  varying float vLife;
  void main() {
    vLife = 1.0 - aProgress;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float size = mix(2.6, 0.5, aProgress);
    gl_PointSize = size * uPixelRatio * (260.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WAKE_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uFade;
  varying float vLife;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(uColor, tex.a * vLife * vLife * 0.55 * uFade);
  }
`;

const COMET_PALETTES = [
  { head: '#e8f7ff', tail: '#59a4ff', core: '#ffffff' },
  { head: '#fff3de', tail: '#6eb4ff', core: '#fff9eb' },
  { head: '#dffcf6', tail: '#5fd4c4', core: '#f0fffa' },
];

export class PassingComets {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.comets = [];
    this.activeCount = ACTIVE_COMETS;
    this.relicHint = null;

    const glowTex = createRadialGlowTexture(2.3);
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    this.sharedCoreGeo = new THREE.SphereGeometry(0.42, 14, 12);
    // Plano ancorado em x = 0..1 para estender exatamente para trás do núcleo
    this.sharedTailGeo = new THREE.PlaneGeometry(1, 1, 16, 1);
    this.sharedTailGeo.translate(0.5, 0, 0);

    for (let i = 0; i < MAX_COMETS; i++) {
      const pal = COMET_PALETTES[i % COMET_PALETTES.length];
      const root = new THREE.Group();

      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(pal.core).multiplyScalar(2.4),
        fog: false,
      });
      const coreMesh = new THREE.Mesh(this.sharedCoreGeo, coreMat);
      root.add(coreMesh);

      const comaMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color(pal.head).multiplyScalar(1.35),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const coma = new THREE.Sprite(comaMat);
      coma.scale.setScalar(5.2);
      root.add(coma);

      // Duas lâminas cruzadas em 90° para volume de cauda visível de qualquer ângulo
      const tailMat = new THREE.ShaderMaterial({
        uniforms: {
          uNoise: { value: noiseTex },
          uHeadColor: { value: new THREE.Color(pal.head).multiplyScalar(1.35) },
          uTailColor: { value: new THREE.Color(pal.tail) },
          uTime: { value: 0 },
          uSeed: { value: i * 3.17 },
          uFade: { value: 1 },
        },
        vertexShader: TAIL_VERTEX,
        fragmentShader: TAIL_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      });

      const tailLength = 42 + i * 9;
      const tailWidth = 4.6 + i * 0.6;
      const tailHolder = new THREE.Group();

      const bladeA = new THREE.Mesh(this.sharedTailGeo, tailMat);
      bladeA.scale.set(tailLength, tailWidth, 1);
      const bladeB = new THREE.Mesh(this.sharedTailGeo, tailMat);
      bladeB.scale.set(tailLength, tailWidth, 1);
      bladeB.rotation.x = Math.PI / 2;
      tailHolder.add(bladeA, bladeB);
      root.add(tailHolder);

      // Micro-partículas de gelo sublimando ao longo da esteira
      const wakePositions = new Float32Array(DUST_PARTICLES * 3);
      const wakeProgress = new Float32Array(DUST_PARTICLES);
      for (let p = 0; p < DUST_PARTICLES; p++) {
        wakeProgress[p] = p / (DUST_PARTICLES - 1);
      }
      const wakeGeo = new THREE.BufferGeometry();
      wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
      wakeGeo.setAttribute('aProgress', new THREE.BufferAttribute(wakeProgress, 1));

      const wakeMat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: glowTex },
          uColor: { value: new THREE.Color(pal.head) },
          uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
          uFade: { value: 1 },
        },
        vertexShader: WAKE_VERTEX,
        fragmentShader: WAKE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const wakePoints = new THREE.Points(wakeGeo, wakeMat);
      wakePoints.frustumCulled = false;
      this.group.add(wakePoints);
      this.group.add(root);

      const comet = {
        root,
        comaMat,
        tailHolder,
        tailMat,
        tailLength,
        wakePoints,
        wakeMat,
        pos: new THREE.Vector3(),
        dir: new THREE.Vector3(1, 0, 0),
        speed: 14,
        initialized: false,
      };
      this.comets.push(comet);
      if (i >= this.activeCount) {
        root.visible = false;
        wakePoints.visible = false;
      }
    }

    scene.add(this.group);

    this._tmpBack = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._xAxis = new THREE.Vector3(1, 0, 0);

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      for (const c of this.comets) {
        c.wakeMat.uniforms.uPixelRatio.value = pr;
      }
    };
    window.addEventListener('resize', this._onResize);
  }

  _respawnComet(comet, playerPosition, initial = false) {
    // Gera posição esférica longe da sonda e velocidade tangencial que garante periélio seguro
    const dirFromPlayer = new THREE.Vector3(
      Math.random() * 2 - 1,
      (Math.random() - 0.5) * 1.1,
      Math.random() * 2 - 1,
    );
    if (dirFromPlayer.lengthSq() < 0.001) dirFromPlayer.set(0.6, 0.2, -0.7);
    dirFromPlayer.normalize();

    const dist = initial
      ? SPAWN_MIN_DIST + Math.random() * (SPAWN_MAX_DIST - SPAWN_MIN_DIST)
      : SPAWN_MAX_DIST * (0.85 + Math.random() * 0.25);

    comet.pos.copy(playerPosition).addScaledVector(dirFromPlayer, dist);

    const randAxis = new THREE.Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
    ).normalize();
    comet.dir.crossVectors(dirFromPlayer, randAxis);
    if (comet.dir.lengthSq() < 0.001) comet.dir.set(1, 0, 0);
    comet.dir.normalize();

    // Alguns cometas cruzam o céu apontando a cauda para regiões de relíquias
    if (this.relicHint && Math.random() < 0.58) {
      const towardRelic = this.relicHint.clone().sub(comet.pos);
      if (towardRelic.lengthSq() > 1) {
        towardRelic.normalize();
        comet.dir.lerp(towardRelic, 0.72).normalize();
      }
    }

    comet.speed = 11 + Math.random() * 10;
    comet.initialized = true;
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    for (const c of this.comets) {
      c.tailMat.uniforms.uNoise.value = tex;
    }
  }

  setVeil(veil) {
    this.activeCount = Math.max(1, Math.min(MAX_COMETS, getSkyProfile(veil).cometCount));
  }

  setRelicHint(position) {
    this.relicHint = position ? position.clone() : null;
  }

  update(dt, elapsed, playerPosition) {
    for (let idx = 0; idx < this.comets.length; idx++) {
      const comet = this.comets[idx];
      const active = idx < this.activeCount;
      comet.root.visible = active;
      comet.wakePoints.visible = active;
      if (!active) continue;

      if (!comet.initialized) {
        this._respawnComet(comet, playerPosition, true);
      }

      comet.pos.addScaledVector(comet.dir, comet.speed * dt);

      // Mantém zona livre ao redor da sonda caso o jogador voe diretamente em direção ao cometa
      const toComet = comet.pos.clone().sub(playerPosition);
      const dist = toComet.length();
      if (dist > DESPAWN_DIST) {
        this._respawnComet(comet, playerPosition, false);
      } else if (dist < SAFE_PERIHELION && dist > 0.01) {
        comet.pos.copy(playerPosition).addScaledVector(toComet.normalize(), SAFE_PERIHELION);
      }

      const fade =
        smoothstep(SAFE_PERIHELION, SAFE_PERIHELION + 35, dist) *
        (1 - smoothstep(DESPAWN_DIST - 90, DESPAWN_DIST, dist));

      comet.root.position.copy(comet.pos);
      comet.comaMat.opacity = 0.76 * fade;
      comet.tailMat.uniforms.uTime.value = elapsed;
      comet.tailMat.uniforms.uFade.value = fade;
      comet.wakeMat.uniforms.uFade.value = fade;

      // Orienta o eixo +X das lâminas da cauda no sentido oposto ao movimento (-comet.dir)
      this._tmpBack.copy(comet.dir).multiplyScalar(-1);
      this._tmpQuat.setFromUnitVectors(this._xAxis, this._tmpBack);
      comet.tailHolder.quaternion.copy(this._tmpQuat);

      // Atualiza esteira de micro-partículas com leve dispersão senoidal
      const posAttr = comet.wakePoints.geometry.getAttribute('position');
      for (let i = 0; i < DUST_PARTICLES; i++) {
        const t = (i + 1) / DUST_PARTICLES;
        const backDist = t * comet.tailLength * 1.1;
        const flutter = Math.sin(elapsed * 1.7 + i * 0.9 + idx) * (0.45 * t);
        posAttr.array[i * 3] = comet.pos.x + this._tmpBack.x * backDist;
        posAttr.array[i * 3 + 1] = comet.pos.y + this._tmpBack.y * backDist + flutter;
        posAttr.array[i * 3 + 2] = comet.pos.z + this._tmpBack.z * backDist;
      }
      posAttr.needsUpdate = true;
    }
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.sharedCoreGeo.dispose();
    this.sharedTailGeo.dispose();
    for (const c of this.comets) {
      c.root.children[0].material.dispose();
      c.comaMat.dispose();
      c.tailMat.dispose();
      c.wakePoints.geometry.dispose();
      c.wakeMat.dispose();
    }
    this.scene.remove(this.group);
  }
}

function smoothstep(min, max, value) {
  const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return x * x * (3 - 2 * x);
}
