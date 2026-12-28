import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';
import { getSkyProfile } from '../data/skyProfiles.js';

// Galáxias espirais intergalácticas no fundo profundo (4 variações de cor,
// inclinação, braços e escala), combinando shader espiral logarítmico leve
// com estrelas embutidas num único BufferGeometry e paralaxe sutil por setor.

const DISC_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISC_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uCoreColor;
  uniform vec3 uArmColor;
  uniform vec3 uOuterColor;
  uniform float uArms;
  uniform float uTwist;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float theta = atan(p.y, p.x) - uTime * 0.003;

    // Bulbo galáctico central quente e concentrado
    float bulge = exp(-r * 6.2);

    // Ondas de densidade em espiral logarítmica + perturbação FBM orgânica
    float logR = log(max(0.035, r));
    vec2 nUv1 = p * 0.42 + 0.5;
    vec2 nUv2 = vec2(fract(theta / 6.2831853 + r * 0.6), r * 0.85);
    float fbmA = texture2D(uNoise, nUv1).r;
    float fbmB = texture2D(uNoise, nUv2).g;

    float phase = theta * uArms - logR * uTwist + (fbmA - 0.5) * 2.1;
    float armWave = pow(max(0.0001, 0.5 + 0.5 * cos(phase)), 2.6);
    // Segundo harmônico sutil para ramificações secundárias
    float spurWave = pow(max(0.0001, 0.5 + 0.5 * cos(phase * 2.0 + 1.1)), 3.4) * 0.35;

    // Faixas de poeira escura sutil acompanhando a borda interna dos braços
    float dustLane = smoothstep(0.25, 0.78, fbmB) * (0.7 + 0.3 * sin(phase - 0.8));

    float discEnvelope = smoothstep(0.02, 0.18, r) * pow(max(0.0001, 1.0 - r), 1.55);
    float armDensity = (armWave + spurWave) * discEnvelope * (0.45 + 0.75 * dustLane);

    vec3 armCol = mix(uArmColor, uOuterColor, smoothstep(0.2, 0.88, r));
    vec3 col = armCol * armDensity * 1.15 + uCoreColor * bulge * 1.55;

    // Halo difuso suave unindo os braços
    float softHalo = exp(-r * 3.1) * 0.22 * (0.65 + 0.35 * fbmA);
    col += mix(uCoreColor, uArmColor, 0.6) * softHalo;

    float alpha = clamp((bulge * 0.95 + armDensity * 0.85 + softHalo) * uOpacity, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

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
    gl_FragColor = vec4(vColor, tex.a * 0.78);
  }
`;

const GALAXY_SPECS = [
  {
    // 1. Espiral grand-design Âmbar -> Safira
    dir: new THREE.Vector3(-0.62, 0.38, -0.68),
    distance: 840,
    radius: 145,
    arms: 2.0,
    twist: 4.3,
    tiltX: 0.98,
    tiltY: 0.42,
    tiltZ: -0.35,
    coreColor: '#ffe3b3',
    armColor: '#6da6ff',
    outerColor: '#6f52c9',
    opacity: 0.62,
    starCount: 280,
  },
  {
    // 2. Espiral quase de perfil (edge-on) Ciano-Pérola
    dir: new THREE.Vector3(0.78, -0.24, -0.58),
    distance: 900,
    radius: 130,
    arms: 2.0,
    twist: 3.8,
    tiltX: 1.34,
    tiltY: -0.55,
    tiltZ: 0.62,
    coreColor: '#fff0d6',
    armColor: '#5bc4e0',
    outerColor: '#3c68b8',
    opacity: 0.56,
    starCount: 210,
  },
  {
    // 3. Espiral multi-braços Violeta Profundo -> Prata Azulada
    dir: new THREE.Vector3(0.22, 0.66, 0.72),
    distance: 880,
    radius: 115,
    arms: 3.0,
    twist: 4.8,
    tiltX: 0.72,
    tiltY: 1.05,
    tiltZ: 0.25,
    coreColor: '#f0dcff',
    armColor: '#9b7bff',
    outerColor: '#4868bd',
    opacity: 0.5,
    starCount: 220,
  },
  {
    // 4. Galáxia distante compacta Ouro Pálido -> Índigo
    dir: new THREE.Vector3(-0.44, -0.58, 0.68),
    distance: 940,
    radius: 92,
    arms: 2.0,
    twist: 3.4,
    tiltX: 1.08,
    tiltY: -0.88,
    tiltZ: -0.5,
    coreColor: '#ffd4a6',
    armColor: '#7b9ee0',
    outerColor: '#56479e',
    opacity: 0.46,
    starCount: 170,
  },
];

export class SpiralGalaxies {
  constructor(scene, seed = 108) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.materials = [];
    this.baseOpacities = GALAXY_SPECS.map((spec) => spec.opacity);
    this.sharedPlane = new THREE.PlaneGeometry(2, 2);

    const rng = mulberry32(seed);
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const glowTex = createRadialGlowTexture(2.3);

    const totalStars = GALAXY_SPECS.reduce((acc, g) => acc + g.starCount, 0);
    const starPositions = new Float32Array(totalStars * 3);
    const starSizes = new Float32Array(totalStars);
    const starColors = new Float32Array(totalStars * 3);
    let starCursor = 0;

    const tmpVec = new THREE.Vector3();

    for (const spec of GALAXY_SPECS) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uNoise: { value: noiseTex },
          uCoreColor: { value: new THREE.Color(spec.coreColor) },
          uArmColor: { value: new THREE.Color(spec.armColor) },
          uOuterColor: { value: new THREE.Color(spec.outerColor) },
          uArms: { value: spec.arms },
          uTwist: { value: spec.twist },
          uOpacity: { value: spec.opacity },
          uTime: { value: 0 },
        },
        vertexShader: DISC_VERTEX,
        fragmentShader: DISC_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      this.materials.push(mat);

      const center = spec.dir.clone().normalize().multiplyScalar(spec.distance);
      const euler = new THREE.Euler(spec.tiltX, spec.tiltY, spec.tiltZ, 'XYZ');
      const quat = new THREE.Quaternion().setFromEuler(euler);

      const mesh = new THREE.Mesh(this.sharedPlane, mat);
      mesh.position.copy(center);
      mesh.quaternion.copy(quat);
      mesh.scale.setScalar(spec.radius);
      mesh.frustumCulled = true;
      this.group.add(mesh);

      // Núcleo luminoso suave para dar tridimensionalidade mesmo em galáxias inclinadas
      const bulgeSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: new THREE.Color(spec.coreColor).multiplyScalar(1.15),
          transparent: true,
          opacity: spec.opacity * 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      bulgeSprite.position.copy(center);
      bulgeSprite.scale.setScalar(spec.radius * 0.42);
      this.group.add(bulgeSprite);

      // Estrelas e regiões H-II ao longo dos braços espirais (acumuladas num único draw call)
      const coreCol = new THREE.Color(spec.coreColor);
      const armCol = new THREE.Color(spec.armColor);
      const outerCol = new THREE.Color(spec.outerColor);

      for (let i = 0; i < spec.starCount; i++) {
        const u = Math.pow(rng(), 1.35);
        const rNorm = 0.04 + u * 0.88;
        const armIndex = Math.floor(rng() * spec.arms);
        const armBaseAngle = (armIndex / spec.arms) * Math.PI * 2;
        const spread = (rng() - 0.5) * (0.42 + rNorm * 0.45);
        const theta = armBaseAngle + (Math.log(max001(rNorm)) * spec.twist) / spec.arms + spread;

        const lx = Math.cos(theta) * rNorm * spec.radius;
        const ly = Math.sin(theta) * rNorm * spec.radius;
        const lz = (rng() - 0.5) * spec.radius * 0.055 * (1.2 - rNorm);

        tmpVec.set(lx, ly, lz).applyQuaternion(quat).add(center);

        const idx3 = starCursor * 3;
        starPositions[idx3] = tmpVec.x;
        starPositions[idx3 + 1] = tmpVec.y;
        starPositions[idx3 + 2] = tmpVec.z;

        starSizes[starCursor] = (1.1 + rng() * 1.9) * (1.1 - rNorm * 0.35);

        const c = rNorm < 0.25
          ? coreCol.clone().lerp(armCol, rNorm / 0.25)
          : armCol.clone().lerp(outerCol, (rNorm - 0.25) / 0.75);
        const boost = 0.65 + rng() * 0.65;
        starColors[idx3] = c.r * boost;
        starColors[idx3 + 1] = c.g * boost;
        starColors[idx3 + 2] = c.b * boost;

        starCursor++;
      }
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
    // Paralaxe intergaláctica sutil e limitada: desloca suavemente o domo conforme o
    // jogador atravessa milhares de unidades pelos setores, sem nunca sair do far plane.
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
