import * as THREE from 'three';
import { createNebulaTexture } from '../utils/ProceduralTextures.js';
import { PALETTE } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';

// Nuvem de nebulosa em múltiplas camadas orgânicas FBM com rotações e matizes
// complementares, evitando o aspecto de círculo único chapado.
export function createNebulaCloud(rng, palette = PALETTE.nebula) {
  const group = new THREE.Group();
  const colors = Array.isArray(palette) && palette.length > 0 ? palette : PALETTE.nebula;
  const baseIdx = Math.floor(rng() * colors.length);
  const secondaryIdx = (baseIdx + 1 + Math.floor(rng() * 2)) % colors.length;

  const layers = 2 + Math.floor(rng() * 2);
  const externalNebulas = assetLoader.getNebulaTextures();

  for (let i = 0; i < layers; i++) {
    const variant = Math.floor(rng() * 4);
    const map =
      externalNebulas.length > 0
        ? externalNebulas[variant % externalNebulas.length]
        : createNebulaTexture(256, variant);

    const colorHex = i === 0 ? colors[baseIdx] : colors[secondaryIdx];
    const material = new THREE.SpriteMaterial({
      map,
      color: new THREE.Color(colorHex).multiplyScalar(0.85),
      transparent: true,
      opacity: (0.11 + rng() * 0.11) * (i === 0 ? 1.0 : 0.78),
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      rotation: rng() * Math.PI * 2,
    });

    const sprite = new THREE.Sprite(material);
    const scaleX = 190 + rng() * 240;
    const scaleY = scaleX * (0.62 + rng() * 0.55);
    sprite.scale.set(scaleX, scaleY, 1);
    sprite.position.set(
      (rng() - 0.5) * 65,
      (rng() - 0.5) * 45,
      (rng() - 0.5) * 65,
    );
    group.add(sprite);
  }

  return group;
}

export function disposeNebulaCloud(cloudGroup) {
  cloudGroup.traverse((child) => {
    if (child.material) child.material.dispose();
  });
}
