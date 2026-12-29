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

  it('distribui galáxias grandes e aglomerado em 360° pelos 8 octantes sem amontoar', () => {
    const dirs = [...LARGE_GALAXIES.map((g) => g.dir), GALAXY_CLUSTER.dir].map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return [x / len, y / len, z / len];
    });
    const octants = new Set(dirs.map(([x, y, z]) => `${x >= 0 ? '+' : '-'}${y >= 0 ? '+' : '-'}${z >= 0 ? '+' : '-'}`));
    assert.equal(octants.size, 8, 'os 7 marcos grandes + aglomerado devem ocupar os 8 octantes');

    let minAngleDeg = 180;
    for (let i = 0; i < dirs.length; i++) {
      for (let j = i + 1; j < dirs.length; j++) {
        const dot = Math.max(-1, Math.min(1, dirs[i][0] * dirs[j][0] + dirs[i][1] * dirs[j][1] + dirs[i][2] * dirs[j][2]));
        const deg = (Math.acos(dot) * 180) / Math.PI;
        if (deg < minAngleDeg) minAngleDeg = deg;
      }
    }
    assert.ok(minAngleDeg >= 45, `separação angular mínima (${minAngleDeg.toFixed(1)}°) deve ser >= 45°`);

    const memberArea = GALAXY_CLUSTER.members.reduce((acc, m) => acc + m.radius * m.radius, 0);
    const clusterArea = GALAXY_CLUSTER.spread * GALAXY_CLUSTER.spread;
    assert.ok(memberArea / clusterArea < 0.45, 'aglomerado deve ter respiro visual sem sobrepor membros');
  });

  it('achata espirais de baixa razão de eixo para renderizar em perfil (edge-on)', async () => {
    const { GALAXY_DISC_FRAGMENT, GALAXY_DISC_FRAGMENT_INSTANCED } = await import(
      '../src/world/galaxyShaders.js'
    );
    assert.match(GALAXY_DISC_FRAGMENT, /vec2 sp = vec2\(p\.x,\s*p\.y \/ discY\)/);
    assert.match(GALAXY_DISC_FRAGMENT_INSTANCED, /vec2 sp = vec2\(p\.x,\s*p\.y \/ discY\)/);
  });
});
