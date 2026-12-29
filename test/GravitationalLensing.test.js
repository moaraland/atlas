import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  apparentAngularRadius,
  einsteinRadiusUv,
  influenceRadiusUv,
  influenceFalloff,
  thinLensSourceRadius,
  softLensSourceRadius,
  lensDeflection,
  viewSpaceFade,
  screenInfluenceOverlap,
  depthLensMask,
  horizonRadiusUv,
} from '../src/fx/gravitationalLensing.js';
import { LENSING } from '../src/constants.js';

describe('GravitationalLensing', () => {
  it('o raio angular aparente cresce quando o buraco se aproxima', () => {
    const near = apparentAngularRadius(6, 40);
    const far = apparentAngularRadius(6, 400);
    assert.ok(near > far);
    assert.ok(far > 0);
  });

  it('o raio de Einstein em UV cresce com o raio da lente e cai com a distância', () => {
    const close = einsteinRadiusUv(LENSING.chunkLensRadius, 36);
    const distant = einsteinRadiusUv(LENSING.chunkLensRadius, 360);
    const bigger = einsteinRadiusUv(LENSING.deepSkyLensRadius, 360);
    assert.ok(close > distant);
    assert.ok(bigger > distant);
    assert.ok(close <= LENSING.maxEinsteinUv);
    assert.ok(distant >= LENSING.minEinsteinUv * 0.99);
    assert.ok(einsteinRadiusUv(LENSING.deepSkyLensRadius, 589) >= LENSING.minEinsteinUv);
    assert.ok(einsteinRadiusUv(LENSING.deepSkyLensRadius, 589) > 0.03);
  });

  it('a deflexão some na borda da influência e é mais forte perto do horizonte', () => {
    const einstein = 0.04;
    const horizon = 0.014;
    const influence = influenceRadiusUv(einstein);
    assert.equal(influenceFalloff(influence, influence), 0);
    assert.equal(lensDeflection(influence, einstein, horizon, influence), 0);
    const near = lensDeflection(einstein, einstein, horizon, influence);
    const far = lensDeflection(einstein * 3.2, einstein, horizon, influence);
    assert.ok(near > far);
    assert.ok(far > 0);
  });

  it('a equação de lente fina mapeia o raio de Einstein para perto do centro', () => {
    const einstein = 0.05;
    const source = thinLensSourceRadius(einstein, einstein, 0.01);
    assert.ok(Math.abs(source) < 0.02);
    const outer = thinLensSourceRadius(0.2, einstein, 0.01);
    assert.ok(outer < 0.2);
    assert.ok(outer > 0.15);
  });

  it('a lente suave puxa o céu sem inverter o lado nem cruzar o horizonte', () => {
    const einstein = 0.05;
    const horizon = 0.012;
    const atRing = softLensSourceRadius(einstein, einstein, horizon);
    const outer = softLensSourceRadius(0.2, einstein, horizon);
    const inside = softLensSourceRadius(horizon * 0.4, einstein, horizon);
    assert.ok(atRing >= 0);
    assert.ok(atRing < einstein);
    assert.ok(outer < 0.2);
    assert.ok(outer > 0.12);
    assert.ok(inside >= 0);
    assert.ok(inside >= horizon * 0.4 * 0.55 - 1e-6);
  });

  it('buraco atrás da câmera não contribui; à frente, contribui', () => {
    assert.equal(viewSpaceFade(4), 0);
    assert.equal(viewSpaceFade(-0.05), 0);
    assert.ok(viewSpaceFade(-12) > 0.9);
  });

  it('buraco parcialmente fora da tela ainda influencia pixels visíveis', () => {
    assert.equal(screenInfluenceOverlap(-0.04, 0.5, 0.12, 1.6), true);
    assert.equal(screenInfluenceOverlap(-0.4, 0.5, 0.12, 1.6), false);
    assert.equal(screenInfluenceOverlap(0.5, 1.05, 0.1, 1), true);
  });

  it('objetos à frente do buraco ficam fora da máscara de profundidade', () => {
    const lensDistance = 80;
    const horizon = 6;
    assert.equal(depthLensMask(12, lensDistance, horizon), 0);
    assert.ok(depthLensMask(200, lensDistance, horizon) > 0.99);
    const mid = depthLensMask(lensDistance, lensDistance, horizon);
    assert.ok(mid > 0.4 && mid < 0.95);
  });

  it('o horizonte em UV acompanha o tamanho aparente', () => {
    const close = horizonRadiusUv(6, 30);
    const far = horizonRadiusUv(6, 300);
    assert.ok(close > far);
  });

  it('o anel de Einstein fica fora do disco visível, sem cobrir a tela inteira', () => {
    const disk = horizonRadiusUv(LENSING.chunkDiskRadius, 80);
    const einstein = einsteinRadiusUv(LENSING.chunkLensRadius, 80);
    const deepDisk = horizonRadiusUv(LENSING.deepSkyDiskRadius, 589);
    const deepEinstein = einsteinRadiusUv(LENSING.deepSkyLensRadius, 589);
    assert.ok(einstein > disk);
    assert.ok(deepEinstein > deepDisk);
    assert.ok(einstein <= LENSING.maxEinsteinUv);
    assert.ok(deepEinstein < 0.16);
    const closeDisk = horizonRadiusUv(LENSING.chunkDiskRadius, 32);
    const closeEinstein = einsteinRadiusUv(LENSING.chunkLensRadius, 32);
    assert.ok(closeEinstein > closeDisk);
  });

  it('aplica a máscara de profundidade também no borramento de arco da lente', async () => {
    const { GravitationalLensingShader } = await import('../src/fx/gravitationalLensing.js');
    assert.match(
      GravitationalLensingShader.fragmentShader,
      /float localArc = ring \* falloff \* depthMask \* uLensFade\[i\]/,
    );
  });
});
