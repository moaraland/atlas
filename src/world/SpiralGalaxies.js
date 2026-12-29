import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';
import { getSkyProfile } from '../data/skyProfiles.js';
import {
  GALAXY_CLUSTER,
  LARGE_GALAXIES,
  typeIndex,
} from '../data/galaxyCatalog.js';
import { GALAXY_DISC_FRAGMENT, GALAXY_DISC_VERTEX } from './galaxyShaders.js';

// Galáxias grandes do fundo profundo: elípticas, lenticulares, irregulares e
// espirais variadas, mais um aglomerado com membros distintos. Shader de
// morfologia + estrelas embutidas, paralaxe sutil por setor.

const KNOT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (340.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const KNOT_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor, tex.a * 0.72);
  }
`;

function makeDiscMaterial(spec, noiseTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNoise: { value: noiseTex },
      uCoreColor: { value: new THREE.Color(spec.coreColor) },
      uArmColor: { value: new THREE.Color(spec.armColor) },
      uOuterColor: { value: new THREE.Color(spec.outerColor) },
      uType: { value: typeIndex(spec.type) },
      uArms: { value: spec.arms ?? 2 },
      uTwist: { value: spec.twist ?? 3.6 },
      uBar: { value: spec.bar ?? 0 },
      uAxisRatio: { value: spec.axisRatio ?? 0.75 },
      uDust: { value: spec.dust ?? 0.35 },
      uSeed: { value: spec.seed ?? 0.2 },
      uOpacity: { value: spec.opacity },
      uTime: { value: 0 },
    },
    vertexShader: GALAXY_DISC_VERTEX,
    fragmentShader: GALAXY_DISC_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}

function placeStars(spec, center, quat, rng, starPositions, starSizes, starColors, cursor) {
  const coreCol = new THREE.Color(spec.coreColor);
  const armCol = new THREE.Color(spec.armColor);
  const outerCol = new THREE.Color(spec.outerColor);
  const tmpVec = new THREE.Vector3();
  const count = spec.starCount ?? 0;
  const arms = Math.max(1, spec.arms ?? 2);

  for (let i = 0; i < count; i++) {
    const u = Math.pow(rng(), 1.35);
    const rNorm = 0.04 + u * 0.88;
    let lx;
    let ly;
    let lz = (rng() - 0.5) * spec.radius * 0.055 * (1.2 - rNorm);

    if (spec.type === 'elliptical') {
      const theta = rng() * Math.PI * 2;
      const rr = Math.pow(rng(), 0.55) * 0.92;
      lx = Math.cos(theta) * rr * spec.radius;
      ly = Math.sin(theta) * rr * spec.radius * (spec.axisRatio ?? 0.7);
      lz = (rng() - 0.5) * spec.radius * 0.18;
    } else if (spec.type === 'lenticular') {
      const theta = rng() * Math.PI * 2;
      const rr = Math.pow(rng(), 0.7);
      lx = Math.cos(theta) * rr * spec.radius;
      ly = Math.sin(theta) * rr * spec.radius * (spec.axisRatio ?? 0.22);
      lz = (rng() - 0.5) * spec.radius * 0.04;
    } else if (spec.type === 'irregular') {
      const clumps = [
        [-0.18, 0.12],
        [0.22, -0.08],
        [0.04, 0.26],
        [-0.28, -0.2],
        [0.3, 0.18],
      ];
      const c = clumps[Math.floor(rng() * clumps.length)];
      lx = (c[0] + (rng() - 0.5) * 0.28) * spec.radius;
      ly = (c[1] + (rng() - 0.5) * 0.28) * spec.radius;
      lz = (rng() - 0.5) * spec.radius * 0.12;
    } else {
      const armIndex = Math.floor(rng() * arms);
      const armBaseAngle = (armIndex / arms) * Math.PI * 2;
      const spread = (rng() - 0.5) * (0.42 + rNorm * 0.45);
      const twist = spec.twist ?? 3.6;
      const theta = armBaseAngle + (Math.log(max001(rNorm)) * twist) / arms + spread;
      const discY = Math.max(0.14, spec.axisRatio ?? 1);
      lx = Math.cos(theta) * rNorm * spec.radius;
      ly = Math.sin(theta) * rNorm * spec.radius * discY;
    }

    tmpVec.set(lx, ly, lz).applyQuaternion(quat).add(center);

    const idx3 = cursor * 3;
    starPositions[idx3] = tmpVec.x;
    starPositions[idx3 + 1] = tmpVec.y;
    starPositions[idx3 + 2] = tmpVec.z;
    starSizes[cursor] = (1.0 + rng() * 1.7) * (1.1 - rNorm * 0.35);

    const c = rNorm < 0.25
      ? coreCol.clone().lerp(armCol, rNorm / 0.25)
      : armCol.clone().lerp(outerCol, (rNorm - 0.25) / 0.75);
    const boost = 0.55 + rng() * 0.55;
    starColors[idx3] = c.r * boost;
    starColors[idx3 + 1] = c.g * boost;
    starColors[idx3 + 2] = c.b * boost;
    cursor++;
  }
  return cursor;
}

export class SpiralGalaxies {
  constructor(scene, seed = 108) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.materials = [];
    this.lookTargets = [];
    this.sharedPlane = new THREE.PlaneGeometry(2, 2);

    const rng = mulberry32(seed);
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const glowTex = createRadialGlowTexture(2.3);

    const clusterSpecs = this._buildClusterSpecs(rng);
    const allSpecs = [...LARGE_GALAXIES, ...clusterSpecs];
    this.baseOpacities = allSpecs.map((spec) => spec.opacity);

    const totalStars = allSpecs.reduce((acc, g) => acc + (g.starCount ?? 0), 0);
    const starPositions = new Float32Array(totalStars * 3);
    const starSizes = new Float32Array(totalStars);
    const starColors = new Float32Array(totalStars * 3);
    let starCursor = 0;

    for (const spec of allSpecs) {
      const mat = makeDiscMaterial(spec, noiseTex);
      this.materials.push(mat);

      const dir = spec.dir.clone
        ? spec.dir.clone().normalize()
        : new THREE.Vector3(spec.dir[0], spec.dir[1], spec.dir[2]).normalize();
      const center = dir.multiplyScalar(spec.distance);
      // Cartão voltado à origem: a silhueta fica legível; o shader desenha perfil, braços e bojo.
      const facing = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        center.clone().negate().normalize(),
      );
      const edgeOn = (spec.axisRatio ?? 0.75) <= 0.24;
      const tilt = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(edgeOn ? spec.tiltX * 0.42 : spec.tiltX * 0.28, spec.tiltY * 0.18, spec.tiltZ, 'XYZ'),
      );
      const quat = facing.multiply(tilt);

      const mesh = new THREE.Mesh(this.sharedPlane, mat);
      mesh.position.copy(center);
      mesh.quaternion.copy(quat);
      mesh.scale.setScalar(spec.radius);
      mesh.frustumCulled = true;
      mesh.userData.galaxyId = spec.id;
      mesh.userData.baseScale = spec.radius;
      this.group.add(mesh);

      if (spec.type === 'spiral' || spec.type === 'lenticular') {
        const bulgeSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color: new THREE.Color(spec.coreColor).multiplyScalar(0.85),
            transparent: true,
            opacity: spec.opacity * 0.12,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false,
          }),
        );
        bulgeSprite.position.copy(center);
        bulgeSprite.scale.setScalar(spec.radius * 0.16);
        this.group.add(bulgeSprite);
      }

      this.lookTargets.push({
        id: spec.id,
        type: spec.type,
        dir: center.clone().normalize().toArray(),
      });

      starCursor = placeStars(
        spec,
        center,
        quat,
        rng,
        starPositions,
        starSizes,
        starColors,
        starCursor,
      );
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.computeBoundingSphere();

    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: glowTex },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, RENDER.maxPixelRatio) },
      },
      vertexShader: KNOT_VERTEX,
      fragmentShader: KNOT_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.starPoints);
    scene.add(this.group);

    this._parallaxOffset = new THREE.Vector3();
    this._onResize = () => {
      this.starMat.uniforms.uPixelRatio.value = Math.min(
        window.devicePixelRatio,
        RENDER.maxPixelRatio,
      );
    };
    window.addEventListener('resize', this._onResize);
  }

  _buildClusterSpecs(rng) {
    const clusterDir = new THREE.Vector3(...GALAXY_CLUSTER.dir).normalize();
    const tangent = new THREE.Vector3(0, 1, 0).cross(clusterDir);
    if (tangent.lengthSq() < 0.001) tangent.set(1, 0, 0);
    tangent.normalize();
    const bitangent = clusterDir.clone().cross(tangent).normalize();
    const specs = [];

    const GOLDEN_ANGLE = 2.39996323;
    const baseAngle = rng() * Math.PI * 2;
    GALAXY_CLUSTER.members.forEach((member, i) => {
      const ang = baseAngle + i * GOLDEN_ANGLE + (rng() - 0.5) * 0.24;
      const rad = member.radial * GALAXY_CLUSTER.spread;
      const offset = tangent.clone().multiplyScalar(Math.cos(ang) * rad)
        .add(bitangent.clone().multiplyScalar(Math.sin(ang) * rad));
      const pos = clusterDir.clone().multiplyScalar(GALAXY_CLUSTER.distance).add(offset);
      specs.push({
        id: `${GALAXY_CLUSTER.id}-${i}`,
        type: member.type,
        dir: pos.clone().normalize(),
        distance: pos.length(),
        radius: member.radius,
        axisRatio: member.axisRatio,
        tiltX: rng() * Math.PI,
        tiltY: rng() * Math.PI,
        tiltZ: rng() * Math.PI,
        coreColor: member.coreColor,
        armColor: member.armColor,
        outerColor: member.outerColor,
        opacity: member.opacity,
        starCount: member.type === 'spiral' ? 36 : 18,
        dust: member.dust ?? (member.type === 'lenticular' ? 0.6 : 0.25),
        bar: member.bar ?? 0,
        arms: member.arms ?? 2,
        twist: member.twist ?? 3.5,
        seed: rng(),
      });
    });

    this.clusterLookDir = clusterDir.toArray();
    return specs;
  }

  setCaptureBoost(id, factor = 1.85) {
    const prefix = typeof id === 'string' && id.endsWith('*') ? id.slice(0, -1) : null;
    this.group.children.forEach((child) => {
      if (!child.userData?.galaxyId) return;
      const match = prefix
        ? child.userData.galaxyId.startsWith(prefix)
        : child.userData.galaxyId === id;
      const boost = match ? factor : 1;
      child.scale.setScalar(child.userData.baseScale * boost);
      if (child.material?.uniforms?.uOpacity) {
        const base = this.baseOpacities[this.materials.indexOf(child.material)];
        if (base != null) child.material.uniforms.uOpacity.value = match ? Math.min(0.92, base * 1.25) : base;
      }
    });
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    for (const m of this.materials) {
      m.uniforms.uNoise.value = tex;
    }
  }

  setVeil(veil) {
    const field = getSkyProfile(veil).galaxyField;
    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].uniforms.uOpacity.value = this.baseOpacities[i] * (0.72 + field * 0.28);
    }
  }

  update(cameraPosition, elapsed) {
    const maxShift = 95;
    this._parallaxOffset.set(
      -Math.tanh(cameraPosition.x * 0.00022) * maxShift,
      -Math.tanh(cameraPosition.y * 0.00022) * (maxShift * 0.6),
      -Math.tanh(cameraPosition.z * 0.00022) * maxShift,
    );
    this.group.position.copy(cameraPosition).add(this._parallaxOffset);

    for (const m of this.materials) {
      m.uniforms.uTime.value = elapsed;
    }
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.sharedPlane.dispose();
    this.materials.forEach((m) => m.dispose());
    this.group.children.forEach((c) => {
      if (c.isSprite && c.material) c.material.dispose();
    });
    this.starPoints.geometry.dispose();
    this.starMat.dispose();
    this.scene.remove(this.group);
  }
}

function max001(v) {
  return v < 0.001 ? 0.001 : v;
}
