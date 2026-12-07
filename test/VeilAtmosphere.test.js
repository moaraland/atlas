import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../src/core/EventBus.js';
import { VeilAtmosphere } from '../src/world/VeilAtmosphere.js';
import { VEILS } from '../src/data/veils.js';

function createMockSceneParts() {
  const scene = {
    background: new THREE.Color('#03040a'),
    fog: { color: new THREE.Color('#03040a'), density: 0.0011 },
  };
  const hemiLight = {
    color: new THREE.Color('#9ec0ff'),
    groundColor: new THREE.Color('#1c1433'),
    intensity: 0.65,
  };
  const keyLight = { color: new THREE.Color('#fff1dc'), intensity: 2.1 };
  const rimLight = { color: new THREE.Color('#5fb8ff'), intensity: 0.85 };
  let lastBloom = null;
  const postFX = {
    setBloomTarget(v) {
      lastBloom = v;
    },
    getLastBloom() {
      return lastBloom;
    },
  };
  return { scene, hemiLight, keyLight, rimLight, postFX };
}

describe('VeilAtmosphere', () => {
  it('interpola suavemente em ~10 s até o novo Véu e respeita Q (hushed) sem clarão', () => {
    const bus = new EventBus();
    const parts = createMockSceneParts();
    const atm = new VeilAtmosphere({ ...parts, bus });

    // Inicialmente Véu I normal
    assert.equal(parts.postFX.getLastBloom(), 0.68);
    assert.equal(parts.scene.fog.density, 0.0011);

    // Ativa Q (silêncio) antes da transição de Véu
    bus.emit('hush-changed', true);
    assert.equal(parts.postFX.getLastBloom(), 0.32);

    // Muda para Véu V com Q ativo
    bus.emit('veil-changed', 5);
    for (let i = 0; i < 20; i += 1) {
      atm.update(0.5); // total 10 s
      assert.ok(
        parts.postFX.getLastBloom() <= VEILS.maxBloomHushed + 1e-6,
        `bloom vazou acima de bloomHushed durante transição: ${parts.postFX.getLastBloom()}`,
      );
    }

    assert.ok(Math.abs(parts.scene.fog.density - 0.00078) < 1e-6);
    assert.ok(Math.abs(parts.postFX.getLastBloom() - 0.35) < 1e-6);

    // Desativa Q -> sobe para bloomStrength do Véu V (<= 0.76)
    bus.emit('hush-changed', false);
    assert.ok(Math.abs(parts.postFX.getLastBloom() - 0.76) < 1e-6);
  });
});
