import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hashString, chunkSeed } from '../src/core/Rng.js';

describe('Rng', () => {
  it('mulberry32 gera sequência determinística no intervalo [0, 1)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const c = mulberry32(54321);

    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    const seqC = Array.from({ length: 20 }, () => c());

    assert.deepEqual(seqA, seqB);
    assert.notDeepEqual(seqA, seqC);
    for (const v of seqA) {
      assert.ok(v >= 0 && v < 1, `valor fora de [0, 1): ${v}`);
    }
  });

  it('hashString é determinístico e retorna inteiro uint32', () => {
    const h1 = hashString('atlas-drift');
    const h2 = hashString('atlas-drift');
    const h3 = hashString('atlas-drift-2');

    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.equal(Number.isInteger(h1), true);
    assert.ok(h1 >= 0 && h1 <= 0xffffffff);
  });

  it('chunkSeed é determinístico e diferencia ordem, sinais e fronteiras de dígitos', () => {
    assert.equal(chunkSeed(1, -2, 3), chunkSeed(1, -2, 3));
    assert.notEqual(chunkSeed(1, 2, 3), chunkSeed(3, 2, 1));
    assert.notEqual(chunkSeed(1, 0, 0), chunkSeed(-1, 0, 0));
    assert.notEqual(chunkSeed(12, 3, 4), chunkSeed(1, 23, 4));
  });
});
