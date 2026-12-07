import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { planMonumentForCell, monumentCellKey } from '../src/world/CosmicMonuments.js';
import { GAS_GIANT_VARIANTS, PLANETARY_SYSTEM_VARIANTS } from '../src/world/PlanetarySystem.js';
import { NEBULA_MONUMENT_TYPES } from '../src/world/VolumetricNebulas.js';
import { GALAXY_CATALOG } from '../src/world/SpiralGalaxies.js';

describe('CosmicMonuments & DeepSky Galaxies', () => {
  it('planMonumentForCell é determinístico e posiciona o monumento inicial longe da origem (0,0,0)', () => {
    const first = planMonumentForCell(0, 0, 0);
    const second = planMonumentForCell(0, 0, 0);
    assert.ok(first);
    assert.deepEqual(first, second);

    const distFromOrigin = first.position.distanceTo(new THREE.Vector3(0, 0, 0));
    assert.ok(
      distFromOrigin > 350,
      `monumento inicial muito próximo do spawn da sonda: ${distFromOrigin}`,
    );
  });

  it('distribui as 4 variações de gigantes gasosos, sistemas planetários e 3 nebulosas monumentais pelo horizonte', () => {
    const categories = new Set();
    const gasVariants = new Set();
    const nebulaVariants = new Set();
    let totalSpawned = 0;

    for (let mx = -3; mx <= 3; mx++) {
      for (let my = -1; my <= 1; my++) {
        for (let mz = -3; mz <= 3; mz++) {
          const plan = planMonumentForCell(mx, my, mz);
          if (!plan) continue;
          totalSpawned++;
          categories.add(plan.category);
          if (plan.category === 'gas-giant') {
            gasVariants.add(plan.variantIndex);
          } else if (plan.category === 'nebula-monument') {
            nebulaVariants.add(plan.nebulaVariant);
          }
        }
      }
    }

    assert.ok(totalSpawned >= 35, `poucos monumentos gerados: ${totalSpawned}`);
    assert.ok(categories.has('gas-giant'), 'faltou gigante gasoso');
    assert.ok(categories.has('planetary-system'), 'faltou sistema planetário com luas');
    assert.ok(categories.has('nebula-monument'), 'faltou monumento de nebulosa volumétrica');

    assert.equal(
      gasVariants.size,
      GAS_GIANT_VARIANTS.length,
      `esperava todas as ${GAS_GIANT_VARIANTS.length} variações de gigantes gasosos`,
    );
    assert.equal(PLANETARY_SYSTEM_VARIANTS.length >= 3, true);

    for (const nebType of NEBULA_MONUMENT_TYPES) {
      assert.ok(nebulaVariants.has(nebType), `faltou nebulosa monumental do tipo ${nebType}`);
    }

    assert.equal(monumentCellKey(1, 0, -1), 'M:1|0|-1');
  });

  it('GALAXY_CATALOG inclui Andrômeda (M31 + 2 satélites M32/M110) e diversidade morfológica completa', () => {
    const ids = new Set(GALAXY_CATALOG.map((g) => g.id));
    const types = new Set(GALAXY_CATALOG.map((g) => g.type));

    assert.ok(ids.has('andromeda-m31'), 'faltou Galáxia de Andrômeda (M31)');
    assert.ok(ids.has('andromeda-sat-m32'), 'faltou satélite M32 de Andrômeda');
    assert.ok(ids.has('andromeda-sat-m110'), 'faltou satélite M110 de Andrômeda');

    assert.ok(types.has('spiral'), 'faltou galáxia espiral');
    assert.ok(types.has('elliptical'), 'faltou galáxia elíptica');
    assert.ok(types.has('lenticular'), 'faltou galáxia lenticular');
    assert.ok(types.has('irregular'), 'faltou galáxia irregular');
  });

  it('instancia, atualiza órbitas/shaders e descarta CosmicMonuments sem erros', async () => {
    const prevWindow = globalThis.window;
    const prevDoc = globalThis.document;
    globalThis.window = {
      devicePixelRatio: 1,
      innerWidth: 1280,
      innerHeight: 720,
      addEventListener() {},
      removeEventListener() {},
    };
    globalThis.document = {
      createElement(tag) {
        if (tag === 'canvas') {
          return {
            width: 128,
            height: 128,
            getContext() {
              return {
                createImageData(w, h) {
                  return { data: new Uint8ClampedArray(w * h * 4) };
                },
                putImageData() {},
              };
            },
          };
        }
        return {};
      },
    };

    try {
      const { CosmicMonuments } = await import('../src/world/CosmicMonuments.js');
      const { SpiralGalaxies } = await import('../src/world/SpiralGalaxies.js');

      const scene = new THREE.Scene();
      const monuments = new CosmicMonuments(scene);
      const playerPos = new THREE.Vector3(0, 0, 0);
      monuments.update(0.016, 2.5, playerPos);

      const active = monuments.getActiveMonuments();
      assert.ok(active.length > 20);
      assert.ok(active.some((m) => m.category === 'gas-giant' && m.hasRings));
      assert.ok(active.some((m) => m.category === 'planetary-system' && m.moonCount >= 2));
      assert.ok(active.some((m) => m.variant === 'pillars'));
      assert.ok(active.some((m) => m.variant === 'elephant-trunk'));
      assert.ok(active.some((m) => m.variant === 'tarantula'));

      const galaxies = new SpiralGalaxies(scene, 108);
      galaxies.update(new THREE.Vector3(500, 120, -800), 4.0);
      assert.ok(galaxies.group.children.length >= GALAXY_CATALOG.length);

      monuments.dispose();
      galaxies.dispose();
      assert.equal(monuments.getActiveMonuments().length, 0);
    } finally {
      globalThis.window = prevWindow;
      globalThis.document = prevDoc;
    }
  });
});
