// Regras puras de espaçamento, fade e avistamento dos marcos grandes.
// Sem Three.js: o ChunkManager e os testes leem daqui.

import { CAMERA, LANDMARK, WORLD } from '../constants.js';

export function distance3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function normalize3(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scale3(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function minDistanceFor(type, rules = LANDMARK) {
  return rules.minDistance[type] ?? rules.minDistance.default;
}

export function isFarEnoughFromSameType(candidate, occupied, type, rules = LANDMARK) {
  const min = minDistanceFor(type, rules);
  for (const item of occupied) {
    if (!item || item.type !== type) continue;
    if (distance3(candidate, item.position) < min) return false;
  }
  return true;
}

export function canPlaceLandmark({ type, position, occupied = [], rules = LANDMARK }) {
  return isFarEnoughFromSameType(position, occupied, type, rules);
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function landmarkFadeOpacity(distance, rules = LANDMARK) {
  if (distance <= rules.fadeStart) return 1;
  if (distance >= rules.fadeEnd) return 0;
  return 1 - smoothstep(rules.fadeStart, rules.fadeEnd, distance);
}

export function shouldPersistLandmark(distance, rules = LANDMARK) {
  return distance < rules.persistDistance;
}

export function appearFade(ageSeconds, rules = LANDMARK) {
  if (ageSeconds <= 0) return 0;
  return smoothstep(0, rules.appearSeconds, ageSeconds);
}

function orthonormalBasis(forward) {
  const f = normalize3(forward);
  const upHint = Math.abs(f.y) < 0.92 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let rx = f.y * upHint.z - f.z * upHint.y;
  let ry = f.z * upHint.x - f.x * upHint.z;
  let rz = f.x * upHint.y - f.y * upHint.x;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  const right = { x: rx / rLen, y: ry / rLen, z: rz / rLen };
  const up = {
    x: right.y * f.z - right.z * f.y,
    y: right.z * f.x - right.x * f.z,
    z: right.x * f.y - right.y * f.x,
  };
  return { forward: f, right, up };
}

export function deepSkyOffset(type, rules = LANDMARK) {
  const sky = rules.deepSky;
  if (type === 'blackHole') {
    return scale3(normalize3(sky.blackHoleDir), sky.radius * sky.blackHoleScale);
  }
  if (type === 'magnetar') {
    return scale3(normalize3(sky.magnetarDir), sky.radius);
  }
  return { x: 0, y: 0, z: 0 };
}

export function deepSkyWorldPosition(type, cameraPosition, rules = LANDMARK) {
  return add3(cameraPosition, deepSkyOffset(type, rules));
}

export function collectDeepSkyLandmarks(cameraPosition, rules = LANDMARK) {
  return [
    {
      type: 'blackHole',
      source: 'deepSky',
      position: deepSkyWorldPosition('blackHole', cameraPosition, rules),
    },
    {
      type: 'magnetar',
      source: 'deepSky',
      position: deepSkyWorldPosition('magnetar', cameraPosition, rules),
    },
  ];
}

export function planOpeningBlackHole({
  origin,
  forward,
  occupied = [],
  rules = LANDMARK,
} = {}) {
  const start = origin || { x: 0, y: 0, z: 0 };
  const heading = forward || { x: 0, y: 0, z: -1 };
  const basis = orthonormalBasis(heading);
  const dist = rules.opening.discoveryDistance;
  const side = rules.opening.lateralOffset;
  const candidates = [
    add3(start, add3(scale3(basis.forward, dist), scale3(basis.right, side))),
    add3(start, add3(scale3(basis.forward, dist), scale3(basis.right, -side))),
    add3(start, add3(scale3(basis.forward, dist + 36), scale3(basis.up, side * 0.55))),
    add3(start, scale3(basis.forward, dist + 70)),
  ];

  for (const position of candidates) {
    if (distance3(position, start) < rules.opening.pullSafeDistance) continue;
    if (canPlaceLandmark({ type: 'blackHole', position, occupied, rules })) {
      return {
        type: 'blackHole',
        source: 'opening',
        position,
      };
    }
  }

  const fallback = add3(start, scale3(basis.forward, dist + 120));
  return { type: 'blackHole', source: 'opening', position: fallback };
}

export function isRecognizableInView({
  cameraPosition,
  forward,
  targetPosition,
  radius,
  fovDeg = CAMERA.fov,
  minAngularSize = LANDMARK.opening.minAngularSize,
  far = CAMERA.far,
} = {}) {
  const to = sub3(targetPosition, cameraPosition);
  const dist = Math.hypot(to.x, to.y, to.z);
  if (dist < 1 || dist > far) return false;
  const dir = scale3(to, 1 / dist);
  const heading = normalize3(forward);
  const cos = dot3(dir, heading);
  if (cos <= 0) return false;
  const halfFov = ((fovDeg * Math.PI) / 180) * 0.5;
  if (cos < Math.cos(halfFov * 0.94)) return false;
  const angular = 2 * Math.atan(radius / dist);
  return angular >= minAngularSize;
}

export function simulateBlackHoleSighting({
  direction,
  speed = 0,
  duration = LANDMARK.opening.maxSeconds,
  dt = 0.25,
  origin = { x: 0, y: 0, z: 0 },
  landmarks = [],
  radius = LANDMARK.opening.diskRadius,
  fovDeg = CAMERA.fov,
  minAngularSize = LANDMARK.opening.minAngularSize,
  far = CAMERA.far,
} = {}) {
  const heading = normalize3(direction || { x: 0, y: 0, z: -1 });
  const steps = Math.ceil(duration / dt);
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(duration, i * dt);
    const cameraPosition = add3(origin, scale3(heading, speed * t));
    for (const landmark of landmarks) {
      if (landmark.type && landmark.type !== 'blackHole') continue;
      if (
        isRecognizableInView({
          cameraPosition,
          forward: heading,
          targetPosition: landmark.position,
          radius: landmark.radius ?? radius,
          fovDeg,
          minAngularSize,
          far,
        })
      ) {
        return { seen: true, time: t, landmark, cameraPosition };
      }
    }
  }
  return { seen: false, time: duration, landmark: null, cameraPosition: add3(origin, scale3(heading, speed * duration)) };
}

export function planChunkLandmarkCandidate({
  type,
  origin,
  size = WORLD.chunkSize,
  rng,
  relicAnchor = null,
} = {}) {
  if (type === 'blackHole') {
    return {
      x: origin.x + size * 0.5,
      y: origin.y + size * 0.5,
      z: origin.z + size * 0.5,
    };
  }
  if (type === 'magnetar') {
    if (relicAnchor) {
      return {
        x: relicAnchor.x + (rng() - 0.5) * 36,
        y: relicAnchor.y + (rng() - 0.5) * 28,
        z: relicAnchor.z + (rng() - 0.5) * 36,
      };
    }
    return {
      x: origin.x + rng() * size,
      y: origin.y + rng() * size,
      z: origin.z + rng() * size,
    };
  }
  return {
    x: origin.x + rng() * size,
    y: origin.y + rng() * size,
    z: origin.z + rng() * size,
  };
}

export function suppressDeepSkyCopy({
  type,
  cameraPosition,
  worldLandmarks = [],
  rules = LANDMARK,
} = {}) {
  const skyPos = deepSkyWorldPosition(type, cameraPosition, rules);
  const min = minDistanceFor(type, rules);
  for (const item of worldLandmarks) {
    if (!item || item.type !== type) continue;
    if (distance3(item.position, skyPos) < min) return true;
    if (distance3(item.position, cameraPosition) < rules.fadeEnd) return true;
  }
  return false;
}
