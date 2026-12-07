import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { GameState } from '../src/core/GameState.js';

describe('GameState', () => {
  it('inicializa com estado zerado, véu 1 e estágio de luz 0', () => {
    const state = new GameState(new EventBus());

    assert.equal(state.light, 0);
    assert.equal(state.lightStage, 0);
    assert.equal(state.veil, 1);
    assert.equal(state.driftDistance, 0);
    assert.deepEqual(state.counts, { comum: 0, raro: 0, epica: 0 });
    assert.deepEqual(state.collectedLog, []);
  });

  it('acumula drift monotonicamente e emite veil-changed nos limiares progressivos do M1', () => {
    const bus = new EventBus();
    const state = new GameState(bus);
    const veils = [];
    bus.on('veil-changed', (v) => veils.push(v));

    state.addDrift(-500); // negativo não regride
    state.addDrift(NaN);
    assert.equal(state.driftDistance, 0);
    assert.equal(state.veil, 1);

    state.addDrift(2199);
    assert.equal(state.driftDistance, 2199);
    assert.equal(state.veil, 1);
    assert.deepEqual(veils, []);

    state.addDrift(1); // 2200 -> Véu II
    assert.equal(state.veil, 2);
    assert.deepEqual(veils, [2]);

    state.addDrift(2599); // 4799 -> ainda Véu II
    assert.equal(state.veil, 2);
    assert.deepEqual(veils, [2]);

    state.addDrift(1); // 4800 -> Véu III
    assert.equal(state.veil, 3);
    assert.deepEqual(veils, [2, 3]);

    state.addDrift(3000); // 7800 -> Véu IV
    assert.equal(state.veil, 4);
    state.addDrift(3400); // 11200 -> Véu V
    assert.equal(state.veil, 5);
    assert.deepEqual(veils, [2, 3, 4, 5]);
  });

  it('registra coleta de relíquia, soma luz e emite relic-collected e light-stage-changed', () => {
    const bus = new EventBus();
    const state = new GameState(bus);
    const emittedRelics = [];
    const stageEvents = [];
    bus.on('relic-collected', (r) => emittedRelics.push(r));
    bus.on('light-stage-changed', (ev) => stageEvents.push(ev));

    const relic1 = { name: 'eco pálido', rarity: 'comum', lightValue: 8 };
    const relic2 = { name: 'fragmento raro', rarity: 'raro', lightValue: 22 };
    const relic3 = { name: 'coração astral', rarity: 'epica', lightValue: 60 };

    state.collectRelic(relic1); // 8 -> estágio 0
    state.collectRelic(relic2); // 30 -> estágio 0
    assert.equal(state.lightStage, 0);
    assert.deepEqual(stageEvents, []);

    state.collectRelic(relic3); // 90 -> estágio 1 (>= 60)
    assert.equal(state.light, 90);
    assert.equal(state.lightStage, 1);
    assert.deepEqual(state.counts, { comum: 1, raro: 1, epica: 1 });
    assert.deepEqual(state.collectedLog, [
      { name: 'eco pálido', rarity: 'comum' },
      { name: 'fragmento raro', rarity: 'raro' },
      { name: 'coração astral', rarity: 'epica' },
    ]);
    assert.deepEqual(emittedRelics, [relic1, relic2, relic3]);
    assert.deepEqual(stageEvents, [{ stage: 1, prevStage: 0, light: 90 }]);

    // Cruza até estágio 4 e não emite além do teto
    state.collectRelic({ name: 'salto', rarity: 'epica', lightValue: 500 });
    assert.equal(state.lightStage, 4);
    assert.equal(stageEvents.length, 2);
    assert.equal(stageEvents[1].stage, 4);

    state.collectRelic({ name: 'extra', rarity: 'epica', lightValue: 200 });
    assert.equal(state.lightStage, 4);
    assert.equal(stageEvents.length, 2);
  });

  it('limita collectedLog a no máximo 500 entradas mantendo as mais recentes', () => {
    const state = new GameState(new EventBus());

    for (let i = 0; i < 505; i += 1) {
      state.collectRelic({ name: `reliquia-${i}`, rarity: 'comum', lightValue: 1 });
    }

    assert.equal(state.counts.comum, 505);
    assert.equal(state.light, 505);
    assert.equal(state.collectedLog.length, 500);
    assert.equal(state.collectedLog[0].name, 'reliquia-5');
    assert.equal(state.collectedLog[499].name, 'reliquia-504');
  });
});
