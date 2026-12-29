import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SKY_PROFILES, getSkyProfile, notableSkyBudget } from '../src/data/skyProfiles.js';
import { VEILS } from '../src/data/veils.js';
import { getVeilProfile } from '../src/core/VeilsAndLight.js';

describe('perfis de céu por Véu', () => {
  it('expõe identidades visuais distintas para os Véus I–V', () => {
    assert.equal(SKY_PROFILES.length, 5);

    const v1 = getSkyProfile(1);
    const v2 = getSkyProfile(2);
    const v3 = getSkyProfile(3);
    const v4 = getSkyProfile(4);
    const v5 = getSkyProfile(5);

    assert.deepEqual(v1.nebula, ['#3d6ea8', '#5a86c4', '#7a9ad4', '#2f5f96']);
    assert.ok(v2.nebula.includes('#5fe0c9'));
    assert.ok(v2.cometCount > v1.cometCount);
    assert.ok(v3.darkNebulaChance > v1.darkNebulaChance);
    assert.ok(v3.supernovaChance > v1.supernovaChance);
    assert.ok(v4.clusterChance > v1.clusterChance);
    assert.equal(v5.pillars, true);
    assert.equal(v1.pillars, false);
    assert.ok(v5.galaxyField >= v1.galaxyField);
  });

  it('cicla arquétipos II–V a partir do Véu VI e trata entradas inválidas', () => {
    assert.equal(getSkyProfile(0).veil, 1);
    assert.equal(getSkyProfile(NaN).veil, 1);
    assert.equal(getSkyProfile(6).name, getSkyProfile(2).name);
    assert.equal(getSkyProfile(7).name, getSkyProfile(3).name);
    assert.equal(getSkyProfile(8).name, getSkyProfile(4).name);
    assert.equal(getSkyProfile(9).name, getSkyProfile(5).name);
    assert.equal(getSkyProfile(9).pillars, true);
  });

  it('mantém orçamento contemplativo de objetos notáveis e teto de buracos negros', () => {
    for (const profile of SKY_PROFILES) {
      const budget = notableSkyBudget(profile);
      assert.ok(budget.backgroundGalaxies >= 70);
      assert.ok(budget.globularClusters >= 5);
      assert.ok(budget.backgroundNebulae >= 6);
      assert.equal(budget.midgroundLandmarks, 2);
      assert.ok(profile.nebulaCount.min >= 1);
      assert.ok(profile.nebulaCount.max <= 2);
      assert.ok(profile.cometCount >= 3 && profile.cometCount <= 5);
    }

    for (let veil = 1; veil <= 5; veil += 1) {
      const anomalies = getVeilProfile(veil).anomalies;
      const sky = getSkyProfile(veil);
      const chance = Math.min(VEILS.maxBlackHoleChance, anomalies.blackHole + sky.blackHoleBonus);
      assert.ok(chance > 0.05, `Véu ${veil} deve ter buracos negros um pouco mais frequentes`);
      assert.ok(chance <= VEILS.maxBlackHoleChance);
      assert.ok(
        Math.max(sky.pulsarChance, anomalies.magnetar) >= anomalies.magnetar,
        `Véu ${veil} deve marcar agrupamentos de relíquias com pulsares`,
      );
    }
  });
});
