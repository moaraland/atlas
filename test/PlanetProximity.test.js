import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA } from '../src/constants.js';
import { PLANET_LAYOUT } from '../src/data/planets.js';
import { keepOutRadius, resolveProximity } from '../src/world/planetProximity.js';

describe('planetProximity', () => {
  it('inclui a folga da câmera no raio de afastamento', () => {
    const keep = keepOutRadius(48);
    assert.ok(keep > 48 + CAMERA.followDistance);
    assert.equal(
      keep,
      48 + CAMERA.followDistance + CAMERA.followHeight + PLANET_LAYOUT.proximityMargin,
    );
  });

  it('não mexe na sonda quando ela está fora da folga', () => {
    const position = { x: 200, y: 0, z: 0 };
    const velocity = { x: -10, y: 0, z: 0 };
    const bodies = [{ radius: 20, position: { x: 0, y: 0, z: 0 } }];
    const touched = resolveProximity(position, velocity, bodies, 0.016);
    assert.equal(touched, false);
    assert.equal(position.x, 200);
    assert.equal(velocity.x, -10);
  });

  it('afasta a sonda e cancela a velocidade de entrada, sem salto seco', () => {
    const body = { radius: 20, position: { x: 0, y: 0, z: 0 } };
    const keep = keepOutRadius(body.radius);
    const position = { x: keep - 6, y: 0, z: 0 };
    const velocity = { x: -30, y: 2, z: 0 };
    const before = position.x;

    const touched = resolveProximity(position, velocity, [body], 0.05);
    assert.equal(touched, true);
    assert.ok(position.x > before);
    assert.ok(position.x - before < 6, 'o empurrão deve ser parcial, não um teleporte');
    assert.ok(velocity.x >= 0, 'a velocidade para dentro deve ser cancelada');
    assert.equal(velocity.y, 2);
  });
});
