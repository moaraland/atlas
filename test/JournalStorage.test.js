import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JournalStorage } from '../src/core/JournalStorage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    _map: map,
  };
}

describe('JournalStorage', () => {
  it('inicia vazio com storage limpo e persiste coleção, descobertas e véu mais distante', () => {
    const storage = createMemoryStorage();
    const journal = new JournalStorage({ storage });

    assert.equal(journal.isPersistent(), true);
    assert.equal(journal.furthestVeil, 1);
    assert.deepEqual(journal.counts, { comum: 0, raro: 0, epica: 0 });
    assert.equal(journal.hasClearableMemory(1), false);

    journal.recordRelic({ name: 'Eco do Vazio', rarity: 'comum' });
    journal.recordRelic({ name: 'Prisma Estelar', rarity: 'raro' });
    journal.recordVeil(3);

    assert.equal(journal.furthestVeil, 3);
    assert.deepEqual(journal.counts, { comum: 1, raro: 1, epica: 0 });
    assert.equal(journal.hasClearableMemory(1), true);

    // Simula recarregamento da aba (nova instância lendo do mesmo storage)
    const reloaded = new JournalStorage({ storage });
    assert.equal(reloaded.isPersistent(), true);
    const snap = reloaded.getSnapshot();
    assert.equal(snap.furthestVeil, 3);
    assert.deepEqual(snap.counts, { comum: 1, raro: 1, epica: 0 });
    assert.equal(snap.sessionDiscoveries.length, 0);
    assert.deepEqual(snap.priorDiscoveries, [
      { name: 'Eco do Vazio', rarity: 'comum' },
      { name: 'Prisma Estelar', rarity: 'raro' },
    ]);

    // Nova coleta nesta segunda visita separa desta deriva vs guardado antes
    reloaded.recordRelic({ name: 'Aurora Antiga', rarity: 'epica' });
    const snap2 = reloaded.getSnapshot();
    assert.deepEqual(snap2.counts, { comum: 1, raro: 1, epica: 1 });
    assert.deepEqual(snap2.sessionDiscoveries, [{ name: 'Aurora Antiga', rarity: 'epica' }]);
    assert.equal(snap2.priorDiscoveries.length, 2);
  });

  it('clear zera o diário e storage sem quebrar, retornando furthestVeil ao véu da sessão atual', () => {
    const storage = createMemoryStorage();
    const journal = new JournalStorage({ storage });

    journal.recordRelic({ name: 'Vestígio Lunar', rarity: 'comum' });
    journal.recordVeil(4);
    assert.equal(journal.hasClearableMemory(2), true);

    journal.clear(2);
    const snap = journal.getSnapshot();
    assert.equal(snap.furthestVeil, 2);
    assert.deepEqual(snap.counts, { comum: 0, raro: 0, epica: 0 });
    assert.deepEqual(snap.sessionDiscoveries, []);
    assert.deepEqual(snap.priorDiscoveries, []);
    assert.equal(journal.hasClearableMemory(2), false);
    assert.equal(storage._map.size, 0);
  });

  it('degrada silenciosamente para memória quando localStorage está indisponível ou lança erro', () => {
    const noStorage = new JournalStorage({ storage: null });
    assert.equal(noStorage.isPersistent(), false);
    noStorage.recordRelic({ name: 'Sussurro Errante', rarity: 'comum' });
    noStorage.recordVeil(2);
    assert.equal(noStorage.getTotalCount(), 1);
    assert.equal(noStorage.furthestVeil, 2);
    noStorage.clear(1);
    assert.equal(noStorage.getTotalCount(), 0);

    const blockedStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };
    const blocked = new JournalStorage({ storage: blockedStorage });
    assert.equal(blocked.isPersistent(), false);
    assert.doesNotThrow(() => {
      blocked.recordRelic({ name: 'Brilho Distante', rarity: 'raro' });
      blocked.recordVeil(3);
      blocked.clear(1);
    });
  });

  it('trata JSON corrompido ou schema inválido limpando a entrada e recuperando persistência quando gravável', () => {
    const storage = createMemoryStorage();
    storage.setItem('atlas-drift:journal:v1', '{json quebrado');

    const j1 = new JournalStorage({ storage });
    assert.equal(j1.isPersistent(), true);
    assert.equal(storage.getItem('atlas-drift:journal:v1'), null);
    assert.equal(j1.furthestVeil, 1);
    assert.equal(j1.getTotalCount(), 0);

    // Novas gravações após recuperação voltam a persistir normalmente
    j1.recordRelic({ name: 'Lampejo Estelar', rarity: 'comum' });
    j1.recordVeil(2);
    const reloaded = new JournalStorage({ storage });
    assert.equal(reloaded.isPersistent(), true);
    assert.equal(reloaded.furthestVeil, 2);
    assert.equal(reloaded.getTotalCount(), 1);

    // Schema inválido (raridade desconhecida / contador negativo)
    storage.setItem(
      'atlas-drift:journal:v1',
      JSON.stringify({
        version: 1,
        furthestVeil: 2,
        counts: { comum: -1, raro: 0, epica: 0 },
        discoveries: [],
      }),
    );
    const j2 = new JournalStorage({ storage });
    assert.equal(j2.isPersistent(), true);
    assert.equal(storage.getItem('atlas-drift:journal:v1'), null);

    // Se o storage estiver corrompido E somente-leitura, cai para memória
    const readOnlyCorrupt = {
      getItem() {
        return '{corrompido';
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
      removeItem() {},
    };
    const j3 = new JournalStorage({ storage: readOnlyCorrupt });
    assert.equal(j3.isPersistent(), false);
  });

  it('cai para fallback em memória se setItem falhar por quota durante escrita', () => {
    const quotaStorage = {
      data: new Map(),
      failWrites: false,
      getItem(k) {
        return this.data.has(k) ? this.data.get(k) : null;
      },
      setItem(k, v) {
        if (this.failWrites) throw new Error('QuotaExceededError');
        this.data.set(k, v);
      },
      removeItem(k) {
        this.data.delete(k);
      },
    };

    const journal = new JournalStorage({ storage: quotaStorage });
    assert.equal(journal.isPersistent(), true);

    quotaStorage.failWrites = true;
    assert.doesNotThrow(() => {
      journal.recordRelic({ name: 'Centelha do Éter', rarity: 'epica' });
    });
    assert.equal(journal.isPersistent(), false);
    assert.equal(journal.getTotalCount(), 1);
  });
});
