import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Soundtrack } from '../src/audio/Soundtrack.js';

function mockResponse({ ok = true, contentType = 'audio/mpeg', body = new ArrayBuffer(64) } = {}) {
  return {
    ok,
    headers: {
      get(name) {
        return name.toLowerCase() === 'content-type' ? contentType : null;
      },
    },
    arrayBuffer: async () => body,
  };
}

function createMockEngine() {
  const started = [];

  function createGain() {
    const gain = {
      value: 1,
      setTargetAtTime(value) {
        this.value = value;
      },
      setValueAtTime(value) {
        this.value = value;
      },
      linearRampToValueAtTime(value) {
        this.value = value;
      },
    };
    return {
      gain,
      connect() {},
      disconnect() {},
    };
  }

  const master = createGain();
  const ctx = {
    currentTime: 0,
    sampleRate: 4,
    createGain,
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        disconnect() {},
        start(when, offset) {
          started.push({ when, offset });
        },
        stop() {},
      };
    },
    async decodeAudioData(arrayBuffer) {
      if (!arrayBuffer || arrayBuffer.byteLength < 16) {
        throw new Error('decode-failed');
      }
      const length = 16;
      const data = new Float32Array(length);
      data[4] = 0.4;
      data[5] = 0.3;
      data[10] = 0.2;
      return {
        length,
        sampleRate: 4,
        duration: length / 4,
        getChannelData() {
          return data;
        },
      };
    },
  };

  return { ctx, master, started };
}

describe('Soundtrack loop contínuo', () => {
  it('agenda novas vozes sozinho por pelo menos quatro ciclos depois do primeiro repeat', async () => {
    const engine = createMockEngine();
    const soundtrack = new Soundtrack(engine, {
      url: './audio/ultra-deep-field.mp3',
      fetchFn: async () => mockResponse(),
    });

    try {
      assert.equal(await soundtrack.start(), true);
      assert.equal(engine.started.length, 2);

      for (let cycle = 0; cycle < 4; cycle += 1) {
        assert.ok(soundtrack.following, `ciclo ${cycle}: voz seguinte deveria estar agendada`);
        engine.ctx.currentTime = soundtrack.following.when + 0.001;

        const expectedStarts = 3 + cycle;
        const deadline = Date.now() + 1500;
        while (engine.started.length < expectedStarts && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 25));
        }

        assert.equal(soundtrack.playing, true);
        assert.equal(
          engine.started.length,
          expectedStarts,
          `ciclo ${cycle}: o observador do loop deveria ter agendado a próxima voz`,
        );
        assert.equal(soundtrack.following.offset, soundtrack.loop.loopStart);
        assert.notEqual(soundtrack._loopTimer, null);
      }
    } finally {
      soundtrack._teardownPlayback();
    }
  });
});
