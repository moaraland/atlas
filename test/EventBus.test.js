import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';

describe('EventBus', () => {
  it('notifica ouvintes registrados no evento correto com o payload', () => {
    const bus = new EventBus();
    const received = [];
    let otherCalled = false;

    bus.on('ping', (payload) => received.push(payload));
    bus.on('pong', () => {
      otherCalled = true;
    });

    bus.emit('ping', { value: 42 });

    assert.deepEqual(received, [{ value: 42 }]);
    assert.equal(otherCalled, false);
  });

  it('remove ouvintes via off e via função de retorno de on', () => {
    const bus = new EventBus();
    let countA = 0;
    let countB = 0;

    const listenerA = () => {
      countA += 1;
    };
    const unsubscribeB = bus.on('tick', () => {
      countB += 1;
    });
    bus.on('tick', listenerA);

    bus.emit('tick');
    bus.off('tick', listenerA);
    unsubscribeB();
    bus.emit('tick');

    assert.equal(countA, 1);
    assert.equal(countB, 1);
  });

  it('não duplica o mesmo ouvinte e ignora emit/off em eventos sem ouvintes', () => {
    const bus = new EventBus();
    let calls = 0;
    const fn = () => {
      calls += 1;
    };

    bus.on('dup', fn);
    bus.on('dup', fn);
    bus.emit('dup');

    assert.equal(calls, 1);
    assert.doesNotThrow(() => {
      bus.off('inexistente', fn);
      bus.emit('inexistente', 'dados');
    });
  });

  it('isola exceções de um ouvinte sem impedir os demais', () => {
    const bus = new EventBus();
    const originalError = console.error;
    const logged = [];
    console.error = (...args) => logged.push(args);

    let secondCalled = false;
    try {
      bus.on('boom', () => {
        throw new Error('falha controlada');
      });
      bus.on('boom', () => {
        secondCalled = true;
      });

      bus.emit('boom');
    } finally {
      console.error = originalError;
    }

    assert.equal(secondCalled, true);
    assert.equal(logged.length, 1);
    assert.equal(logged[0][0], 'EventBus[boom]');
  });
});
