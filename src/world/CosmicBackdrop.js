import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { getSkyProfile, notableSkyBudget } from '../data/skyProfiles.js';
import { RENDER } from '../constants.js';
import { DISTANT_FIELD, GALAXY_TYPE, distantGalaxyCount } from '../data/galaxyCatalog.js';
import {
  GALAXY_DISC_FRAGMENT_INSTANCED,
  GALAXY_DISC_VERTEX_INSTANCED,
} from './galaxyShaders.js';

const SKY_RADIUS = 980;

const MILKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MILKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uOpacity;
  uniform vec3 uTint;
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    float band = exp(-pow(abs(dir.y * 0.82 + dir.x * 0.18), 2.0) * 8.5);
    vec3 w = abs(dir);
    w /= max(0.0001, w.x + w.y + w.z);
    float n =
      texture2D(uNoise, dir.yz * 0.55 + 0.5).r * w.x +
      texture2D(uNoise, dir.xz * 0.55 + 0.5).r * w.y +
      texture2D(uNoise, dir.xy * 0.55 + 0.5).r * w.z;
    float dustSample =
      texture2D(uNoise, dir.yz * 0.95 + 0.17).g * w.x +
      texture2D(uNoise, dir.xz * 0.95 + 0.17).g * w.y +
      texture2D(uNoise, dir.xy * 0.95 + 0.17).g * w.z;
    float dust = smoothstep(0.46, 0.9, dustSample);
    float glow = band * (0.35 + 0.65 * n) * (1.0 - dust * 0.58);
    float alpha = glow * uOpacity;
    if (alpha < 0.0015) discard;
    gl_FragColor = vec4(uTint * (0.55 + glow * 0.7), alpha);
  }
`;

function randomOnSphere(rng, radius) {
  const v = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1);
  if (v.lengthSq() < 0.0001) v.set(0, 1, 0);
  return v.normalize().multiplyScalar(radius);
}

// Espiral de Fibonacci com desvio orgânico para cobrir os 360° sem acúmulos nem zonas vazias.
function fibonacciOnSphere(index, count, rng, radius, jitter = 0.24, phase = 0) {
  const golden = 2.39996323;
  const y = 1 - ((index + 0.5) / Math.max(1, count)) * 2;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = phase + index * golden;
  const dir = new THREE.Vector3(Math.cos(theta) * ring, y, Math.sin(theta) * ring);
  dir.x += (rng() - 0.5) * jitter;
  dir.y += (rng() - 0.5) * jitter;
  dir.z += (rng() - 0.5) * jitter;
  if (dir.lengthSq() < 1e-4) return randomOnSphere(rng, radius);
  return dir.normalize().multiplyScalar(radius);
}

export class CosmicBackdrop {
  constructor(scene, seed = 77) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.rng = mulberry32(seed);
    this.profile = getSkyProfile(1);
    this.budget = notableSkyBudget(this.profile);

    const noise = createFbmNoiseTexture(256);
    const glow = createRadialGlowTexture(2.1);

    this.milkyMat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: { value: noise },
        uOpacity: { value: this.profile.milkyWay * 0.22 },
        uTint: { value: new THREE.Color('#9bb4d8') },
      },
      vertexShader: MILKY_VERTEX,
      fragmentShader: MILKY_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.milkyWay = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 32), this.milkyMat);
    this.group.add(this.milkyWay);

    this.galaxyField = this._buildGalaxyField(noise);
    this.galaxyField.material.uniforms.uOpacity.value = 0.58 + this.profile.galaxyField * 0.24;
    this.group.add(this.galaxyField);

    this.globularPoints = this._buildGlobulars(glow);
    this.group.add(this.globularPoints);

    this.nebulaSprites = this._buildBackgroundNebulae();
    for (const sprite of this.nebulaSprites) this.group.add(sprite);

    scene.add(this.group);

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      this.globularPoints.material.uniforms.uPixelRatio.value = pr;
    };
    window.addEventListener('resize', this._onResize);
  }

  _pointMaterial(map) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio) },
        uFade: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute vec3 aColor;
        uniform float uPixelRatio;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (280.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uFade;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vColor, tex.a * uFade);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  }

  _pickDistantType() {
    const w = DISTANT_FIELD.typeWeights;
    let r = this.rng();
    if ((r -= w.elliptical) <= 0) return GALAXY_TYPE.elliptical;
    if ((r -= w.lenticular) <= 0) return GALAXY_TYPE.lenticular;
    if ((r -= w.irregular) <= 0) return GALAXY_TYPE.irregular;
    return GALAXY_TYPE.spiral;
  }

  _distantPalette(type) {
    if (type === GALAXY_TYPE.elliptical) {
      const warm = this.rng();
      if (warm < 0.34) return ['#ffe4c4', '#d8b090', '#9a7058'];
      if (warm < 0.67) return ['#fff0dc', '#e0c8a4', '#a88868'];
      return ['#ffd2b4', '#d09878', '#8a5850'];
    }
    if (type === GALAXY_TYPE.lenticular) {
      return ['#fff1d8', '#d4c4a4', '#8a7a64'];
    }
    if (type === GALAXY_TYPE.irregular) {
      return ['#d4eaff', '#6aaddc', '#3d6498'];
    }
    const cool = this.rng();
    if (cool < 0.5) return ['#ffe3b8', '#7eaff8', '#5a62b8'];
    return ['#f0dcff', '#9b86ee', '#4a64b0'];
  }

  _buildGalaxyField(noise) {
    const count = distantGalaxyCount(this.profile.galaxyField);
    const geo = new THREE.PlaneGeometry(2, 2);
    const morph = new Float32Array(count * 4);
    const core = new Float32Array(count * 3);
    const arm = new Float32Array(count * 3);
    const outer = new Float32Array(count * 3);
    const shape = new Float32Array(count * 4);
    const opacity = new Float32Array(count);
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const towardOrigin = new THREE.Vector3();
    const faceZ = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i < count; i++) {
      const type = this._pickDistantType();
      const p = fibonacciOnSphere(
        i,
        count,
        this.rng,
        SKY_RADIUS * (0.9 + this.rng() * 0.07),
        0.24,
        0.4,
      );
      dummy.position.copy(p);
      towardOrigin.copy(p).negate().normalize();
      dummy.quaternion.setFromUnitVectors(faceZ, towardOrigin);
      dummy.rotateZ(this.rng() * Math.PI * 2);
      const size = DISTANT_FIELD.sizeMin + this.rng() * (DISTANT_FIELD.sizeMax - DISTANT_FIELD.sizeMin);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();

      let axis = 0.55 + this.rng() * 0.4;
      let arms = 2;
      let twist = 2.4 + this.rng() * 2.4;
      let bar = 0;
      let dust = 0.25 + this.rng() * 0.35;
      if (type === GALAXY_TYPE.elliptical) {
        axis = 0.42 + this.rng() * 0.52;
      } else if (type === GALAXY_TYPE.lenticular) {
        axis = this.rng() < 0.45 ? 0.16 + this.rng() * 0.1 : 0.28 + this.rng() * 0.2;
        dust = 0.45 + this.rng() * 0.5;
      } else if (type === GALAXY_TYPE.spiral) {
        bar = this.rng() < 0.38 ? 0.7 + this.rng() * 0.3 : 0;
        arms = this.rng() < 0.22 ? 3 : 2;
        if (this.rng() < 0.28) axis = 0.16 + this.rng() * 0.1;
      }

      morph[i * 4] = type;
      morph[i * 4 + 1] = axis;
      morph[i * 4 + 2] = arms;
      morph[i * 4 + 3] = twist;
      shape[i * 4] = this.rng() * Math.PI * 2;
      shape[i * 4 + 1] = bar;
      shape[i * 4 + 2] = dust;
      shape[i * 4 + 3] = this.rng();
      opacity[i] = 0.48 + this.rng() * 0.36;

      const pal = this._distantPalette(type);
      tmpColor.set(pal[0]);
      core[i * 3] = tmpColor.r;
      core[i * 3 + 1] = tmpColor.g;
      core[i * 3 + 2] = tmpColor.b;
      tmpColor.set(pal[1]);
      arm[i * 3] = tmpColor.r;
      arm[i * 3 + 1] = tmpColor.g;
      arm[i * 3 + 2] = tmpColor.b;
      tmpColor.set(pal[2]);
      outer[i * 3] = tmpColor.r;
      outer[i * 3 + 1] = tmpColor.g;
      outer[i * 3 + 2] = tmpColor.b;

      if (i === 0) this._galaxyDummy = dummy;
      this._galaxyMatrices = this._galaxyMatrices || [];
      this._galaxyMatrices[i] = dummy.matrix.clone();
    }

    geo.setAttribute('aMorph', new THREE.InstancedBufferAttribute(morph, 4));
    geo.setAttribute('aCore', new THREE.InstancedBufferAttribute(core, 3));
    geo.setAttribute('aArm', new THREE.InstancedBufferAttribute(arm, 3));
    geo.setAttribute('aOuter', new THREE.InstancedBufferAttribute(outer, 3));
    geo.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 4));
    geo.setAttribute('aOpacity', new THREE.InstancedBufferAttribute(opacity, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: { value: noise },
        uOpacity: { value: 0.5 },
      },
      vertexShader: GALAXY_DISC_VERTEX_INSTANCED,
      fragmentShader: GALAXY_DISC_FRAGMENT_INSTANCED,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, this._galaxyMatrices[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    this._galaxyMatrices = null;
    this._galaxyDummy = null;
    return mesh;
  }

  _buildGlobulars(glow) {
    const clusters = this.budget.globularClusters;
    const per = 28;
    const count = clusters * per;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    let cursor = 0;
    for (let c = 0; c < clusters; c++) {
      const center = fibonacciOnSphere(c, clusters, this.rng, SKY_RADIUS * 0.8, 0.28, 1.3);
      for (let i = 0; i < per; i++) {
        const jitter = new THREE.Vector3(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5)
          .multiplyScalar(18 + this.rng() * 16);
        const p = center.clone().add(jitter);
        positions[cursor * 3] = p.x;
        positions[cursor * 3 + 1] = p.y;
        positions[cursor * 3 + 2] = p.z;
        sizes[cursor] = 7 + this.rng() * 9;
        colors[cursor * 3] = 0.85;
        colors[cursor * 3 + 1] = 0.8;
        colors[cursor * 3 + 2] = 0.62;
        cursor++;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return new THREE.Points(geo, this._pointMaterial(glow));
  }

  _buildBackgroundNebulae() {
    const sprites = [];
    for (let i = 0; i < this.budget.backgroundNebulae; i++) {
      const mat = new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2.4),
        color: new THREE.Color(this.profile.nebula[i % this.profile.nebula.length]),
        transparent: true,
        opacity: 0.07 + this.rng() * 0.05,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      mat.customProgramCacheKey = () => 'bg-nebula-edge-fade';
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 nebulaP = vMapUv * 2.0 - 1.0;
          float nebulaEdge = smoothstep(1.02, 0.5, length(nebulaP));
          diffuseColor.a *= nebulaEdge;`,
        );
      };
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(
        fibonacciOnSphere(i, this.budget.backgroundNebulae, this.rng, SKY_RADIUS * 0.74, 0.25, 2.1),
      );
      const scale = 160 + this.rng() * 180;
      sprite.scale.set(scale, scale * (0.55 + this.rng() * 0.4), 1);
      sprites.push(sprite);
    }
    return sprites;
  }

  setVeil(veil) {
    this.profile = getSkyProfile(veil);
    this.milkyMat.uniforms.uOpacity.value = this.profile.milkyWay * 0.22;
    const tint = new THREE.Color(this.profile.nebula[0]).lerp(new THREE.Color('#c5d4ee'), 0.45);
    this.milkyMat.uniforms.uTint.value.copy(tint);
    this.galaxyField.material.uniforms.uOpacity.value = 0.58 + this.profile.galaxyField * 0.24;
    for (let i = 0; i < this.nebulaSprites.length; i++) {
      const sprite = this.nebulaSprites[i];
      sprite.material.color.set(this.profile.nebula[i % this.profile.nebula.length]);
      sprite.material.opacity = 0.06 + this.profile.nebulaOpacity * 0.18;
    }
  }

  update(cameraPosition) {
    this.group.position.copy(cameraPosition);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.milkyWay.geometry.dispose();
    this.milkyMat.dispose();
    this.galaxyField.geometry.dispose();
    this.galaxyField.material.dispose();
    this.globularPoints.geometry.dispose();
    this.globularPoints.material.dispose();
    for (const sprite of this.nebulaSprites) sprite.material.dispose();
    this.scene.remove(this.group);
  }
}
