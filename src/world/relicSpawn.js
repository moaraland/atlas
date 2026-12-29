// Posicionamento determinístico de relíquias dentro de um chunk.
// Garante encontros próximos e agrupa parte delas junto de nebulosas/anomalias.

import { clamp } from '../utils/MathUtils.js';
import { RELIC, WORLD } from '../constants.js';

function asPoint(p) {
  return { x: p.x, y: p.y, z: p.z };
}

export function chunkCenter(origin, size = WORLD.chunkSize) {
  return {
    x: origin.x + size * 0.5,
    y: origin.y + size * 0.5,
    z: origin.z + size * 0.5,
  };
}

export function clampToChunk(point, origin, size, margin = RELIC.spawnMargin) {
  const m = Math.min(margin, size * 0.2);
  return {
    x: clamp(point.x, origin.x + m, origin.x + size - m),
    y: clamp(point.y, origin.y + m, origin.y + size - m),
    z: clamp(point.z, origin.z + m, origin.z + size - m),
  };
}

export function distance3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function randomInChunk(rng, origin, size, margin = RELIC.spawnMargin) {
  const m = Math.min(margin, size * 0.2);
  const span = Math.max(1, size - m * 2);
  return {
    x: origin.x + m + rng() * span,
    y: origin.y + m + rng() * span,
    z: origin.z + m + rng() * span,
  };
}

function pointNear(rng, focus, radiusMin, radiusMax, origin, size) {
  const theta = rng() * Math.PI * 2;
  const phi = Math.acos(2 * rng() - 1);
  const radius = radiusMin + rng() * Math.max(0, radiusMax - radiusMin);
  return clampToChunk(
    {
      x: focus.x + radius * Math.sin(phi) * Math.cos(theta),
      y: focus.y + radius * Math.cos(phi),
      z: focus.z + radius * Math.sin(phi) * Math.sin(theta),
    },
    origin,
    size,
  );
}

function nearestAnchor(point, anchors) {
  let best = null;
  let bestDist = Infinity;
  for (const anchor of anchors) {
    const d = distance3(point, anchor);
    if (d < bestDist) {
      bestDist = d;
      best = anchor;
    }
  }
  return { anchor: best, dist: bestDist };
}

export function planRelicPositions({
  rng,
  origin,
  size = WORLD.chunkSize,
  count,
  anchors = [],
  startFocus = null,
  nearbyRadius = RELIC.nearbyRadius,
  nearbyCount = RELIC.nearbyCount,
  nearbyMinRadius = RELIC.nearbyMinRadius,
  clusterChance = RELIC.clusterChance,
  clusterSpread = RELIC.clusterSpread,
} = {}) {
  const positions = [];
  const total = Math.max(0, count | 0);
  if (!rng || !origin || total === 0) return positions;

  const focus = asPoint(startFocus || chunkCenter(origin, size));
  const nearCount = Math.min(nearbyCount, total);
  const nearMax = startFocus ? Math.min(nearbyRadius, RELIC.startFocusRadius) : nearbyRadius;

  for (let i = 0; i < nearCount; i += 1) {
    positions.push(pointNear(rng, focus, nearbyMinRadius, nearMax, origin, size));
  }

  const usableAnchors = anchors.map(asPoint);
  for (let i = nearCount; i < total; i += 1) {
    if (usableAnchors.length > 0 && rng() < clusterChance) {
      const anchor = usableAnchors[Math.floor(rng() * usableAnchors.length)];
      positions.push(pointNear(rng, anchor, 8, clusterSpread, origin, size));
    } else {
      positions.push(randomInChunk(rng, origin, size));
    }
  }

  return positions;
}

export function countRelicsWithin(positions, focus, radius) {
  return positions.filter((p) => distance3(p, focus) <= radius).length;
}

export function relicClusterDistance(position, anchors) {
  if (!anchors.length) return Infinity;
  return nearestAnchor(position, anchors).dist;
}
