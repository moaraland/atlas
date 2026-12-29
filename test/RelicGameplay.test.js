import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RELIC, PLAYER } from '../src/constants.js';
import { mulberry32 } from '../src/core/Rng.js';
import {
  magnetPullDistance,
  relicApproachFactor,
  relicBeaconWorldSize,
  shouldCollectRelic,
} from '../src/world/relicLogic.js';
import {
  countRelicsWithin,
  planRelicPositions,
  relicClusterDistance,
} from '../src/world/relicSpawn.js';
import { radarElevationCue } from '../src/ui/radarCues.js';

describe('coleta e aproximação de relíquias', () => {
  it('usa raio de coleta folgado e magnetismo mais forte que o protótipo', () => {
    assert.equal(RELIC.collectRadius, 7);
    assert.equal(PLAYER.collectRadius, 7);
    assert.ok(RELIC.magnetStrength > 14);
    assert.equal(PLAYER.magnetStrength, RELIC.magnetStrength);
  });

  it('coleta por proximidade ou pelo trajeto do frame', () => {
    assert.equal(shouldCollectRelic(6.9), true);
    assert.equal(shouldCollectRelic(7), false);
    assert.equal(shouldCollectRelic(3.5), true);
  });

  it('reforça o puxão magnético em velocidade de cruzeiro e impulso', () => {
    const base = magnetPullDistance({
      dist: 12,
      magnetRadius: 30,
      magnetStrength: RELIC.magnetStrength,
      speedRatio: 0,
      dt: 0.016,
    });
    const cruise = magnetPullDistance({
      dist: 12,
      magnetRadius: 30,
      magnetStrength: RELIC.magnetStrength,
      speedRatio: 0.48,
      dt: 0.016,
    });
    const surge = magnetPullDistance({
      dist: 12,
      magnetRadius: 30,
      magnetStrength: RELIC.magnetStrength,
      speedRatio: 1,
      dt: 0.016,
    });

    assert.ok(base > 0);
    assert.ok(cruise > base);
    assert.ok(surge > cruise);
    assert.equal(
      magnetPullDistance({ dist: 40, magnetRadius: 30, dt: 0.016 }),
      0,
    );
  });

  it('sobe o fator de aproximação a partir de ~60 u e zera além disso', () => {
    assert.equal(relicApproachFactor(60), 0);
    assert.equal(relicApproachFactor(90), 0);
    assert.ok(relicApproachFactor(40) > 0.2);
    assert.ok(relicApproachFactor(12) > relicApproachFactor(40));
    assert.equal(relicApproachFactor(0), 1);
  });

  it('mantém tamanho aparente mínimo do farol à distância', () => {
    const baseScale = RELIC.haloBaseScale.comum;
    const near = relicBeaconWorldSize({ distance: 18, baseScale, approachFactor: 0 });
    const far = relicBeaconWorldSize({ distance: 480, baseScale, approachFactor: 0 });
    const approaching = relicBeaconWorldSize({ distance: 24, baseScale, approachFactor: 1 });

    assert.ok(far > near);
    assert.ok(far >= 480 * RELIC.minAngularSize - 1e-9);
    assert.ok(approaching > near);
  });
});

describe('spawn de relíquias', () => {
  it('garante 1–2 relíquias perto da origem no chunk inicial', () => {
    const rng = mulberry32(12345);
    const origin = { x: 0, y: 0, z: 0 };
    const positions = planRelicPositions({
      rng,
      origin,
      size: 600,
      count: 7,
      startFocus: { x: 0, y: 0, z: 0 },
    });

    assert.equal(positions.length, 7);
    assert.ok(countRelicsWithin(positions, origin, RELIC.nearbyRadius) >= 2);
    for (const p of positions) {
      assert.ok(p.x >= 0 && p.x <= 600);
      assert.ok(p.y >= 0 && p.y <= 600);
      assert.ok(p.z >= 0 && p.z <= 600);
    }
  });

  it('garante relíquias perto do centro nos demais chunks', () => {
    const rng = mulberry32(99);
    const origin = { x: 600, y: 0, z: -600 };
    const center = { x: 900, y: 300, z: -300 };
    const positions = planRelicPositions({
      rng,
      origin,
      size: 600,
      count: 6,
    });
    assert.ok(countRelicsWithin(positions, center, RELIC.nearbyRadius) >= 2);
  });

  it('agrupa parte das relíquias junto de nebulosas e anomalias', () => {
    const rng = mulberry32(7);
    const origin = { x: 0, y: 0, z: 0 };
    const anchors = [
      { x: 420, y: 380, z: 410 },
      { x: 180, y: 460, z: 220 },
    ];
    const positions = planRelicPositions({
      rng,
      origin,
      size: 600,
      count: 8,
      anchors,
      clusterChance: 1,
      nearbyCount: 2,
    });

    const clustered = positions.slice(2);
    assert.ok(clustered.length >= 4);
    for (const p of clustered) {
      assert.ok(relicClusterDistance(p, anchors) <= RELIC.clusterSpread + 24);
    }
  });
});

describe('radar de elevação', () => {
  it('indica com clareza se a relíquia está acima ou abaixo da sonda', () => {
    assert.deepEqual(radarElevationCue(1.5), {
      show: false,
      dir: 0,
      strength: 0,
      label: '',
    });

    const above = radarElevationCue(36);
    assert.equal(above.show, true);
    assert.equal(above.dir, 1);
    assert.equal(above.label, 'acima');
    assert.ok(above.strength >= 0.4);

    const below = radarElevationCue(-52);
    assert.equal(below.show, true);
    assert.equal(below.dir, -1);
    assert.equal(below.label, 'abaixo');
    assert.ok(below.strength > above.strength);

    const far = radarElevationCue(-52, { distance: 220 });
    assert.equal(far.show, false);
  });
});
