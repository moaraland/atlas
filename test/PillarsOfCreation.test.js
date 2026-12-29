import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DEFAULT_PILLARS_POSITION,
  DEFAULT_PILLARS_TEXTURE_URL,
  PillarsOfCreation,
} from '../src/world/PillarsOfCreation.js';

function withMockDocument(fn) {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement() {
      return {
        width: 0,
        height: 0,
        getContext() {
          return {
            createRadialGradient() {
              return { addColorStop() {} };
            },
            createImageData(w, h) {
              return { data: new Uint8ClampedArray(w * h * 4) };
            },
            putImageData() {},
            fillRect() {},
            fillStyle: '',
          };
        },
      };
    },
  };
  try {
    return fn();
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}

describe('PillarsOfCreation', () => {
  it('instancia com textura injetada, aplica intensidade, atualiza e descarta recursos', () => {
    withMockDocument(() => {
      const scene = new THREE.Scene();
      const tex = new THREE.DataTexture(new Uint8Array([255, 180, 100, 255]), 1, 1, THREE.RGBAFormat);
      tex.needsUpdate = true;

      const pillars = new PillarsOfCreation(scene, {
        position: new THREE.Vector3(480, -45, -360),
        scale: 270,
        intensity: 0.84,
        texture: tex,
      });

      assert.equal(scene.children.includes(pillars.object3D), true);
      assert.equal(pillars.texturedMaterials.length, 3);
      assert.equal(pillars.opacityTargets.length, 4);
      assert.ok(Math.abs(pillars.opacityTargets[2].uniform.value - 0.84) < 1e-6);

      pillars.setIntensity(0.96);
      assert.ok(Math.abs(pillars.opacityTargets[2].uniform.value - 0.96) < 1e-6);

      pillars.update(3.5, new THREE.Vector3(0, 0, 0));
      assert.equal(pillars.animatedMaterials[0].uniforms.uTime.value, 3.5);

      pillars.dispose();
      assert.equal(scene.children.includes(pillars.object3D), false);
      assert.equal(pillars.ownedGeometries.length, 0);
      assert.equal(pillars.ownedMaterials.length, 0);
      tex.dispose();
    });
  });

  it('mantém URL e posição padrão válidas em espaço profundo navegável', () => {
    assert.equal(DEFAULT_PILLARS_TEXTURE_URL, './textures/pillars.png');
    const dist = DEFAULT_PILLARS_POSITION.length();
    assert.ok(dist > 400 && dist < 1200, `distância padrão (${dist.toFixed(0)}) deve ser navegável`);
  });
});
