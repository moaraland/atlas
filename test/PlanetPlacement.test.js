import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JUPITER, NEPTUNE, PLANET_LAYOUT, SATURN } from '../src/data/planets.js';
import {
  fadeForDistance,
  jupiterBody,
  neptuneBody,
  placePlanetsInRegion,
  planetsNear,
  saturnBody,
} from '../src/world/planetPlacement.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

describe('planetPlacement', () => {
  it('coloca Júpiter, Saturno (com anéis) e o Gigante Azul-Gelo visíveis no arco frontal e bem separados', () => {
    const jupiter = jupiterBody();
    const saturn = saturnBody();
    const neptune = neptuneBody();
    const origin = { x: 0, y: 0, z: 0 };
    const pillarsPos = { x: -90, y: 155, z: -590 };

    for (const body of [jupiter, saturn, neptune]) {
      const d = distance(body.position, origin);
      assert.ok(d > 600 && d < 900, `${body.id} deve estar a distância confortável do berço`);
      assert.ok(body.position.z < 0, `${body.id} deve ficar no hemisfério frontal iluminado`);
      assert.ok(distance(body.position, pillarsPos) > 380, `${body.id} deve manter folga dos Pilares`);
    }

    assert.ok(jupiter.radius <= 30);
    assert.equal(jupiter.moons.length, 2);
    assert.equal(jupiter.rings, null);

    assert.equal(saturn.id, 'saturn');
    assert.ok(Boolean(saturn.rings && saturn.rings.outerScale > saturn.rings.innerScale));
    assert.equal(saturn.moons.length, 2);
    assert.ok(
      saturn.moons.every((moon) => moon.orbitRadius > saturn.radius * saturn.rings.outerScale),
      'luas de Saturno devem orbitar fora dos anéis',
    );
    assert.equal(SATURN.atmosphere, true);

    assert.equal(neptune.id, 'neptune');
    assert.equal(neptune.moons.length, 3);
    assert.equal(NEPTUNE.atmosphere, true);

    assert.ok(distance(jupiter.position, saturn.position) > 850);
    assert.ok(distance(jupiter.position, neptune.position) > 500);
    assert.ok(distance(saturn.position, neptune.position) > 1100);
  });

  it('espalha mundos com folga mínima e sem repetir o mesmo ponto', () => {
    const { jupiter, saturn, neptune, wanderers } = placePlanetsInRegion(-2, 2);
    assert.ok(wanderers.length >= 1, 'esperava pelo menos um mundo errante na região');

    const ids = new Set(wanderers.map((body) => body.id));
    assert.equal(ids.size, wanderers.length);

    for (const body of wanderers) {
      assert.ok(distance(body.position, { x: 0, y: 0, z: 0 }) >= PLANET_LAYOUT.spawnClearance);
      assert.ok(distance(body.position, jupiter.position) >= PLANET_LAYOUT.jupiterClearance);
      assert.ok(distance(body.position, saturn.position) >= PLANET_LAYOUT.saturnClearance);
      assert.ok(distance(body.position, neptune.position) >= PLANET_LAYOUT.neptuneClearance);
      assert.equal(body.moons.length, 0);
      assert.ok(body.kind === 'rocky' || body.kind === 'ocean');
    }

    for (let i = 0; i < wanderers.length; i += 1) {
      for (let j = i + 1; j < wanderers.length; j += 1) {
        assert.ok(
          distance(wanderers[i].position, wanderers[j].position) >= PLANET_LAYOUT.minSeparation,
        );
      }
    }
  });

  it('é determinístico e some com o fade além da névoa', () => {
    const a = placePlanetsInRegion(-1, 1);
    const b = placePlanetsInRegion(-1, 1);
    assert.deepEqual(
      a.wanderers.map((body) => body.position),
      b.wanderers.map((body) => body.position),
    );
    assert.equal(fadeForDistance(PLANET_LAYOUT.fadeStart - 10), 1);
    assert.equal(fadeForDistance(PLANET_LAYOUT.fadeEnd + 10), 0);
    assert.ok(fadeForDistance((PLANET_LAYOUT.fadeStart + PLANET_LAYOUT.fadeEnd) / 2) < 1);
    assert.equal(JUPITER.atmosphere, true);
  });

  it('não troca o mundo errante só porque a sonda andou', () => {
    const { wanderers } = placePlanetsInRegion(-2, 2);
    assert.ok(wanderers.length >= 1);
    const body = wanderers[0];
    const near = planetsNear(body.position);
    const far = planetsNear({
      x: body.position.x + 40,
      y: body.position.y,
      z: body.position.z - 30,
    });
    assert.ok(near.wanderers.some((item) => item.id === body.id));
    assert.ok(far.wanderers.some((item) => item.id === body.id));
  });

  it('remove e descarta mundos errantes quando a sonda sai da região próxima', async () => {
    const THREE = await import('three');
    const { PlanetaryBodies } = await import('../src/world/PlanetaryBodies.js');
    const scene = new THREE.Scene();
    const bodies = new PlanetaryBodies(scene);
    const wanderer = bodies.findAnyWanderer();
    assert.ok(wanderer);

    bodies.update(0.016, 1, wanderer.position, scene);
    assert.ok(bodies.wandererViews.has(wanderer.id));
    const view = bodies.wandererViews.get(wanderer.id);
    assert.ok(bodies.group.children.includes(view.mesh));

    const farAway = {
      x: wanderer.position.x + PLANET_LAYOUT.loadRadius * 4,
      y: wanderer.position.y,
      z: wanderer.position.z + PLANET_LAYOUT.loadRadius * 4,
    };
    bodies.update(0.016, 2, farAway, scene);
    assert.equal(bodies.wandererViews.has(wanderer.id), false);
    assert.equal(bodies.group.children.includes(view.mesh), false);
  });
});
