import { mulberry32, hashString } from '../core/Rng.js';
import { JUPITER, NEPTUNE, PLANET_LAYOUT, SATURN, WANDERERS } from '../data/planets.js';

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

function cellSeed(cx, cy, cz) {
  return hashString(`planeta|${cx}|${cy}|${cz}`);
}

function cellPriority(cx, cy, cz) {
  return hashString(`prio|${cx}|${cy}|${cz}`);
}

function cloneGiant(layout) {
  return {
    id: layout.id,
    kind: layout.kind,
    label: layout.label,
    map: layout.map,
    radius: layout.radius,
    oblate: layout.oblate,
    spin: layout.spin,
    tilt: layout.tilt,
    night: layout.night,
    rim: layout.rim,
    rimStrength: layout.rimStrength,
    atmosphere: layout.atmosphere,
    atmosphereScale: layout.atmosphereScale,
    atmosphereColor: layout.atmosphereColor,
    mapRotation: layout.mapRotation,
    rings: layout.rings ? { ...layout.rings } : null,
    position: { ...layout.position },
    moons: layout.moons.map((moon) => ({ ...moon })),
    landmark: true,
  };
}

export function jupiterBody(layout = JUPITER) {
  return cloneGiant(layout);
}

export function saturnBody(layout = SATURN) {
  return cloneGiant(layout);
}

export function neptuneBody(layout = NEPTUNE) {
  return cloneGiant(layout);
}

function candidateInCell(cx, cy, cz, layout) {
  const rng = mulberry32(cellSeed(cx, cy, cz));
  if (rng() > layout.chance) return null;

  const margin = 220;
  const span = layout.cellSize - margin * 2;
  const spec = WANDERERS[Math.floor(rng() * WANDERERS.length)];
  return {
    id: `wanderer-${cx}-${cy}-${cz}`,
    kind: spec.kind,
    label: spec.label,
    map: spec.map,
    radius: spec.radius * (0.92 + rng() * 0.16),
    oblate: 1,
    spin: spec.spin,
    tilt: (rng() - 0.5) * 0.35,
    night: spec.night,
    rim: spec.rim,
    rimStrength: spec.rimStrength,
    atmosphere: spec.atmosphere,
    atmosphereScale: spec.atmosphereScale,
    atmosphereColor: spec.atmosphereColor,
    mapRotation: (spec.mapRotation || 0) + rng() * Math.PI * 2,
    rings: null,
    position: {
      x: cx * layout.cellSize + margin + rng() * span,
      y: cy * layout.cellSize + margin * 0.35 + rng() * span * 0.35,
      z: cz * layout.cellSize + margin + rng() * span,
    },
    moons: [],
    landmark: false,
    cell: { cx, cy, cz },
  };
}

function beats(ax, ay, az, bx, by, bz) {
  const pa = cellPriority(ax, ay, az);
  const pb = cellPriority(bx, by, bz);
  if (pa !== pb) return pa < pb;
  if (ax !== bx) return ax < bx;
  if (ay !== by) return ay < by;
  return az < bz;
}

function passesLandmarks(candidate, jupiter, saturn, neptune, layout) {
  const origin = { x: 0, y: 0, z: 0 };
  if (dist2(candidate.position, origin) < layout.spawnClearance ** 2) return false;
  if (dist2(candidate.position, jupiter.position) < layout.jupiterClearance ** 2) return false;
  const satClear = layout.saturnClearance ?? layout.jupiterClearance;
  if (saturn && dist2(candidate.position, saturn.position) < satClear ** 2) return false;
  const nepClear = layout.neptuneClearance ?? layout.jupiterClearance;
  if (neptune && dist2(candidate.position, neptune.position) < nepClear ** 2) return false;
  return true;
}

// Aceite local: um candidato só entra se nenhum vizinho mais prioritário
// estiver perto demais. Assim o conjunto não muda quando a sonda anda.
export function acceptedWanderer(cx, cy, cz, options = {}) {
  const layout = { ...PLANET_LAYOUT, ...options.layout };
  const jupiter = jupiterBody(options.jupiter || JUPITER);
  const saturn = saturnBody(options.saturn || SATURN);
  const neptune = neptuneBody(options.neptune || NEPTUNE);
  const candidate = candidateInCell(cx, cy, cz, layout);
  if (!candidate || !passesLandmarks(candidate, jupiter, saturn, neptune, layout)) return null;

  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (dx === 0 && dy === 0 && dz === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        const nz = cz + dz;
        const other = candidateInCell(nx, ny, nz, layout);
        if (!other || !passesLandmarks(other, jupiter, saturn, neptune, layout)) continue;
        if (dist2(candidate.position, other.position) >= layout.minSeparation ** 2) continue;
        if (beats(nx, ny, nz, cx, cy, cz)) return null;
      }
    }
  }

  return candidate;
}

export function placePlanetsInRegion(minCell, maxCell, options = {}) {
  const jupiter = jupiterBody(options.jupiter || JUPITER);
  const saturn = saturnBody(options.saturn || SATURN);
  const neptune = neptuneBody(options.neptune || NEPTUNE);
  const placed = [];

  for (let cx = minCell; cx <= maxCell; cx += 1) {
    for (let cy = minCell; cy <= maxCell; cy += 1) {
      for (let cz = minCell; cz <= maxCell; cz += 1) {
        const body = acceptedWanderer(cx, cy, cz, options);
        if (body) placed.push(body);
      }
    }
  }

  return { jupiter, saturn, neptune, wanderers: placed };
}

export function planetsNear(position, options = {}) {
  const layout = { ...PLANET_LAYOUT, ...options.layout };
  const reach = Math.ceil(layout.loadRadius / layout.cellSize) + 1;
  const cx = Math.floor(position.x / layout.cellSize);
  const cy = Math.floor(position.y / layout.cellSize);
  const cz = Math.floor(position.z / layout.cellSize);
  const jupiter = jupiterBody(options.jupiter || JUPITER);
  const saturn = saturnBody(options.saturn || SATURN);
  const neptune = neptuneBody(options.neptune || NEPTUNE);
  const wanderers = [];

  for (let ix = cx - reach; ix <= cx + reach; ix += 1) {
    for (let iy = cy - reach; iy <= cy + reach; iy += 1) {
      for (let iz = cz - reach; iz <= cz + reach; iz += 1) {
        const body = acceptedWanderer(ix, iy, iz, options);
        if (!body) continue;
        const dx = body.position.x - position.x;
        const dy = body.position.y - position.y;
        const dz = body.position.z - position.z;
        if (dx * dx + dy * dy + dz * dz <= layout.loadRadius ** 2) wanderers.push(body);
      }
    }
  }

  return { jupiter, saturn, neptune, wanderers };
}

export function fadeForDistance(distance, layout = PLANET_LAYOUT) {
  if (distance <= layout.fadeStart) return 1;
  if (distance >= layout.fadeEnd) return 0;
  const t = (distance - layout.fadeStart) / (layout.fadeEnd - layout.fadeStart);
  return 1 - t * t * (3 - 2 * t);
}
