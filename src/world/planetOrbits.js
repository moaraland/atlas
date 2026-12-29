// Órbitas circulares lentas. Sem linhas de órbita: o movimento das luas basta.

export function moonAngle(moon, time) {
  const period = Math.max(moon.period, 0.001);
  return moon.phase + (time / period) * Math.PI * 2;
}

export function moonLocalPosition(moon, time, out = { x: 0, y: 0, z: 0 }) {
  const angle = moonAngle(moon, time);
  const radius = moon.orbitRadius;
  const inclination = moon.inclination || 0;
  out.x = Math.cos(angle) * radius;
  out.z = Math.sin(angle) * radius;
  out.y = Math.sin(angle) * radius * inclination;
  return out;
}

export function moonWorldPosition(parent, moon, time, out = { x: 0, y: 0, z: 0 }) {
  moonLocalPosition(moon, time, out);
  out.x += parent.x;
  out.y += parent.y;
  out.z += parent.z;
  return out;
}
