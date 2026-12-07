import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  lerp,
  damp,
  randRange,
  randInt,
  distToSegment,
  pickWeighted,
} from '../src/utils/MathUtils.js';
import { mulberry32 } from '../src/core/Rng.js';

describe('MathUtils', () => {
  it('clamp limita valores dentro de [min, max]', () => {
    assert.equal(clamp(-5, 0, 10), 0);
    assert.equal(clamp(15, 0, 10), 10);
    assert.equal(clamp(4, 0, 10), 4);
  });

  it('lerp interpola linearmente entre a e b', () => {
    assert.equal(lerp(10, 20, 0), 10);
    assert.equal(lerp(10, 20, 1), 20);
    assert.equal(lerp(10, 20, 0.25), 12.5);
  });

  it('damp é independente do tamanho do passo (framerate-independent)', () => {
    assert.equal(damp(5, 10, 4, 0), 5);

    const oneStep = damp(0, 10, 3, 1);
    const halfStep = damp(0, 10, 3, 0.5);
    const twoHalfSteps = damp(halfStep, 10, 3, 0.5);

    assert.ok(oneStep > 0 && oneStep < 10);
    assert.ok(Math.abs(oneStep - twoHalfSteps) < 1e-12);
  });

  it('randRange e randInt respeitam os intervalos esperados', () => {
    assert.equal(randRange(() => 0, 10, 20), 10);
    assert.equal(randRange(() => 0.5, 10, 20), 15);

    assert.equal(randInt(() => 0, 5, 9), 5);
    assert.equal(randInt(() => 0.999999, 5, 9), 9);

    const rng = mulberry32(99);
    for (let i = 0; i < 100; i += 1) {
      const f = randRange(rng, -3, 7);
      assert.ok(f >= -3 && f < 7);
      const n = randInt(rng, 2, 6);
      assert.equal(Number.isInteger(n), true);
      assert.ok(n >= 2 && n <= 6);
    }
  });

  it('distToSegment calcula distância perpendicular, nas pontas e em segmento degenerado', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 10, y: 0, z: 0 };

    assert.equal(distToSegment({ x: 5, y: 0, z: 0 }, a, b), 0);
    assert.equal(distToSegment({ x: 5, y: 3, z: 4 }, a, b), 5);
    assert.equal(distToSegment({ x: -3, y: 4, z: 0 }, a, b), 5);
    assert.equal(distToSegment({ x: 13, y: 0, z: 4 }, a, b), 5);
    assert.equal(distToSegment({ x: 3, y: 4, z: 0 }, a, a), 5);
  });

  it('pickWeighted trata lista vazia, peso zero e seleção ponderada', () => {
    assert.equal(pickWeighted(() => 0.5, []), null);
    assert.equal(
      pickWeighted(() => 0.5, [
        { key: 'a', weight: 0 },
        { key: 'b', weight: 0 },
      ]),
      'a',
    );

    const entries = [
      { key: 'comum', weight: 0.65 },
      { key: 'raro', weight: 0.25 },
      { key: 'epica', weight: 0.1 },
    ];
    assert.equal(pickWeighted(() => 0.0, entries), 'comum');
    assert.equal(pickWeighted(() => 0.64, entries), 'comum');
    assert.equal(pickWeighted(() => 0.7, entries), 'raro');
    assert.equal(pickWeighted(() => 0.95, entries), 'epica');
    assert.equal(pickWeighted(() => 1.0, entries), 'epica');
  });
});
