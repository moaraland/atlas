// Pistas puras de elevação no radar — testáveis sem canvas.

import { clamp } from '../utils/MathUtils.js';

export function radarElevationCue(dy, { threshold = 4, fullAt = 80, distance = 0, maxDistance = 150 } = {}) {
  if (!Number.isFinite(dy) || Math.abs(dy) < threshold) {
    return { show: false, dir: 0, strength: 0, label: '' };
  }
  if (Number.isFinite(distance) && distance > maxDistance) {
    return { show: false, dir: 0, strength: 0, label: '' };
  }
  const dir = dy > 0 ? 1 : -1;
  const strength = clamp(Math.abs(dy) / fullAt, 0.4, 1);
  return {
    show: true,
    dir,
    strength,
    label: dir > 0 ? 'acima' : 'abaixo',
  };
}
