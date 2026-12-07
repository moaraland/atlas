import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getZoneName, getZoneDistance } from '../src/world/ZoneNaming.js';
import { WORLD } from '../src/constants.js';

const ZONE_SPAN = WORLD.chunkSize * 3;

describe('ZoneNaming', () => {
  it('getZoneName é determinístico dentro da mesma macro-zona (3x3x3 chunks)', () => {
    const originName = getZoneName({ x: 0, y: 0, z: 0 });
    const insideSameZone = getZoneName({
      x: ZONE_SPAN - 1,
      y: ZONE_SPAN - 1,
      z: ZONE_SPAN - 1,
    });

    assert.equal(originName, insideSameZone);
    assert.match(originName, /^(as|os) \S+ \S+$/);
  });

  it('getZoneName trata coordenadas negativas e gera variedade entre zonas', () => {
    const negA = getZoneName({ x: -1, y: -1, z: -1 });
    const negB = getZoneName({ x: -ZONE_SPAN, y: -ZONE_SPAN, z: -ZONE_SPAN });
    assert.equal(negA, negB);

    const names = new Set();
    for (let x = -2; x <= 2; x += 1) {
      for (let z = -2; z <= 2; z += 1) {
        const name = getZoneName({ x: x * ZONE_SPAN, y: 0, z: z * ZONE_SPAN });
        assert.match(name, /^(as|os) \S+ \S+$/);
        names.add(name);
      }
    }
    assert.ok(names.size > 1, 'esperava nomes distintos entre macro-zonas');
  });

  it('getZoneDistance retorna 0 no centro da macro-zona e distância arredondada fora dele', () => {
    const half = ZONE_SPAN / 2;
    assert.equal(getZoneDistance({ x: half, y: half, z: half }), 0);
    assert.equal(getZoneDistance({ x: -half, y: -half, z: -half }), 0);

    const expectedOrigin = Math.round(Math.hypot(half, half, half) / 10);
    assert.equal(getZoneDistance({ x: 0, y: 0, z: 0 }), expectedOrigin);
  });
});
