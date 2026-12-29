import * as THREE from 'three';
import { CAMERA, LENSING } from '../constants.js';

const _world = new THREE.Vector3();
const _view = new THREE.Vector3();
const _ndc = new THREE.Vector3();

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-8, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function apparentAngularRadius(worldRadius, distance) {
  const d = Math.max(distance, worldRadius * 1.02);
  return Math.atan(worldRadius / d);
}

export function angleToUvHeight(angleRad, fovDeg = CAMERA.fov) {
  const halfFov = THREE.MathUtils.degToRad(fovDeg) * 0.5;
  return (Math.tan(angleRad) / Math.tan(halfFov)) * 0.5;
}

export function einsteinRadiusUv(lensRadius, distance, fovDeg = CAMERA.fov, mul = LENSING.einsteinMul) {
  const lensAngle = apparentAngularRadius(lensRadius, distance);
  const einsteinAngle = lensAngle * mul;
  return clamp(angleToUvHeight(einsteinAngle, fovDeg), LENSING.minEinsteinUv, LENSING.maxEinsteinUv);
}

export function horizonRadiusUv(horizonRadius, distance, fovDeg = CAMERA.fov) {
  return Math.max(0.0015, angleToUvHeight(apparentAngularRadius(horizonRadius, distance), fovDeg));
}

export function influenceRadiusUv(einsteinUv, mul = LENSING.influenceMul) {
  return einsteinUv * mul;
}

export function influenceFalloff(radius, influenceUv) {
  return 1 - smoothstep(influenceUv * 0.16, influenceUv, radius);
}

// Equação de lente fina: β = θ − θ_E²/θ. O raio de origem pode ficar negativo
// (imagem secundária do outro lado do buraco).
export function thinLensSourceRadius(observedRadius, einsteinUv, horizonUv) {
  const rSafe = Math.max(observedRadius, horizonUv * 0.38);
  return observedRadius - (einsteinUv * einsteinUv) / rSafe;
}

// Versão suave usada no shader: puxa o céu sem inverter o lado, para o anel
// não virar um aro duro.
export function softLensSourceRadius(observedRadius, einsteinUv, horizonUv) {
  const r = Math.max(observedRadius, 1e-6);
  let pull = (einsteinUv * einsteinUv) / Math.max(r, einsteinUv * 0.72);
  pull = Math.min(pull, r * 0.48);
  const floor = Math.max(r * 0.55, horizonUv * 0.2);
  return Math.max(r - pull, floor);
}

export function lensDeflection(observedRadius, einsteinUv, horizonUv, influenceUv) {
  const falloff = influenceFalloff(observedRadius, influenceUv);
  if (falloff <= 0) return 0;
  const source = softLensSourceRadius(observedRadius, einsteinUv, horizonUv);
  return (observedRadius - source) * falloff;
}

export function viewSpaceFade(viewZ, near = CAMERA.near) {
  // Câmera Three.js olha para −Z: à frente, viewZ é negativo.
  if (viewZ >= -near * 0.35) return 0;
  const dist = -viewZ;
  return smoothstep(near * 0.8, near * 6.0, dist);
}

export function screenInfluenceOverlap(uvX, uvY, influenceUv, aspect = 1) {
  const dx = Math.max(0, uvX < 0 ? -uvX : uvX > 1 ? uvX - 1 : 0) * aspect;
  const dy = Math.max(0, uvY < 0 ? -uvY : uvY > 1 ? uvY - 1 : 0);
  return Math.hypot(dx, dy) <= influenceUv;
}

export function depthLensMask(pixelDistance, lensDistance, horizonRadius, softness = LENSING.depthSoftness) {
  const start = lensDistance - horizonRadius * softness;
  const end = lensDistance + horizonRadius * 0.45;
  return smoothstep(start, end, pixelDistance);
}

function projectWorldToUv(camera, worldPosition) {
  _view.copy(worldPosition).applyMatrix4(camera.matrixWorldInverse);
  const fade = viewSpaceFade(_view.z, camera.near);
  if (fade <= 0.001) return null;

  _ndc.copy(worldPosition).project(camera);
  return {
    uvX: _ndc.x * 0.5 + 0.5,
    uvY: _ndc.y * 0.5 + 0.5,
    viewZ: _view.z,
    fade,
  };
}

function pushLens(list, camera, worldPosition, horizonRadius, lensRadius, aspect) {
  const projected = projectWorldToUv(camera, worldPosition);
  if (!projected) return;

  const distance = camera.position.distanceTo(worldPosition);
  const einsteinUv = einsteinRadiusUv(lensRadius, distance, camera.fov);
  const horizonUv = horizonRadiusUv(horizonRadius, distance, camera.fov);
  const influenceUv = influenceRadiusUv(einsteinUv);
  if (!screenInfluenceOverlap(projected.uvX, projected.uvY, influenceUv, aspect)) return;

  list.push({
    uvX: projected.uvX,
    uvY: projected.uvY,
    einsteinUv,
    horizonUv,
    influenceUv,
    distance,
    horizonRadius,
    lensRadius,
    fade: projected.fade,
    weight: einsteinUv * projected.fade,
  });
}

export function collectBlackHoleLenses({ camera, deepSky, chunkBlackHoles = [] }) {
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  const aspect = camera.aspect || 1;
  const lenses = [];

  if (deepSky?.blackHole) {
    deepSky.blackHole.getWorldPosition(_world);
    const horizon = deepSky.blackHole.userData.horizonRadius ?? LENSING.deepSkyHorizon;
    const lensRadius = deepSky.blackHole.userData.lensRadius ?? LENSING.deepSkyLensRadius;
    pushLens(lenses, camera, _world, horizon, lensRadius, aspect);
  }

  for (const bh of chunkBlackHoles) {
    if (!bh?.position) continue;
    pushLens(
      lenses,
      camera,
      bh.position,
      bh.horizonRadius ?? LENSING.chunkHorizon,
      bh.lensRadius ?? LENSING.chunkLensRadius,
      aspect,
    );
  }

  lenses.sort((a, b) => b.weight - a.weight);
  return lenses.slice(0, LENSING.maxLenses);
}

export function markForegroundObject(root, lensingActive = true) {
  if (!root) return;
  root.traverse((obj) => {
    if (lensingActive) {
      obj.layers.disable(0);
      obj.layers.enable(LENSING.foregroundLayer);
    } else {
      obj.layers.enable(0);
      obj.layers.disable(LENSING.foregroundLayer);
    }
  });
}

export function markBlackHoleObject(root, lensingActive = true) {
  if (!root) return;
  root.traverse((obj) => {
    if (lensingActive) {
      obj.layers.disable(0);
      obj.layers.enable(LENSING.blackHoleLayer);
    } else {
      obj.layers.enable(0);
      obj.layers.disable(LENSING.blackHoleLayer);
    }
  });
}

export const GravitationalLensingShader = {
  name: 'GravitationalLensingShader',
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uNear: { value: CAMERA.near },
    uFar: { value: CAMERA.far },
    uAspect: { value: 1 },
    uLensCount: { value: 0 },
    uLensCenter: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
    uLensEinstein: { value: [0, 0, 0, 0] },
    uLensHorizon: { value: [0, 0, 0, 0] },
    uLensInfluence: { value: [0, 0, 0, 0] },
    uLensDistance: { value: [0, 0, 0, 0] },
    uLensWorldHorizon: { value: [0, 0, 0, 0] },
    uLensFade: { value: [0, 0, 0, 0] },
    uDepthSoftness: { value: LENSING.depthSoftness },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float uNear;
    uniform float uFar;
    uniform float uAspect;
    uniform float uLensCount;
    uniform vec2 uLensCenter[4];
    uniform float uLensEinstein[4];
    uniform float uLensHorizon[4];
    uniform float uLensInfluence[4];
    uniform float uLensDistance[4];
    uniform float uLensWorldHorizon[4];
    uniform float uLensFade[4];
    uniform float uDepthSoftness;
    varying vec2 vUv;

    float linearDepth(vec2 uv) {
      float depth = texture2D(tDepth, uv).x;
      float viewZ = (uNear * uFar) / ((uFar - uNear) * depth - uFar);
      return -viewZ;
    }

    float lensDepthMask(int index, float pixelDist) {
      return smoothstep(
        uLensDistance[index] - uLensWorldHorizon[index] * uDepthSoftness,
        uLensDistance[index] + uLensWorldHorizon[index] * 0.45,
        pixelDist
      );
    }

    vec2 applyLens(vec2 uv, int index, float pixelDist) {
      vec2 center = uLensCenter[index];
      float fade = uLensFade[index];
      if (fade <= 0.001) return uv;

      vec2 delta = vec2((uv.x - center.x) * uAspect, uv.y - center.y);
      float r = length(delta);
      float influence = uLensInfluence[index];
      float falloff = 1.0 - smoothstep(influence * 0.16, influence, r);
      if (falloff <= 0.001) return uv;

      float horizon = max(uLensHorizon[index], 0.0015);
      float depthMask = lensDepthMask(index, pixelDist);
      float strength = falloff * depthMask * fade;
      if (strength <= 0.001) return uv;

      float einstein = uLensEinstein[index];
      // Puxão limitado: o céu se afasta do horizonte sem ser sugado para o centro.
      float pull = (einstein * einstein) / max(r, einstein * 0.72);
      pull = min(pull, r * 0.48) * strength;
      float sourceR = max(r - pull, max(r * 0.55, horizon * 0.2));

      vec2 dir = r > 1e-5 ? delta / r : vec2(0.0);
      float ring = exp(-pow((r - einstein) / max(einstein * 0.48, 0.005), 2.0));
      float twist = ring * strength * min(einstein * 0.16, 0.026);
      vec2 tang = vec2(-dir.y, dir.x);
      vec2 sampleDelta = dir * sourceR + tang * twist;
      vec2 sampleUv = center + vec2(sampleDelta.x / uAspect, sampleDelta.y);

      vec2 edge = smoothstep(vec2(0.0), vec2(0.012), sampleUv) *
        smoothstep(vec2(0.0), vec2(0.012), 1.0 - sampleUv);
      float inside = edge.x * edge.y;
      return mix(uv, sampleUv, inside);
    }

    vec3 sampleLensed(vec2 uv, float pixelDist) {
      vec2 warped = uv;
      float arc = 0.0;
      vec2 tangent = vec2(0.0);
      for (int i = 0; i < 4; i++) {
        if (float(i) >= uLensCount) break;
        vec2 center = uLensCenter[i];
        vec2 delta = vec2((warped.x - center.x) * uAspect, warped.y - center.y);
        float r = length(delta);
        float einstein = max(uLensEinstein[i], 0.001);
        float ring = exp(-pow((r - einstein) / max(einstein * 0.38, 0.004), 2.0));
        float falloff = 1.0 - smoothstep(uLensInfluence[i] * 0.16, uLensInfluence[i], r);
        float depthMask = lensDepthMask(i, pixelDist);
        float localArc = ring * falloff * depthMask * uLensFade[i];
        if (localArc > arc) {
          arc = localArc;
          tangent = r > 1e-5 ? vec2(-delta.y / uAspect, delta.x) / r : vec2(0.0);
        }
        warped = applyLens(warped, i, pixelDist);
      }
      vec3 color = texture2D(tDiffuse, warped).rgb;
      // Estica a estrela em arco, sem somar brilho — o aro duro vinha da cáustica.
      if (arc > 0.05) {
        float span = mix(0.006, 0.016, clamp(arc, 0.0, 1.0));
        vec2 smear = tangent * span;
        vec2 smearFar = tangent * (span * 1.85);
        color = color * 0.34
          + texture2D(tDiffuse, warped + smear * 0.5).rgb * 0.16
          + texture2D(tDiffuse, warped - smear * 0.5).rgb * 0.16
          + texture2D(tDiffuse, warped + smear).rgb * 0.11
          + texture2D(tDiffuse, warped - smear).rgb * 0.11
          + texture2D(tDiffuse, warped + smearFar).rgb * 0.06
          + texture2D(tDiffuse, warped - smearFar).rgb * 0.06;
      }
      return color;
    }

    void main() {
      float pixelDist = linearDepth(vUv);
      gl_FragColor = vec4(sampleLensed(vUv, pixelDist), 1.0);
    }
  `,
};
