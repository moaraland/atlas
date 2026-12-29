import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTANT_FIELD,
  GALAXY_CLUSTER,
  GALAXY_TYPE,
  LARGE_GALAXIES,
  REDSHIFT_COLORS,
  REDSHIFT_FIELD,
  RELIC_SIGNAL_COLORS,
  clusterEllipticalShareNearCenter,
  distantGalaxyCount,
  largeGalaxyTypes,
  typeIndex,
} from '../src/data/galaxyCatalog.js';

describe('catálogo de galáxias do fundo profundo', () => {
  it('expõe os quatro tipos reconhecíveis por silhueta', () => {
    const types = largeGalaxyTypes();
    assert.deepEqual(types.sort(), ['elliptical', 'irregular', 'lenticular', 'spiral']);
    assert.equal(typeIndex('elliptical'), GALAXY_TYPE.elliptical);
    assert.equal(typeIndex('lenticular'), GALAXY_TYPE.lenticular);
    assert.equal(typeIndex('irregular'), GALAXY_TYPE.irregular);
    assert.equal(typeIndex('spiral'), GALAXY_TYPE.spiral);
  });

  it('varia espirais grandes em barra, enrolamento e perfil', () => {
    const spirals = LARGE_GALAXIES.filter((g) => g.type === 'spiral');
    assert.ok(spirals.length >= 3);
    assert.ok(spirals.some((g) => g.bar >= 0.7));
    assert.ok(spirals.some((g) => g.twist <= 2.6));
    assert.ok(spirals.some((g) => g.twist >= 4.2));
    assert.ok(spirals.some((g) => g.axisRatio <= 0.22));
    assert.ok(spirals.some((g) => g.axisRatio >= 0.7));
  });

  it('mantém o aglomerado com elípticas comuns perto do centro', () => {
    assert.ok(GALAXY_CLUSTER.members.length >= 10);
    const types = new Set(GALAXY_CLUSTER.members.map((m) => m.type));
    assert.ok(types.has('elliptical'));
    assert.ok(types.has('spiral'));
    assert.ok(types.has('lenticular') || types.has('irregular'));
    assert.ok(clusterEllipticalShareNearCenter() >= 0.75);
    const ids = GALAXY_CLUSTER.members.map((m, i) => `${m.type}-${m.radius}-${i}`);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('separa pontos de desvio para o vermelho das cores de relíquia', () => {
    assert.ok(REDSHIFT_FIELD.count >= 120);
    assert.ok(REDSHIFT_FIELD.sizeMin >= 3);
    assert.ok(REDSHIFT_FIELD.sizeMax <= 6);
    assert.ok(REDSHIFT_FIELD.pointScale >= 700);
    for (const hex of REDSHIFT_COLORS) {
      assert.equal(RELIC_SIGNAL_COLORS.includes(hex), false);
      const n = Number.parseInt(hex.slice(1), 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      assert.ok(r > g && r > b, `${hex} deve pender ao vermelho/laranja`);
    }
  });

  it('mantém o campo distante esparso e com mistura de tipos', () => {
    const w = DISTANT_FIELD.typeWeights;
    const sum = w.elliptical + w.lenticular + w.irregular + w.spiral;
    assert.ok(Math.abs(sum - 1) < 1e-6);
    assert.ok(w.elliptical > 0.2 && w.spiral > 0.2);
    assert.ok(distantGalaxyCount(0.72) >= 60);
    assert.ok(distantGalaxyCount(1) <= 90);
    assert.ok(DISTANT_FIELD.sizeMax <= 24);
  });
});
