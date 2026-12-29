import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { moonAngle, moonLocalPosition, moonWorldPosition } from '../src/world/planetOrbits.js';

const moon = {
  orbitRadius: 80,
  period: 20,
  phase: 0.5,
  inclination: 0.1,
};

describe('planetOrbits', () => {
  it('mantém a lua no raio orbital ao longo do tempo', () => {
    for (const time of [0, 3.2, 10, 19.9, 40]) {
      const p = moonLocalPosition(moon, time);
      const radial = Math.hypot(p.x, p.z);
      assert.ok(Math.abs(radial - moon.orbitRadius) < 1e-6);
    }
  });

  it('completa uma volta no período e permanece determinística', () => {
    const a = moonAngle(moon, 4);
    const b = moonAngle(moon, 4 + moon.period);
    assert.ok(Math.abs(a + Math.PI * 2 - b) < 1e-9);

    const p0 = moonLocalPosition(moon, 7.5);
    const p1 = moonLocalPosition(moon, 7.5);
    assert.deepEqual(p0, p1);
  });

  it('soma a posição do planeta pai', () => {
    const parent = { x: -340, y: 22, z: -310 };
    const local = moonLocalPosition(moon, 2);
    const world = moonWorldPosition(parent, moon, 2);
    assert.equal(world.x, local.x + parent.x);
    assert.equal(world.y, local.y + parent.y);
    assert.equal(world.z, local.z + parent.z);
  });
});
