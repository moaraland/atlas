import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SOUNDTRACK,
  chooseMusicBackend,
  findLoopRegion,
  getSoundtrackUrl,
  isLikelyAudioResponse,
  resolvePublicAssetUrl,
} from '../src/audio/soundtrackConfig.js';
import { MusicDirector } from '../src/audio/MusicDirector.js';
import { Soundtrack } from '../src/audio/Soundtrack.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function mockResponse({ ok = true, contentType = 'audio/mpeg', body = new ArrayBuffer(32) } = {}) {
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
  const connections = [];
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
      connect(dest) {
        connections.push(dest);
      },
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

  return {
    ctx,
    master,
    connections,
    started,
  };
}

describe('soundtrackConfig', () => {
  it('resolve a URL relativa respeitando o base do Vite', () => {
    assert.equal(resolvePublicAssetUrl('audio/ultra-deep-field.mp3', './'), './audio/ultra-deep-field.mp3');
    assert.equal(resolvePublicAssetUrl('./audio/ultra-deep-field.mp3', './'), './audio/ultra-deep-field.mp3');
    assert.equal(resolvePublicAssetUrl('/audio/ultra-deep-field.mp3', '/atlas/'), '/atlas/audio/ultra-deep-field.mp3');
    assert.equal(getSoundtrackUrl('./'), './audio/ultra-deep-field.mp3');
    assert.equal(getSoundtrackUrl('/atlas'), '/atlas/audio/ultra-deep-field.mp3');
    assert.equal(SOUNDTRACK.relativePath, 'audio/ultra-deep-field.mp3');
  });

  it('rejeita fallback HTML do Vite e respostas com erro', () => {
    assert.equal(isLikelyAudioResponse(mockResponse()), true);
    assert.equal(isLikelyAudioResponse(mockResponse({ contentType: 'text/html' })), false);
    assert.equal(isLikelyAudioResponse(mockResponse({ ok: false })), false);
    assert.equal(isLikelyAudioResponse(null), false);
  });

  it('escolhe o pad procedural só quando a trilha em arquivo não inicia', () => {
    assert.equal(chooseMusicBackend(true), 'soundtrack');
    assert.equal(chooseMusicBackend(false), 'ambient-pad');
  });

  it('corta o silêncio longo do final sem perder o início da faixa', () => {
    const sampleRate = 10;
    const data = new Float32Array(50);
    data[8] = 0.2;
    data[30] = 0.15;
    const region = findLoopRegion(data, sampleRate, { threshold: 0.05, tailSec: 0.2 });
    assert.equal(region.loopStart, 0);
    assert.ok(region.loopEnd > 3 && region.loopEnd < 3.5);
    assert.equal(region.duration, 5);
  });
});

describe('arquivo da trilha', () => {
  it('inclui o MP3 oficial em public/audio', () => {
    const filePath = join(ROOT, 'public/audio/ultra-deep-field.mp3');
    assert.equal(existsSync(filePath), true);
    const stat = statSync(filePath);
    assert.ok(stat.size > 1_000_000);
    const header = readFileSync(filePath).subarray(0, 3).toString('ascii');
    assert.equal(header, 'ID3');
  });
});

describe('MusicDirector', () => {
  it('usa a trilha em arquivo e não inicia o pad quando o MP3 toca', async () => {
    let padStarts = 0;
    const director = new MusicDirector({
      engine: { ctx: {} },
      pad: {
        start() {
          padStarts += 1;
        },
      },
      soundtrack: {
        async start() {
          return true;
        },
      },
    });

    const backend = await director.start();
    assert.equal(backend, 'soundtrack');
    assert.equal(padStarts, 0);
  });

  it('cai no AmbientPad quando o arquivo falha ou o contexto ainda não existe', async () => {
    let padStarts = 0;
    const pad = {
      start() {
        padStarts += 1;
      },
    };

    const failed = new MusicDirector({
      engine: { ctx: {} },
      pad,
      soundtrack: {
        async start() {
          return false;
        },
      },
    });
    assert.equal(await failed.start(), 'ambient-pad');
    assert.equal(padStarts, 1);

    const noCtx = new MusicDirector({
      engine: { ctx: null },
      pad,
      soundtrack: {
        async start() {
          throw new Error('não deveria tentar o MP3 sem contexto');
        },
      },
    });
    assert.equal(await noCtx.start(), 'ambient-pad');
    assert.equal(padStarts, 2);
  });
});

describe('Soundtrack', () => {
  it('não inicia sem AudioContext', async () => {
    const soundtrack = new Soundtrack({ ctx: null, master: null });
    assert.equal(await soundtrack.start(), false);
    assert.equal(soundtrack.playing, false);
  });

  it('falha em silêncio quando o arquivo não existe ou devolve HTML', async () => {
    const engine = createMockEngine();
    const missing = new Soundtrack(engine, {
      url: './audio/ultra-deep-field.mp3',
      fetchFn: async () => mockResponse({ ok: false }),
    });
    assert.equal(await missing.start(), false);

    const html = new Soundtrack(engine, {
      url: './audio/ultra-deep-field.mp3',
      fetchFn: async () => mockResponse({ contentType: 'text/html; charset=utf-8' }),
    });
    assert.equal(await html.start(), false);
  });

  it('decodifica o MP3, liga no master e agenda o loop', async () => {
    const engine = createMockEngine();
    const soundtrack = new Soundtrack(engine, {
      url: './audio/ultra-deep-field.mp3',
      fetchFn: async () => mockResponse({ body: new ArrayBuffer(64) }),
    });

    try {
      assert.equal(await soundtrack.start(), true);
      assert.equal(soundtrack.playing, true);
      assert.ok(engine.connections.includes(engine.master));
      assert.equal(engine.started.length >= 2, true);
      assert.equal(engine.started[0].offset, 0);
      assert.notEqual(soundtrack._loopTimer, null);
    } finally {
      soundtrack._teardownPlayback();
    }
    assert.equal(soundtrack.playing, false);
  });

  it('mantém o loop por vários ciclos depois do primeiro repeat', async () => {
    const engine = createMockEngine();
    const soundtrack = new Soundtrack(engine, {
      url: './audio/ultra-deep-field.mp3',
      fetchFn: async () => mockResponse({ body: new ArrayBuffer(64) }),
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
        assert.equal(engine.started.length, expectedStarts);
        assert.equal(soundtrack.following.offset, soundtrack.loop.loopStart);
        assert.notEqual(soundtrack._loopTimer, null);
      }
    } finally {
      soundtrack._teardownPlayback();
    }
  });
});
