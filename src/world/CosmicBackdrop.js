import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { getSkyProfile, notableSkyBudget } from '../data/skyProfiles.js';
import { RENDER } from '../constants.js';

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

    this.galaxyPoints = this._buildGalaxyField(glow);
    this.galaxyPoints.material.uniforms.uFade.value = 0.55 + this.profile.galaxyField * 0.35;
    this.group.add(this.galaxyPoints);

    this.globularPoints = this._buildGlobulars(glow);
    this.group.add(this.globularPoints);

    this.nebulaSprites = this._buildBackgroundNebulae();
    for (const sprite of this.nebulaSprites) this.group.add(sprite);

    scene.add(this.group);

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      this.galaxyPoints.material.uniforms.uPixelRatio.value = pr;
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

  _buildGalaxyField(glow) {
    const count = this.budget.backgroundGalaxies;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const palette = ['#c9d8ff', '#ffe6c4', '#d7c4ff', '#b8e4ff'];
    for (let i = 0; i < count; i++) {
      const p = randomOnSphere(this.rng, SKY_RADIUS * (0.86 + this.rng() * 0.1));
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      sizes[i] = 16 + this.rng() * 22;
      const c = new THREE.Color(palette[Math.floor(this.rng() * palette.length)]);
      const boost = 0.35 + this.rng() * 0.4;
      colors[i * 3] = c.r * boost;
      colors[i * 3 + 1] = c.g * boost;
      colors[i * 3 + 2] = c.b * boost;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return new THREE.Points(geo, this._pointMaterial(glow));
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
      const center = randomOnSphere(this.rng, SKY_RADIUS * 0.8);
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
      sprite.position.copy(randomOnSphere(this.rng, SKY_RADIUS * 0.74));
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
    this.galaxyPoints.material.uniforms.uFade.value = 0.55 + this.profile.galaxyField * 0.35;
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
    this.galaxyPoints.geometry.dispose();
    this.galaxyPoints.material.dispose();
    this.globularPoints.geometry.dispose();
    this.globularPoints.material.dispose();
    for (const sprite of this.nebulaSprites) sprite.material.dispose();
    this.scene.remove(this.group);
  }
}
