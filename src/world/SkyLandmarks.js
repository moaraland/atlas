import * as THREE from 'three';
import { createRadialGlowTexture, createSoftRingTexture } from '../utils/ProceduralTextures.js';
import { randRange } from '../utils/MathUtils.js';

let asteroidGeo = null;
let asteroidMat = null;

function getAsteroidAssets() {
  if (!asteroidGeo) {
    asteroidGeo = new THREE.IcosahedronGeometry(1, 0);
    asteroidMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6d7380'),
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });
  }
  return { geo: asteroidGeo, mat: asteroidMat };
}

export function createProceduralAsteroidField(rng, origin, size, count = 11) {
  const { geo, mat } = getAsteroidAssets();
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(
      origin.x + rng() * size,
      origin.y + rng() * size,
      origin.z + rng() * size,
    );
    dummy.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
    dummy.scale.setScalar(1.6 + rng() * 5.4);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.userData.proceduralAsteroids = true;
  return mesh;
}

export function createOpenCluster(rng, position) {
  const count = 22 + Math.floor(rng() * 16);
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rng() - 0.5) * 28;
    positions[i * 3 + 1] = (rng() - 0.5) * 22;
    positions[i * 3 + 2] = (rng() - 0.5) * 28;
    sizes[i] = 1.3 + rng() * 2.2;
    const warm = rng() > 0.45;
    colors[i * 3] = warm ? 1 : 0.7;
    colors[i * 3 + 1] = warm ? 0.86 : 0.82;
    colors[i * 3 + 2] = warm ? 0.62 : 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: createRadialGlowTexture(2.2) } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (220.0 / max(1.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vColor, tex.a * 0.9);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const points = new THREE.Points(geo, mat);
  points.position.copy(position);
  points.userData.disposeLandmark = () => {
    geo.dispose();
    mat.dispose();
  };
  return points;
}

export function createBinaryStar(rng, position) {
  const group = new THREE.Group();
  group.position.copy(position);
  const glow = createRadialGlowTexture(2.4);
  const sep = 2.4 + rng() * 2.2;
  for (let i = 0; i < 2; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: new THREE.Color(i === 0 ? '#dcecff' : '#ffe2b0'),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    sprite.scale.setScalar(i === 0 ? 3.4 : 2.6);
    sprite.position.x = i === 0 ? -sep * 0.5 : sep * 0.5;
    group.add(sprite);
  }
  group.userData.disposeLandmark = () => {
    group.traverse((child) => {
      if (child.material) child.material.dispose();
    });
  };
  return group;
}

export function createPlanetaryNebula(rng, position) {
  const group = new THREE.Group();
  group.position.copy(position);
  const shell = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftRingTexture(),
      color: new THREE.Color(rng() > 0.5 ? '#7fe0d4' : '#c9a0ff'),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  shell.scale.setScalar(16 + rng() * 8);
  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(2.0),
      color: new THREE.Color('#f4fbff'),
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  core.scale.setScalar(3.2);
  group.add(shell, core);
  group.userData.disposeLandmark = () => {
    shell.material.dispose();
    core.material.dispose();
  };
  return group;
}

export function createSupernovaRemnant(rng, position) {
  const group = new THREE.Group();
  group.position.copy(position);
  const ring = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftRingTexture(),
      color: new THREE.Color('#d7a0ff'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  ring.scale.setScalar(28 + rng() * 16);
  const haze = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(1.2),
      color: new THREE.Color('#8a6ad4'),
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  haze.scale.setScalar(36);
  group.add(haze, ring);
  group.userData.spin = randRange(rng, 0.02, 0.06);
  group.userData.disposeLandmark = () => {
    ring.material.dispose();
    haze.material.dispose();
  };
  return group;
}

export function disposeLandmark(object) {
  if (!object) return;
  if (typeof object.userData?.disposeLandmark === 'function') {
    object.userData.disposeLandmark();
    return;
  }
  if (object.isInstancedMesh) {
    object.dispose();
  }
}
