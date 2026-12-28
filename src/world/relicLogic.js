// Lógica pura de coleta, magnetismo e aproximação das relíquias.
// Sem Three.js / DOM, para poder ser testada em Node.

import { clamp, lerp } from '../utils/MathUtils.js';
import { RELIC } from '../constants.js';

export function relicApproachFactor(distance, approachRadius = RELIC.approachRadius) {
  if (!Number.isFinite(distance) || distance >= approachRadius) return 0;
  if (distance <= 0) return 1;
  const t = 1 - distance / approachRadius;
  return t * t * (3 - 2 * t);
}

export function shouldCollectRelic(sweepDist, collectRadius = RELIC.collectRadius) {
  return Number.isFinite(sweepDist) && sweepDist < collectRadius;
}

export function magnetPullDistance({
  dist,
  magnetRadius,
  magnetStrength = RELIC.magnetStrength,
  speedRatio = 0,
  dt,
  speedBoost = RELIC.magnetSpeedBoost,
} = {}) {
  if (!Number.isFinite(dist) || !Number.isFinite(magnetRadius) || magnetRadius <= 0) return 0;
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  if (dist >= magnetRadius || dist <= 0.001) return 0;

  const t = 1 - dist / magnetRadius;
  const pull = t * t;
  const boost = 1 + clamp(speedRatio, 0, 1) * speedBoost;
  return pull * magnetStrength * boost * dt;
}

export function relicBeaconWorldSize({
  distance,
  baseScale,
  approachFactor = 0,
  minAngularSize = RELIC.minAngularSize,
} = {}) {
  const dist = Math.max(0.001, distance || 0);
  const approach = clamp(approachFactor, 0, 1);
  const desired = (baseScale || 1) * (1 + approach * 0.58);
  const minWorld = dist * minAngularSize;
  return Math.max(desired, minWorld);
}

export function relicApproachWarmth(approachFactor) {
  return lerp(0, 0.48, clamp(approachFactor, 0, 1));
}
