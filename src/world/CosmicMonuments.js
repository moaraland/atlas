import * as THREE from 'three';
import { WORLD, RENDER } from '../constants.js';
import { mulberry32, hashString } from '../core/Rng.js';
import { PlanetaryMonument, GAS_GIANT_VARIANTS, PLANETARY_SYSTEM_VARIANTS } from './PlanetarySystem.js';
import { VolumetricNebulaMonument, NEBULA_MONUMENT_TYPES } from './VolumetricNebulas.js';

// Gerenciador de Mega-Setores (Camada A — Monumentos Navegáveis):
// - Divide o espaço infinito em células de 1200 u (carregando raio 2 => até 3000+ u de horizonte),
//   garantindo que o jogador sempre aviste gigantes gasosos, sistemas planetários com luas e
//   nebulosas monumentais (Pilares da Criação, Tromba do Elefante, Tarântula) e possa voar até
//   eles para vê-los enormes ocupando boa parte da tela.
// - Inclui curadoria determinística ao redor do início (0, 0, 0) para que o horizonte inicial
//   já apresente todas as famílias monumentais sem obstruir o spawn da sonda.

export function monumentCellKey(mx, my, mz) {
  return `M:${mx}|${my}|${mz}`;
}

export function monumentCellSeed(mx, my, mz) {
  return hashString(`monument:${mx}|${my}|${mz}`);
}

// Mapa curado nas células vizinhas ao spawn (0, 0, 0) para garantir presença imediata e equilibrada
// das 4 variações de gigantes gasosos, sistemas com luas e as 3 nebulosas monumentais
const CURATED_CELLS = new Map([
  // Célula central (0,0,0): Gigante Saturniano Ocre com grande sistema de anéis + luas adiante à direita
  [
    'M:0|0|0',
    {
      category: 'gas-giant',
      variantIndex: 1, // saturnian-ochre (anéis amplos + luas)
      localOffset: new THREE.Vector3(310, 85, -490),
    },
  ],
  // À frente-esquerda: Pilares da Criação monumentais
  [
    'M:-1|0|-1',
    {
      category: 'nebula-monument',
      nebulaVariant: 'pillars',
      localOffset: new THREE.Vector3(780, 140, 620),
    },
  ],
  // À frente-direita: Sistema Planetário Gelado com 3 luas orbitando
  [
    'M:1|0|-1',
    {
      category: 'planetary-system',
      variantIndex: 0, // cryo-europa
      localOffset: new THREE.Vector3(380, -95, 680),
    },
  ],
  // Ao flanco esquerdo: Gigante Gasoso Âmbar (Joviano com Grande Mancha)
  [
    'M:-1|0|0',
    {
      category: 'gas-giant',
      variantIndex: 0, // jovian-amber
      localOffset: new THREE.Vector3(540, -110, 420),
    },
  ],
  // Ao flanco direito: Nebulosa da Tarântula (teia magenta/ciano + super-aglomerado central)
  [
    'M:1|0|0',
    {
      category: 'nebula-monument',
      nebulaVariant: 'tarantula',
      localOffset: new THREE.Vector3(520, 175, 480),
    },
  ],
  // Atrás / diagonal: Nebulosa da Tromba do Elefante
  [
    'M:0|0|1',
    {
      category: 'nebula-monument',
      nebulaVariant: 'elephant-trunk',
      localOffset: new THREE.Vector3(560, 90, 380),
    },
  ],
  // Acima / horizonte norte: Gigante Azul-Petróleo (Netuniano)
  [
    'M:0|1|-1',
    {
      category: 'gas-giant',
      variantIndex: 2, // neptunian-teal
      localOffset: new THREE.Vector3(620, 290, 640),
    },
  ],
  // Diagonal profunda: Gigante Violeta Abissal
  [
    'M:-1|0|1',
    {
      category: 'gas-giant',
      variantIndex: 3, // abyssal-violet
      localOffset: new THREE.Vector3(640, -130, 560),
    },
  ],
]);

/**
 * Decide deterministicamente qual monumento nasce numa célula (mx, my, mz)
 * sem instanciar geometria Three.js (útil também para testes puros em Node).
 */
export function planMonumentForCell(mx, my, mz, cellSize = WORLD.monumentCellSize) {
  const key = monumentCellKey(mx, my, mz);
  const rng = mulberry32(monumentCellSeed(mx, my, mz));
  const originX = mx * cellSize;
  const originY = my * cellSize;
  const originZ = mz * cellSize;

  if (CURATED_CELLS.has(key)) {
    const curated = CURATED_CELLS.get(key);
    return {
      key,
      category: curated.category,
      variantIndex: curated.variantIndex,
      nebulaVariant: curated.nebulaVariant,
      position: new THREE.Vector3(
        originX + curated.localOffset.x,
        originY + curated.localOffset.y,
        originZ + curated.localOffset.z,
      ),
      seed: Math.floor(rng() * 0xffffffff),
    };
  }

  // ~64% das células de mega-setor possuem um grande monumento navegável,
  // evitando vazio monótono e ao mesmo tempo mantendo espaço de respiro entre eles.
  const spawnRoll = rng();
  if (spawnRoll > 0.64) return null;

  // Margem interna de 22%..78% da célula para evitar colisão entre monumentos de células vizinhas
  const margin = 0.22;
  const span = 1 - margin * 2;
  const px = originX + (margin + rng() * span) * cellSize;
  const py = originY + (margin + rng() * span) * cellSize;
  const pz = originZ + (margin + rng() * span) * cellSize;

  // Distribuição balanceada por hash determinístico das coordenadas para garantir diversidade espacial:
  // ~36% Gigantes Gasosos (ciclando as 4 variações), ~30% Sistemas Planetários com luas, ~34% Nebulosas Volumétricas
  const selector = Math.abs(mx * 7 + my * 13 + mz * 19 + Math.floor(rng() * 5));
  const typeRoll = rng();
  let category;
  let variantIndex;
  let nebulaVariant;

  if (typeRoll < 0.36) {
    category = 'gas-giant';
    variantIndex = selector % GAS_GIANT_VARIANTS.length;
  } else if (typeRoll < 0.66) {
    category = 'planetary-system';
    variantIndex = selector % PLANETARY_SYSTEM_VARIANTS.length;
  } else {
    category = 'nebula-monument';
    nebulaVariant = NEBULA_MONUMENT_TYPES[selector % NEBULA_MONUMENT_TYPES.length];
  }

  return {
    key,
    category,
    variantIndex,
    nebulaVariant,
    position: new THREE.Vector3(px, py, pz),
    seed: Math.floor(rng() * 0xffffffff),
  };
}

export class CosmicMonuments {
  constructor(scene) {
    this.scene = scene;
    this.cellSize = WORLD.monumentCellSize || 1200;
    this.loadRadius = WORLD.monumentLoadRadius || 2;
    this.cells = new Map();
    this.currentCellKey = null;
    this.activeMonuments = [];
    this.externalNoiseTex = null;

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      for (const entry of this.cells.values()) {
        if (entry?.instance?.onResize) {
          entry.instance.onResize(pr);
        }
      }
    };
    window.addEventListener('resize', this._onResize);
  }

  _spawnCell(mx, my, mz) {
    const plan = planMonumentForCell(mx, my, mz, this.cellSize);
    if (!plan) return { plan: null, instance: null };

    const rng = mulberry32(plan.seed);
    let instance;

    if (plan.category === 'gas-giant') {
      instance = new PlanetaryMonument(rng, plan.position, {
        kind: 'gas-giant',
        variantIndex: plan.variantIndex,
      });
    } else if (plan.category === 'planetary-system') {
      instance = new PlanetaryMonument(rng, plan.position, {
        kind: 'planetary-system',
        variantIndex: plan.variantIndex,
      });
    } else {
      instance = new VolumetricNebulaMonument(rng, plan.position, {
        variant: plan.nebulaVariant,
      });
    }

    if (this.externalNoiseTex) {
      instance.applyExternalNoiseTexture(this.externalNoiseTex);
    }

    this.scene.add(instance.object3D);
    return { plan, instance };
  }

  _disposeCell(entry) {
    if (!entry || !entry.instance) return;
    this.scene.remove(entry.instance.object3D);
    entry.instance.dispose();
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    this.externalNoiseTex = tex;
    for (const entry of this.cells.values()) {
      entry?.instance?.applyExternalNoiseTexture(tex);
    }
  }

  update(dt, elapsed, playerPosition) {
    const mx = Math.floor(playerPosition.x / this.cellSize);
    const my = Math.floor(playerPosition.y / this.cellSize);
    const mz = Math.floor(playerPosition.z / this.cellSize);
    const cKey = monumentCellKey(mx, my, mz);

    if (cKey !== this.currentCellKey) {
      this.currentCellKey = cKey;
      const keep = new Set();
      const r = this.loadRadius;
      // Carrega faixa horizontal ampla (-r..r em X/Z) e vertical (-1..1 em Y) para manter FPS alto a 60Hz
      const ry = Math.min(1, r);

      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -ry; dy <= ry; dy++) {
          for (let dz = -r; dz <= r; dz++) {
            const kx = mx + dx;
            const ky = my + dy;
            const kz = mz + dz;
            const k = monumentCellKey(kx, ky, kz);
            keep.add(k);
            if (!this.cells.has(k)) {
              this.cells.set(k, this._spawnCell(kx, ky, kz));
            }
          }
        }
      }

      for (const [k, entry] of this.cells) {
        if (!keep.has(k)) {
          this._disposeCell(entry);
          this.cells.delete(k);
        }
      }

      this.activeMonuments = [];
      for (const entry of this.cells.values()) {
        if (entry.instance) {
          this.activeMonuments.push({
            category: entry.plan.category,
            variant: entry.instance.variantKey || entry.instance.variant,
            label: entry.instance.label,
            position: entry.instance.position,
            radius: entry.instance.radius || 180,
            hasRings: Boolean(entry.instance.hasRings),
            moonCount: entry.instance.moons ? entry.instance.moons.length : 0,
            chartColor: entry.instance.chartColor,
            instance: entry.instance,
          });
        }
      }
    }

    for (const m of this.activeMonuments) {
      if (m.category === 'nebula-monument') {
        m.instance.update(elapsed);
      } else {
        m.instance.update(dt, elapsed);
        m.instance.resolveProbeProximity(playerPosition);
      }
    }
  }

  getActiveMonuments() {
    return this.activeMonuments;
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    for (const entry of this.cells.values()) {
      this._disposeCell(entry);
    }
    this.cells.clear();
    this.activeMonuments = [];
  }
}
