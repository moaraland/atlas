import * as THREE from 'three';
import { createNebulaTexture } from '../utils/ProceduralTextures.js';
import { PALETTE } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';

const maskedMaps = new Map();

function maskNebulaEdges(map) {
  if (!map?.image) return map;
  const key = map.uuid;
  if (maskedMaps.has(key)) return maskedMaps.get(key);

  const image = map.image;
  const size = image.width || 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - half) / half;
      const dy = (y + 0.5 - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const t = Math.max(0, Math.min(1, (1 - r) / 0.58));
      const fade = t * t * (3 - 2 * t);
      const idx = (y * size + x) * 4 + 3;
      pixels.data[idx] = Math.round(pixels.data[idx] * fade);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  maskedMaps.set(key, texture);
  return texture;
}

// Nuvem de nebulosa em múltiplas camadas orgânicas FBM.
// kind: emission | reflection | dark
export function createNebulaCloud(rng, palette = PALETTE.nebula, options = {}) {
  const group = new THREE.Group();
  const colors = Array.isArray(palette) && palette.length > 0 ? palette : PALETTE.nebula;
  const kind = options.kind || 'emission';
  const opacityBoost = options.opacity ?? 0.18;
  const baseIdx = Math.floor(rng() * colors.length);
  const secondaryIdx = (baseIdx + 1 + Math.floor(rng() * 2)) % colors.length;

  const layers = 2 + Math.floor(rng() * 2);
  const externalNebulas = assetLoader.getNebulaTextures();

  for (let i = 0; i < layers; i++) {
    const variant = Math.floor(rng() * 4);
    const map = maskNebulaEdges(
      externalNebulas.length > 0
        ? externalNebulas[variant % externalNebulas.length]
        : createNebulaTexture(256, variant),
    );

    const colorHex = i === 0 ? colors[baseIdx] : colors[secondaryIdx];
    const color = new THREE.Color(colorHex);
    if (kind === 'dark') color.multiplyScalar(0.18);
    if (kind === 'reflection') color.lerp(new THREE.Color('#d7e6ff'), 0.28);

    const material = new THREE.SpriteMaterial({
      map,
      color: color.multiplyScalar(kind === 'dark' ? 0.55 : 0.95),
      transparent: true,
      opacity: (opacityBoost + rng() * 0.08) * (i === 0 ? 1.0 : 0.78) * (kind === 'dark' ? 0.82 : 1),
      depthWrite: false,
      blending: kind === 'dark' ? THREE.NormalBlending : THREE.AdditiveBlending,
      rotation: rng() * Math.PI * 2,
    });
    material.customProgramCacheKey = () => 'nebula-edge-fade';
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 nebulaP = vMapUv * 2.0 - 1.0;
        float nebulaEdge = smoothstep(0.98, 0.42, length(nebulaP));
        diffuseColor.a *= nebulaEdge;`,
      );
    };

    const sprite = new THREE.Sprite(material);
    const scaleX = 170 + rng() * 180;
    const scaleY = scaleX * (0.62 + rng() * 0.55);
    sprite.scale.set(scaleX, scaleY, 1);
    sprite.position.set((rng() - 0.5) * 65, (rng() - 0.5) * 45, (rng() - 0.5) * 65);
    group.add(sprite);
  }

  group.userData.nebulaKind = kind;
  return group;
}

export function disposeNebulaCloud(cloudGroup) {
  cloudGroup.traverse((child) => {
    if (child.material) child.material.dispose();
  });
}
