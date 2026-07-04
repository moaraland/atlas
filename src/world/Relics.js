import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { RARITY, PLAYER } from '../constants.js';
import { pickWeighted, randRange, distToSegment } from '../utils/MathUtils.js';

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

export function pickRarity(rng) {
  return pickWeighted(rng, RARITY_ENTRIES);
}

export class Relic {
  constructor(rng, position) {
    this.rarity = pickRarity(rng);
    this.config = RARITY[this.rarity];
    this.name = generateRelicName(rng);
    this.lightValue = this.config.light;
    this.collected = false;

    this.position = position.clone();
    this.spinAxis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    this.spinSpeed = randRange(rng, 0.15, 0.4);
    this.bobPhase = rng() * Math.PI * 2;
    this.satellites = null;

    this.object3D = this._buildVisual(rng);
    this.object3D.position.copy(this.position);
  }

  _buildVisual(rng) {
    const group = new THREE.Group();
    const color = new THREE.Color(this.config.color);

    // fog:false em tudo — as relíquias devem brilhar como faróis mesmo a
    // centenas de unidades, senão o jogador nunca as encontra no vazio
    if (this.rarity === 'comum') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.0, 0.035, 8, 48),
        new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }),
      );
      ring.rotation.x = rng() * Math.PI;
      group.add(ring);
      group.userData.spinPart = ring;
    } else if (this.rarity === 'raro') {
      const shape = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.85, 0),
        new THREE.MeshBasicMaterial({ color, wireframe: true, toneMapped: false, fog: false }),
      );
      group.add(shape);
      group.userData.spinPart = shape;
    } else {
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 12, 12),
        new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }),
      );
      group.add(core);

      const satelliteMaterial = new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2),
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      });

      this.satellites = [];
      const count = 7;
      for (let i = 0; i < count; i++) {
        const sprite = new THREE.Sprite(satelliteMaterial);
        sprite.scale.setScalar(0.5 + rng() * 0.3);
        const radius = 1.1 + rng() * 0.5;
        const speed = randRange(rng, 0.3, 0.7) * (rng() > 0.5 ? 1 : -1);
        const angle0 = rng() * Math.PI * 2;
        const tilt = rng() * Math.PI;
        group.add(sprite);
        this.satellites.push({ sprite, radius, speed, angle0, tilt });
      }
    }

    const haloMaterial = new THREE.SpriteMaterial({
      map: createRadialGlowTexture(1.4),
      color,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });
    this.halo = new THREE.Sprite(haloMaterial);
    this.haloBaseScale = this.rarity === 'epica' ? 7 : this.rarity === 'raro' ? 5.5 : 4.5;
    this.halo.scale.setScalar(this.haloBaseScale);
    group.add(this.halo);

    return group;
  }

  // Retorna true no frame em que a relíquia acabou de ser coletada.
  update(dt, elapsed, playerPosition, playerPrevPosition) {
    if (this.collected) return false;

    const spinPart = this.object3D.userData.spinPart;
    if (spinPart) spinPart.rotateOnAxis(this.spinAxis, this.spinSpeed * dt);

    if (this.satellites) {
      for (const sat of this.satellites) {
        const angle = sat.angle0 + elapsed * sat.speed;
        sat.sprite.position.set(
          Math.cos(angle) * sat.radius,
          Math.sin(angle * 0.7 + sat.tilt) * sat.radius * 0.4,
          Math.sin(angle) * sat.radius,
        );
      }
    }

    const toPlayer = playerPosition.clone().sub(this.position);
    const dist = toPlayer.length();

    // colisão contínua: considera o trajeto do frame, não só o ponto final,
    // para não "atravessar" a relíquia em alta velocidade
    const sweepDist = playerPrevPosition
      ? distToSegment(this.position, playerPrevPosition, playerPosition)
      : dist;

    if (sweepDist < PLAYER.collectRadius) {
      this.collected = true;
      return true;
    }

    if (dist < PLAYER.magnetRadius) {
      // curva quadrática: perto do jogador a relíquia "salta" para ele
      const t = 1 - dist / PLAYER.magnetRadius;
      const pull = t * t;
      if (dist > 0.001) this.position.addScaledVector(toPlayer.normalize(), pull * PLAYER.magnetStrength * dt);
    }

    const bob = Math.sin(elapsed * 0.6 + this.bobPhase) * 0.4;
    this.object3D.position.copy(this.position);
    this.object3D.position.y += bob;

    // pulso de respiração no halo — o brilho "chama" o jogador de longe
    const pulse = 0.8 + 0.3 * Math.sin(elapsed * 1.4 + this.bobPhase);
    this.halo.scale.setScalar(this.haloBaseScale * pulse);
    this.halo.material.opacity = 0.4 + 0.25 * pulse;

    return false;
  }

  dispose() {
    this.object3D.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
  }
}
