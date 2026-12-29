import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA, LANDMARK, PLAYER } from '../src/constants.js';
import {
  canPlaceLandmark,
  collectDeepSkyLandmarks,
  distance3,
  isFarEnoughFromSameType,
  landmarkFadeOpacity,
  planOpeningBlackHole,
  shouldPersistLandmark,
  simulateBlackHoleSighting,
  suppressDeepSkyCopy,
} from '../src/world/landmarkPlacement.js';

const DIRECTIONS = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
  { x: 0.7, y: 0.2, z: -0.7 },
  { x: -0.4, y: 0.5, z: 0.75 },
];

const SPEEDS = [0.04, 2.5, PLAYER.maxSpeed, PLAYER.maxSpeedSurge];

describe('espaçamento de marcos grandes', () => {
  it('expõe a regra de distância mínima por tipo, inclusive planetas', () => {
    assert.equal(LANDMARK.minDistance.blackHole, 1080);
    assert.equal(LANDMARK.minDistance.magnetar, 760);
    assert.ok(LANDMARK.minDistance.planet > 0);
    assert.equal(
      canPlaceLandmark({
        type: 'planet',
        position: { x: 0, y: 0, z: 0 },
        occupied: [{ type: 'planet', position: { x: 100, y: 0, z: 0 } }],
      }),
      false,
    );
  });

  it('impede cópias do mesmo tipo perto, inclusive céu profundo e bordas de chunk', () => {
    const sky = collectDeepSkyLandmarks({ x: 0, y: 1.15, z: 8.2 });
    const skyBH = sky.find((item) => item.type === 'blackHole');
    const neighborCenter = { x: 300, y: 300, z: -300 };
    assert.ok(distance3(skyBH.position, neighborCenter) < LANDMARK.minDistance.blackHole);
    assert.equal(
      canPlaceLandmark({ type: 'blackHole', position: neighborCenter, occupied: sky }),
      false,
    );

    const occupied = [
      { type: 'magnetar', position: { x: 590, y: 40, z: 10 } },
      { type: 'blackHole', position: { x: 0, y: 0, z: 0 } },
    ];
    assert.equal(
      isFarEnoughFromSameType({ x: 610, y: 50, z: 20 }, occupied, 'magnetar'),
      false,
    );
    assert.equal(
      canPlaceLandmark({
        type: 'blackHole',
        position: { x: 1400, y: 0, z: 0 },
        occupied,
      }),
      true,
    );
  });

  it('não mistura tipos diferentes na mesma regra de proximidade', () => {
    assert.equal(
      canPlaceLandmark({
        type: 'magnetar',
        position: { x: 40, y: 0, z: 0 },
        occupied: [{ type: 'blackHole', position: { x: 0, y: 0, z: 0 } }],
      }),
      true,
    );
  });
});

describe('ciclo de vida e fade dos marcos', () => {
  it('mantém opacidade cheia perto, some só depois do fade e persiste além do loadRadius', () => {
    assert.equal(landmarkFadeOpacity(200), 1);
    assert.ok(landmarkFadeOpacity(LANDMARK.fadeStart + 80) < 1);
    assert.equal(landmarkFadeOpacity(LANDMARK.fadeEnd), 0);
    assert.equal(shouldPersistLandmark(996), true);
    assert.equal(shouldPersistLandmark(LANDMARK.persistDistance + 10), false);
    assert.ok(LANDMARK.fadeStart > 996);
    assert.ok(LANDMARK.persistDistance > CAMERA.far * 0.85);
  });

  it('esconde a cópia do céu profundo quando um marco de mundo já está em vista', () => {
    const camera = { x: 0, y: 0, z: 0 };
    const opening = planOpeningBlackHole({
      origin: camera,
      forward: { x: 0, y: 0, z: -1 },
      occupied: collectDeepSkyLandmarks(camera),
    });
    assert.equal(
      suppressDeepSkyCopy({
        type: 'blackHole',
        cameraPosition: camera,
        worldLandmarks: [opening],
      }),
      true,
    );
  });
});

describe('avistamento do primeiro buraco negro', () => {
  it('coloca o marco de abertura fora do puxão e reconhecível à frente', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const opening = planOpeningBlackHole({
      origin,
      forward: { x: 0, y: 0, z: -1 },
      occupied: collectDeepSkyLandmarks({ x: 0, y: 1.15, z: 8.2 }),
    });
    const dist = distance3(origin, opening.position);
    assert.ok(dist >= LANDMARK.opening.pullSafeDistance);
    assert.ok(dist < 700);
  });

  it('mostra um buraco negro em até 120 s em várias direções e velocidades, inclusive quase parado', () => {
    const origin = { x: 12, y: -4, z: 30 };
    for (const direction of DIRECTIONS) {
      const occupied = collectDeepSkyLandmarks(origin);
      const opening = planOpeningBlackHole({ origin, forward: direction, occupied });
      const landmarks = [opening];
      for (const speed of SPEEDS) {
        const result = simulateBlackHoleSighting({
          direction,
          speed,
          duration: 120,
          origin,
          landmarks,
        });
        assert.equal(
          result.seen,
          true,
          `sem avistamento dir=${JSON.stringify(direction)} speed=${speed}`,
        );
        assert.ok(result.time <= 120);
      }
    }
  });
});
