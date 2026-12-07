import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getVeilForDistance,
  getDistanceForVeil,
  getVeilProfile,
  getLightStage,
  getLightStageConfig,
  toRoman,
  hexToHsl,
  makeRelicKey,
  SessionRelicTracker,
} from '../src/core/VeilsAndLight.js';
import { VEILS } from '../src/data/veils.js';
import { LIGHT_STAGES } from '../src/data/lightStages.js';

describe('VeilsAndLight', () => {
  it('getVeilForDistance trata zero, negativos, NaN, limiares exatos e valores enormes', () => {
    assert.equal(getVeilForDistance(0), 1);
    assert.equal(getVeilForDistance(-100), 1);
    assert.equal(getVeilForDistance(NaN), 1);
    assert.equal(getVeilForDistance(Infinity), 1);

    // Limiares exatos: 2200, 4800, 7800, 11200, 15000, 19200
    assert.equal(getVeilForDistance(2199.9), 1);
    assert.equal(getVeilForDistance(2200), 2);
    assert.equal(getVeilForDistance(4799.9), 2);
    assert.equal(getVeilForDistance(4800), 3);
    assert.equal(getVeilForDistance(7800), 4);
    assert.equal(getVeilForDistance(11200), 5);
    assert.equal(getVeilForDistance(15000), 6);
    assert.equal(getVeilForDistance(19200), 7);
    assert.equal(getVeilForDistance(19200 + 4200), 8);

    // Coerência com getDistanceForVeil
    for (let v = 1; v <= 20; v += 1) {
      const d = getDistanceForVeil(v);
      assert.equal(getVeilForDistance(d), v);
      if (v > 1) assert.equal(getVeilForDistance(d - 0.01), v - 1);
    }

    // Valor enorme (O(1) sem travar)
    const hugeVeil = getVeilForDistance(1e7);
    assert.ok(Number.isInteger(hugeVeil) && hugeVeil > 2000);
  });

  it('getVeilProfile retorna perfis válidos para Véus 1..100 respeitando todos os tetos seguros', () => {
    assert.equal(getVeilProfile(0).veil, 1);
    assert.equal(getVeilProfile(-5).veil, 1);

    const v1 = getVeilProfile(1);
    assert.equal(v1.background, '#03040a');
    assert.equal(v1.fogDensity, 0.0011);
    assert.deepEqual(v1.rarities, { comum: 0.65, raro: 0.25, epica: 0.1 });
    assert.deepEqual(v1.anomalies, { shockwave: 0.5, blackHole: 0.05, magnetar: 0.07 });

    const v5 = getVeilProfile(5);
    assert.equal(v5.background, '#02050c');
    assert.equal(v5.fogDensity, 0.00078);
    assert.equal(v5.bloomStrength, 0.76);
    assert.equal(v5.bloomHushed, 0.35);

    for (let veil = 1; veil <= 100; veil += 1) {
      const p = getVeilProfile(veil);
      assert.equal(p.veil, veil);
      assert.ok(p.anomalies.shockwave <= VEILS.maxShockwaveChance, `SW teto em véu ${veil}`);
      assert.ok(p.anomalies.blackHole <= VEILS.maxBlackHoleChance, `BH teto em véu ${veil}`);
      assert.ok(p.anomalies.magnetar <= VEILS.maxMagnetarChance, `Mag teto em véu ${veil}`);
      assert.ok(p.rarities.epica <= VEILS.maxEpicWeight, `Epic teto em véu ${veil}`);
      assert.ok(p.bloomStrength <= VEILS.maxBloomStrength, `Bloom teto em véu ${veil}`);
      assert.ok(p.bloomHushed <= VEILS.maxBloomHushed, `Bloom hushed teto em véu ${veil}`);

      const bgHsl = hexToHsl(p.background);
      const fogHsl = hexToHsl(p.fog);
      assert.ok(bgHsl.l <= VEILS.maxBgLightness + 1e-6, `BG lightness > 7% em véu ${veil}: ${bgHsl.l}`);
      assert.ok(fogHsl.l <= VEILS.maxBgLightness + 1e-6, `Fog lightness > 7% em véu ${veil}: ${fogHsl.l}`);

      assert.equal(p.nebula.length, 4);
      if (veil >= 6) {
        assert.ok(Math.abs(p.hueShiftDeg) <= VEILS.maxHueShiftDeg);
        // Raridades e anomalias em VI+ ficam travadas no teto do Véu V
        assert.deepEqual(p.rarities, v5.rarities);
        assert.deepEqual(p.anomalies, v5.anomalies);
        for (const nebHex of p.nebula) {
          const nebHsl = hexToHsl(nebHex);
          assert.ok(
            nebHsl.s <= VEILS.maxNebulaSaturation + 1e-6,
            `Nebula sat > 55% em véu ${veil}: ${nebHex} (${nebHsl.s})`,
          );
        }
      }
    }

    // Ciclo harmônico VI..IX cicla arquétipos II..V (índices 1..4) com +10°, X..XIII com -10°
    assert.equal(getVeilProfile(6).archetypeIndex, 1);
    assert.equal(getVeilProfile(6).hueShiftDeg, 10);
    assert.equal(getVeilProfile(7).archetypeIndex, 2);
    assert.equal(getVeilProfile(8).archetypeIndex, 3);
    assert.equal(getVeilProfile(9).archetypeIndex, 4);
    assert.equal(getVeilProfile(10).archetypeIndex, 1);
    assert.equal(getVeilProfile(10).hueShiftDeg, -10);
  });

  it('getLightStage e getLightStageConfig tratam zero, negativos, limiares e clamp no Estágio 4', () => {
    assert.equal(getLightStage(-10), 0);
    assert.equal(getLightStage(NaN), 0);
    assert.equal(getLightStage(0), 0);
    assert.equal(getLightStage(59), 0);
    assert.equal(getLightStage(60), 1);
    assert.equal(getLightStage(159), 1);
    assert.equal(getLightStage(160), 2);
    assert.equal(getLightStage(319), 2);
    assert.equal(getLightStage(320), 3);
    assert.equal(getLightStage(549), 3);
    assert.equal(getLightStage(550), 4);
    assert.equal(getLightStage(1e6), 4);

    assert.equal(getLightStageConfig(-1).stage, 0);
    assert.equal(getLightStageConfig(99).stage, 4);
    assert.equal(getLightStageConfig(3).starChartRange, LIGHT_STAGES[3].starChartRange);
    assert.equal(getLightStageConfig(4).radarRange, 340);
    assert.equal(getLightStageConfig(4).communeRange, 1200);
    assert.equal(getLightStageConfig(4).communeDurationMs, 8000);
    assert.equal(getLightStageConfig(4).magnetRadius, 38);
  });

  it('toRoman formata I..X e usa arábico limpo acima de X', () => {
    assert.equal(toRoman(1), 'I');
    assert.equal(toRoman(4), 'IV');
    assert.equal(toRoman(5), 'V');
    assert.equal(toRoman(10), 'X');
    assert.equal(toRoman(11), '11');
    assert.equal(toRoman(25), '25');
  });

  it('SessionRelicTracker deduplica relíquias por chunkKey:relicIndex na sessão', () => {
    const tracker = new SessionRelicTracker();
    const keyA = makeRelicKey('0|0|0', 2);
    assert.equal(keyA, '0|0|0:2');

    assert.equal(tracker.isCollected('0|0|0', 2), false);
    tracker.markCollected('0|0|0', 2);
    assert.equal(tracker.isCollected('0|0|0', 2), true);
    assert.equal(tracker.isKeyCollected('0|0|0:2'), true);
    assert.equal(tracker.isCollected('0|0|0', 3), false);
    assert.equal(tracker.isCollected('1|0|0', 2), false);
    assert.equal(tracker.size, 1);

    tracker.markKeyCollected('1|-1|2:0');
    assert.equal(tracker.isCollected('1|-1|2', 0), true);
    assert.equal(tracker.size, 2);

    tracker.clear();
    assert.equal(tracker.size, 0);
    assert.equal(tracker.isCollected('0|0|0', 2), false);
  });
});
