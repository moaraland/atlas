import * as THREE from 'three';
import { createNebulaTexture } from '../utils/ProceduralTextures.js';
import { PALETTE } from '../constants.js';

export function createNebulaCloud(rng) {
  const colorHex = PALETTE.nebula[Math.floor(rng() * PALETTE.nebula.length)];
  const material = new THREE.SpriteMaterial({
    map: createNebulaTexture(),
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.16 + rng() * 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  const scale = 180 + rng() * 260;
  sprite.scale.set(scale, scale, 1);
  return sprite;
}
