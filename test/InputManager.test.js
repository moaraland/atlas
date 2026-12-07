import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { InputManager } from '../src/core/InputManager.js';

function createEventTargetMock() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners.get(type) || []) {
        fn(event);
      }
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

function withDomMocks(fn) {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  const docMock = {
    ...createEventTargetMock(),
    pointerLockElement: null,
  };
  const winMock = createEventTargetMock();
  const canvasMock = {
    ...createEventTargetMock(),
    requestPointerLock() {},
  };

  globalThis.document = docMock;
  globalThis.window = winMock;

  try {
    fn({ doc: docMock, win: winMock, canvas: canvasMock });
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
}

describe('InputManager', () => {
  it('mapeia movimento, impulso e ações via e.code', () => {
    withDomMocks(({ doc, canvas }) => {
      const bus = new EventBus();
      const input = new InputManager(canvas, bus);
      input.setEnabled(true);

      const actions = [];
      for (const name of ['commune', 'hush', 'collection', 'sound', 'map', 'escape']) {
        bus.on(`action-${name}`, () => actions.push(name));
      }

      doc.dispatch('keydown', { code: 'KeyW', key: 'w' });
      doc.dispatch('keydown', { code: 'KeyD', key: 'd' });
      doc.dispatch('keydown', { code: 'ShiftRight', key: 'Shift' });
      assert.deepEqual(input.getMoveInput(), { x: 1, z: 1 });
      assert.equal(input.isSurging(), true);

      doc.dispatch('keyup', { code: 'KeyW', key: 'w' });
      doc.dispatch('keyup', { code: 'KeyD', key: 'd' });
      doc.dispatch('keyup', { code: 'ShiftRight', key: 'Shift' });
      assert.deepEqual(input.getMoveInput(), { x: 0, z: 0 });
      assert.equal(input.isSurging(), false);

      let tabPrevented = false;
      doc.dispatch('keydown', { code: 'KeyE', key: 'e' });
      doc.dispatch('keydown', { code: 'KeyQ', key: 'q' });
      doc.dispatch('keydown', { code: 'KeyC', key: 'c' });
      doc.dispatch('keydown', { code: 'KeyM', key: 'm' });
      doc.dispatch('keydown', {
        code: 'Tab',
        key: 'Tab',
        preventDefault() {
          tabPrevented = true;
        },
      });
      doc.dispatch('keydown', { code: 'Escape', key: 'Escape' });

      assert.equal(tabPrevented, true);
      assert.deepEqual(actions, ['commune', 'hush', 'collection', 'sound', 'map', 'escape']);

      input.dispose();
    });
  });

  it('usa fallback para e.key.toLowerCase() quando e.code está ausente ou não mapeado', () => {
    withDomMocks(({ doc, canvas }) => {
      const bus = new EventBus();
      const input = new InputManager(canvas, bus);
      input.setEnabled(true);

      const actions = [];
      for (const name of ['commune', 'hush', 'collection', 'sound', 'map', 'escape']) {
        bus.on(`action-${name}`, () => actions.push(name));
      }

      doc.dispatch('keydown', { code: '', key: 'W' });
      doc.dispatch('keydown', { code: '', key: 'a' });
      doc.dispatch('keydown', { code: '', key: 'Shift' });
      assert.deepEqual(input.getMoveInput(), { x: -1, z: 1 });
      assert.equal(input.isSurging(), true);

      doc.dispatch('keyup', { code: '', key: 'w' });
      doc.dispatch('keyup', { code: '', key: 'A' });
      doc.dispatch('keyup', { code: '', key: 'Shift' });
      assert.deepEqual(input.getMoveInput(), { x: 0, z: 0 });
      assert.equal(input.isSurging(), false);

      let tabPrevented = false;
      doc.dispatch('keydown', { code: '', key: 'e' });
      doc.dispatch('keydown', { code: 'Unidentified', key: 'Q' });
      doc.dispatch('keydown', { code: '', key: 'C' });
      doc.dispatch('keydown', { code: '', key: 'm' });
      doc.dispatch('keydown', {
        code: '',
        key: 'Tab',
        preventDefault() {
          tabPrevented = true;
        },
      });
      doc.dispatch('keydown', { code: '', key: 'Escape' });

      assert.equal(tabPrevented, true);
      assert.deepEqual(actions, ['commune', 'hush', 'collection', 'sound', 'map', 'escape']);

      input.dispose();
    });
  });

  it('ignora eventos sem code/key válidos e nunca adiciona string vazia em pressed', () => {
    withDomMocks(({ doc, canvas }) => {
      const bus = new EventBus();
      const input = new InputManager(canvas, bus);
      input.setEnabled(true);

      doc.dispatch('keydown', { code: '', key: '' });
      doc.dispatch('keydown', { code: undefined, key: undefined });
      doc.dispatch('keydown', { code: '', key: 'Unidentified' });

      assert.equal(input.pressed.size, 0);
      assert.equal(input.pressed.has(''), false);

      input.dispose();
    });
  });

  it('limpa teclas pressionadas em window blur e document visibilitychange e remove listeners em dispose', () => {
    withDomMocks(({ doc, win, canvas }) => {
      const bus = new EventBus();
      const input = new InputManager(canvas, bus);
      input.setEnabled(true);

      doc.dispatch('keydown', { code: 'KeyW', key: 'w' });
      doc.dispatch('keydown', { code: 'ShiftLeft', key: 'Shift' });
      assert.equal(input.pressed.size, 2);

      win.dispatch('blur');
      assert.equal(input.pressed.size, 0);
      assert.deepEqual(input.getMoveInput(), { x: 0, z: 0 });
      assert.equal(input.isSurging(), false);

      doc.dispatch('keydown', { code: 'KeyS', key: 's' });
      assert.equal(input.pressed.size, 1);

      doc.dispatch('visibilitychange');
      assert.equal(input.pressed.size, 0);
      assert.deepEqual(input.getMoveInput(), { x: 0, z: 0 });

      input.dispose();
      assert.equal(win.listenerCount('blur'), 0);
      assert.equal(doc.listenerCount('visibilitychange'), 0);
      assert.equal(doc.listenerCount('keydown'), 0);
      assert.equal(doc.listenerCount('keyup'), 0);
      assert.equal(canvas.listenerCount('click'), 0);
    });
  });
});
