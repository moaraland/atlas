import * as THREE from 'three';

const cache = new Map();

function hash2(x, y, seed = 17) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTileable(u, v, baseFreq = 4, octaves = 5, seed = 17) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(u * freq, v * freq, freq, seed + i * 13);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// Textura radial branca -> transparente reutilizável para estrelas, partículas e halos.
export function createRadialGlowTexture(exponent = 2, size = 128) {
  const key = `glow-${exponent}-${size}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const imageData = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const alpha = Math.pow(Math.max(0, 1 - d), exponent);
      const idx = (y * size + x) * 4;
      imageData.data[idx] = 255;
      imageData.data[idx + 1] = 255;
      imageData.data[idx + 2] = 255;
      imageData.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

// Cruz de difração em 4 pontas — silhueta de relíquia, distinta de estrela e de anel.
export function createDiffractionTexture(size = 128) {
  const key = `diffraction-${size}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const imageData = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      const radial = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const spikeX = Math.pow(Math.max(0, 1 - ay * 7.5), 1.8) * Math.pow(Math.max(0, 1 - ax), 0.55);
      const spikeY = Math.pow(Math.max(0, 1 - ax * 7.5), 1.8) * Math.pow(Math.max(0, 1 - ay), 0.55);
      const core = Math.pow(Math.max(0, 1 - radial), 2.4);
      const alpha = Math.min(1, spikeX * 0.95 + spikeY * 0.95 + core * 0.7);
      const idx = (y * size + x) * 4;
      imageData.data[idx] = 255;
      imageData.data[idx + 1] = 255;
      imageData.data[idx + 2] = 255;
      imageData.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

// Anel suave com queda radial gaussiana — pulsos de magnetar/pulsar sem borda dura.
export function createSoftRingTexture(size = 128) {
  const key = `soft-ring-${size}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const imageData = ctx.createImageData(size, size);
  const ringCenter = 0.62;
  const ringWidth = 0.16;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.exp(-((r - ringCenter) * (r - ringCenter)) / (2 * ringWidth * ringWidth));
      const outer = Math.pow(Math.max(0, 1 - r), 0.55);
      const inner = Math.min(1, r / 0.18);
      const alpha = Math.min(1, ring * outer * (0.35 + 0.65 * inner));
      const idx = (y * size + x) * 4;
      imageData.data[idx] = 255;
      imageData.data[idx + 1] = 255;
      imageData.data[idx + 2] = 255;
      imageData.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

// Textura FBM tileável (seamless) usada como fallback procedural para shaders
// volumétricos quando public/textures/fx/noise-fbm.png não está presente.
export function createFbmNoiseTexture(size = 256) {
  const key = `fbm-${size}`;
  if (cache.has(key)) return cache.get(key);

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n1 = fbmTileable(u, v, 4, 5, 11);
      const n2 = fbmTileable(u + 0.37, v + 0.61, 6, 4, 47);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(n1 * 255);
      data[idx + 1] = Math.round(n2 * 255);
      data[idx + 2] = Math.round((0.5 * n1 + 0.5 * n2) * 255);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

// Textura orgânica de nebulosa com FBM multi-oitava + domain warping suave
// (substitui o gradiente circular com ruído branco pixelado).
export function createNebulaTexture(size = 256, variant = 0) {
  const key = `nebula-${size}-${variant}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(size, size);
  const seed = 31 + variant * 53;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const dx = (u - 0.5) * 2;
      const dy = (v - 0.5) * 2;
      const r = Math.sqrt(dx * dx + dy * dy);

      const warpX = (fbmTileable(u, v, 3, 4, seed) - 0.5) * 0.28;
      const warpY = (fbmTileable(u + 0.4, v + 0.2, 3, 4, seed + 7) - 0.5) * 0.28;
      const cloud = fbmTileable(u + warpX, v + warpY, 4, 5, seed + 19);
      const wisps = fbmTileable(u * 1.5 - warpY, v * 1.5 + warpX, 6, 4, seed + 37);

      const radialFalloff = Math.pow(Math.max(0, 1 - r), 2.35);
      const density = Math.max(0, (cloud * 0.72 + wisps * 0.48 - 0.24)) * radialFalloff;
      const alpha = Math.min(1, density * 1.65);

      const lum = Math.min(255, Math.round((0.72 + wisps * 0.38) * 255));
      const idx = (y * size + x) * 4;
      imageData.data[idx] = lum;
      imageData.data[idx + 1] = lum;
      imageData.data[idx + 2] = 255;
      imageData.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}
