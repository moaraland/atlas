import { CAMERA } from '../constants.js';
import { PLANET_LAYOUT } from '../data/planets.js';

// Folga que inclui a câmera atrás da sonda. Empurra para fora e corta a
// velocidade de entrada, sem teleportar a posição.

export function keepOutRadius(bodyRadius, layout = PLANET_LAYOUT, camera = CAMERA) {
  return bodyRadius + camera.followDistance + camera.followHeight + layout.proximityMargin;
}

export function resolveProximity(position, velocity, bodies, dt, layout = PLANET_LAYOUT) {
  let touched = false;
  const stepLimit = Math.max(layout.proximityPush * dt, 0.35);

  for (const body of bodies) {
    const keep = keepOutRadius(body.radius, layout);
    let dx = position.x - body.position.x;
    let dy = position.y - body.position.y;
    let dz = position.z - body.position.z;
    let dist = Math.hypot(dx, dy, dz);

    if (dist >= keep) continue;

    if (dist < 1e-4) {
      dx = 1;
      dy = 0;
      dz = 0;
      dist = 1e-4;
    }

    const nx = dx / dist;
    const ny = dy / dist;
    const nz = dz / dist;
    const overlap = keep - dist;
    const push = Math.min(overlap, Math.max(overlap * 0.45, stepLimit));

    position.x += nx * push;
    position.y += ny * push;
    position.z += nz * push;

    const inward = velocity.x * nx + velocity.y * ny + velocity.z * nz;
    if (inward < 0) {
      velocity.x -= nx * inward;
      velocity.y -= ny * inward;
      velocity.z -= nz * inward;
    }
    touched = true;
  }

  return touched;
}
