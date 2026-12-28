import * as THREE from 'three';
import { createFbmNoiseTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';

// Pilares da Criação procedurais, inspirados na foto JWST NIRCam:
// três colunas diagonais de poeira translúcida (âmbar/cobre/terracota),
// véu azul-teal atrás e na base, rim ionizado frio e nós carmesim nas pontas.

const PILLAR_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GLSL_ASTRO_NOISE = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
     -0.577350269189626,
      0.024390243902439
    );
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm5(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * (0.5 + 0.5 * snoise(p));
      p = rot * p * 2.03 + vec2(13.7, 8.4);
      a *= 0.52;
    }
    return v;
  }

  float billow(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    mat2 rot = mat2(0.86, 0.51, -0.51, 0.86);
    for (int i = 0; i < 4; i++) {
      v += a * abs(snoise(p));
      p = rot * p * 2.07 + vec2(5.1, 9.8);
      a *= 0.5;
    }
    return v;
  }
`;

const GLSL_JWST_STRUCTURE = /* glsl */ `
  float smax(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(a, b, h) + k * h * (1.0 - h);
  }

  float softColumn(
    vec2 p,
    vec2 basePos,
    vec2 tipPos,
    float wBase,
    float wTip,
    float curve,
    float seed
  ) {
    vec2 axis = tipPos - basePos;
    float len2 = max(0.0001, dot(axis, axis));
    float t = clamp(dot(p - basePos, axis) / len2, 0.0, 1.0);
    vec2 dir = normalize(axis);
    vec2 perp = vec2(-dir.y, dir.x);

    float bend = sin(t * 3.14159265) * curve
               + sin(t * 5.4 + seed) * 0.018
               + sin(t * 9.2 - seed * 1.7) * 0.008;
    vec2 spine = mix(basePos, tipPos, t) + perp * bend;
    vec2 delta = p - spine;
    float along = abs(dot(delta, dir));
    float across = dot(delta, perp);

    float swell = 1.0 + 0.16 * sin(t * 7.4 + seed) + 0.08 * sin(t * 13.0 - seed);
    float width = mix(wBase, wTip, pow(t, 0.72)) * swell;
    float head = 1.0 + 0.22 * exp(-pow((t - 0.92) / 0.08, 2.0));
    width *= head;

    float dist = length(vec2(along * 0.18, across));
    float body = width - dist;
    float cap = width * 0.92 - length(p - tipPos);
    float root = width * 1.05 - length(p - basePos);
    return max(body, max(cap * 0.72, root * 0.55));
  }

  float evalMacroPillars(vec2 p, float zScale, vec2 zOff, float seed) {
    vec2 q = p + zOff;

    float baseCloud = 0.15 - length((q - vec2(-0.30, -0.68)) * vec2(0.92, 1.35));
    baseCloud = max(baseCloud, 0.10 - length((q - vec2(0.02, -0.74)) * vec2(1.2, 1.5)));
    baseCloud -= smoothstep(-0.28, 0.18, q.y) * 0.22;

    float col1 = softColumn(
      q,
      vec2(-0.42, -0.46),
      vec2(-0.14, 0.78),
      0.146 * zScale,
      0.066 * zScale,
      -0.048,
      1.4 + seed
    );
    float col1Shoulder = softColumn(
      q,
      vec2(-0.54, -0.40),
      vec2(-0.36, 0.06),
      0.078 * zScale,
      0.036 * zScale,
      0.022,
      2.6
    );

    float col2 = softColumn(
      q,
      vec2(-0.02, -0.50),
      vec2(0.30, 0.42),
      0.098 * zScale,
      0.044 * zScale,
      0.036,
      4.8 + seed * 0.4
    );

    float col3 = softColumn(
      q,
      vec2(0.18, -0.60),
      vec2(0.54, -0.04),
      0.082 * zScale,
      0.038 * zScale,
      -0.022,
      7.1 + seed * 0.3
    );

    float columns = smax(smax(col1, col1Shoulder, 0.038), smax(col2, col3, 0.028), 0.032);
    return smax(columns, baseCloud, 0.07);
  }
`;

const DEEP_HAZE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uDeepNavy;
  uniform vec3 uSteelBlue;
  uniform vec3 uSoftTeal;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  ${GLSL_ASTRO_NOISE}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p * vec2(0.86, 0.90));
    float vignette = pow(smoothstep(1.05, 0.16, r), 1.35);
    if (vignette <= 0.002) discard;

    vec2 drift = vec2(uTime * 0.0010, -uTime * 0.0014);
    float n1 = fbm5(p * 1.7 + uSeed + drift);
    float n2 = fbm5(p * 3.1 - drift * 1.2 + uSeed * 1.8);
    float cloud = smoothstep(0.18, 0.82, n1 * 0.64 + n2 * 0.36);

    float lowerVeil = smoothstep(0.55, -0.72, p.y);
    float behindColumns = smoothstep(-0.85, 0.35, p.y + p.x * 0.18);
    vec3 col = mix(uDeepNavy, uSteelBlue, cloud * 0.8);
    col = mix(col, uSoftTeal, clamp(lowerVeil * 0.55 + behindColumns * cloud * 0.45, 0.0, 0.78));

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(8.0, 38.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.05, 0.26, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp(cloud * vignette * uOpacity * nearFade * grazingFade, 0.0, 0.58);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const DUST_PILLARS_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime;
  uniform float uSliceDepth;
  uniform float uSliceSeed;
  uniform float uOpacity;
  uniform vec3 uCoreAmber;
  uniform vec3 uCopperColor;
  uniform vec3 uTerracotta;
  uniform vec3 uGoldColor;
  uniform vec3 uIonCyanColor;
  uniform vec3 uTealVeil;
  uniform vec3 uCrimsonEmbed;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  ${GLSL_ASTRO_NOISE}
  ${GLSL_JWST_STRUCTURE}

  float evalSoftDensity(
    vec2 p,
    float zScale,
    vec2 zOff,
    vec2 drift,
    vec2 seedOff,
    out float outBillow,
    out float outFlow
  ) {
    vec2 warp = vec2(
      fbm5(p * 2.15 + seedOff + drift) - 0.5,
      fbm5(p * 2.15 + seedOff + vec2(3.8, 1.6) - drift) - 0.5
    );
    float clouds = billow(p * 3.4 + warp * 1.15 + seedOff);
    float flow = fbm5(p * 4.6 + warp * 0.9 + seedOff * 1.3);
    outBillow = clouds;
    outFlow = flow;

    vec2 pw = p + warp * (0.10 + 0.024 * abs(uSliceDepth)) + vec2(clouds - 0.42, flow - 0.5) * 0.034;
    float macro = evalMacroPillars(pw, zScale, zOff, uSliceSeed);
    float edge = 1.0 - smoothstep(-0.02, 0.10, macro);
    float interior = smoothstep(0.02, 0.09, macro);
    float sculpt = (clouds - 0.40) * 0.074 * (0.38 + 0.62 * edge)
                 + (flow - 0.48) * 0.038
                 - interior * (0.016 + 0.030 * (1.0 - clouds));
    return macro + sculpt;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float edgeDist = length((p - vec2(-0.06, -0.04)) * vec2(0.82, 0.84));
    float frameMask = pow(smoothstep(1.08, 0.50, edgeDist), 1.18);
    if (frameMask <= 0.001) discard;

    vec2 drift = vec2(uTime * 0.0012, -uTime * 0.0017);
    vec2 seedOff = vec2(uSliceSeed * 3.7, uSliceDepth * 1.8);
    float zScale = 1.0 - 0.22 * uSliceDepth * uSliceDepth;
    vec2 zOff = vec2(uSliceDepth * 0.018, -uSliceDepth * 0.012);

    float clouds, flow;
    float dField = evalSoftDensity(p, zScale, zOff, drift, seedOff, clouds, flow);

    float body = smoothstep(-0.018, 0.042, dField);
    float skirt = smoothstep(-0.08, 0.008, dField) * (1.0 - body) * (0.38 + 0.62 * clouds);
    float alphaShape = clamp(body + skirt * 0.55, 0.0, 1.0) * frameMask;
    if (alphaShape < 0.004) discard;

    float microTex = texture2D(uNoise, vUv * 4.4 + seedOff * 0.11).r;
    float dense = smoothstep(0.008, 0.07, dField);
    float translucency = 1.0 - dense * 0.7;

    vec2 lightDir = normalize(vec2(0.42, 0.90));
    float eps = 0.016;
    float c2, f2;
    float dLit = evalSoftDensity(p + lightDir * eps, zScale, zOff, drift, seedOff, c2, f2);
    float slopeLight = clamp((dField - dLit) / (eps * 1.35), 0.0, 1.4);
    float rimZone = 1.0 - smoothstep(-0.01, 0.085, dField);

    vec3 col = mix(uTerracotta, uCoreAmber, 0.22 + 0.38 * flow);
    col = mix(col, uCopperColor, clamp(dense * 0.68 + clouds * 0.16, 0.0, 0.82));
    col = mix(col * (0.58 + 0.52 * clouds), uGoldColor, clamp(translucency * 0.22 + slopeLight * rimZone * 0.48, 0.0, 0.52));
    col *= 0.70 + 0.38 * clouds;
    col *= 1.0 - dense * 0.22;

    float rim = exp(-pow((dField + 0.002) / 0.022, 2.0)) * (0.22 + 0.78 * slopeLight);
    float upper = smoothstep(-0.28, 0.58, p.y + p.x * 0.12);
    col += uIonCyanColor * clamp(rim * (0.24 + 0.76 * upper), 0.0, 0.70);
    col = mix(col, uTealVeil, clamp(skirt * 0.42 + (1.0 - dense) * rimZone * 0.18, 0.0, 0.40));

    float baseDissolve = smoothstep(-0.98, -0.36, p.y + 0.06 * p.x);
    col = mix(uTealVeil * 0.48, col, 0.14 + 0.86 * baseDissolve);

    float ruby1 = exp(-length(p - vec2(0.30, 0.41)) * 28.0);
    float ruby2 = exp(-length(p - vec2(0.53, -0.04)) * 30.0);
    float ruby3 = exp(-length(p - vec2(-0.13, 0.77)) * 32.0);
    float rubyEdge2 = exp(-length(p - vec2(0.22, 0.28)) * 36.0);
    float rubyEdge3 = exp(-length(p - vec2(0.42, 0.02)) * 38.0);
    col += uCrimsonEmbed * (
      ruby1 * 1.55 + ruby2 * 1.45 + ruby3 * 1.05 + rubyEdge2 * 0.85 + rubyEdge3 * 0.75
    ) * (0.62 + 0.38 * clouds);

    col *= mix(0.90, 1.08, 0.5 - 0.28 * uSliceDepth);
    col *= 0.90 + 0.14 * microTex;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(5.0, 26.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.05, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float optical = mix(0.22, 0.86, dense);
    float finalAlpha = clamp(
      alphaShape * optical * uOpacity * nearFade * grazingFade * mix(0.22, 1.0, baseDissolve),
      0.0,
      0.86
    );
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(col, finalAlpha);
  }
`;

const PHOTOEVAP_WISPS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSliceSeed;
  uniform float uOpacity;
  uniform vec3 uCyanMist;
  uniform vec3 uDeepBlueMist;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  ${GLSL_ASTRO_NOISE}
  ${GLSL_JWST_STRUCTURE}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float edgeDist = length((p - vec2(-0.04, 0.04)) * vec2(0.9, 0.9));
    float frameMask = pow(smoothstep(1.02, 0.48, edgeDist), 1.3);
    if (frameMask <= 0.001) discard;

    vec2 drift = vec2(uTime * 0.0016, -uTime * 0.0024);
    vec2 seedOff = vec2(uSliceSeed * 2.8, uSliceSeed * 1.5);
    vec2 warp = vec2(fbm5(p * 2.8 + seedOff) - 0.5, fbm5(p * 2.8 + seedOff + 3.2) - 0.5);
    vec2 pw = p + warp * 0.09;
    float macro = evalMacroPillars(pw, 1.0, vec2(0.0), uSliceSeed);

    vec2 lightDir = normalize(vec2(0.40, 0.91));
    float eps = 0.024;
    float macroSun = evalMacroPillars(pw + lightDir * eps, 1.0, vec2(0.0), uSliceSeed);
    float sunSide = smoothstep(0.0, 1.0, (macro - macroSun) / eps);

    float stream = billow(vec2(p.x * 5.4 - p.y * 2.6, p.y * 4.2) + warp - drift + seedOff);
    float outside = 1.0 - smoothstep(-0.02, 0.03, macro);
    float shell = exp(-pow((macro + 0.016) / 0.038, 2.0)) * outside;
    float upper = smoothstep(-0.22, 0.52, p.y + p.x * 0.1);
    float wisp = shell * sunSide * upper * smoothstep(0.28, 0.78, stream);

    vec3 col = mix(uDeepBlueMist, uCyanMist, clamp(stream, 0.0, 1.0)) * 0.62;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(5.0, 26.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.05, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp(wisp * frameMask * uOpacity * nearFade * grazingFade, 0.0, 0.26);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const RUBY_PROTOSTAR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uPinColor;
  uniform vec3 uCrimsonColor;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float breath = 0.95 + 0.05 * sin(uTime * 0.7 + uPhase);
    float pin = exp(-r * 28.0);
    float rubyCore = exp(-r * 11.0);
    float glow = pow(max(0.0, 1.0 - r), 3.6) * 0.38;

    vec3 col = uPinColor * pin * 1.1 + uCrimsonColor * (rubyCore * 1.35 + glow);
    col *= breath;
    float alpha = clamp((pin + rubyCore * 0.85 + glow) * breath, 0.0, 1.0);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const FINE_DIFFRACTION_STAR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uStarColor;
  varying vec2 vUv;

  float razorSpike(vec2 p, vec2 dir, float tightness, float decay) {
    float along = abs(dot(p, dir));
    float perp = abs(dot(p, vec2(-dir.y, dir.x)));
    return exp(-perp * tightness) * exp(-pow(along * decay, 0.88));
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float twinkle = 0.95 + 0.05 * sin(uTime * 1.05 + uPhase);
    float pinpoint = exp(-r * 42.0);
    float tightAiry = exp(-r * 14.0) * 0.28;

    float spikes = razorSpike(p, vec2(0.0, 1.0), 165.0, 3.2) * 0.82
                 + razorSpike(p, vec2(0.8660254, 0.5), 165.0, 3.1) * 0.80
                 + razorSpike(p, vec2(0.8660254, -0.5), 165.0, 3.1) * 0.80
                 + razorSpike(p, vec2(1.0, 0.0), 210.0, 4.6) * 0.34;

    float edgeFade = smoothstep(1.0, 0.74, r);
    vec3 whiteHot = vec3(1.0, 0.99, 0.98);
    vec3 col = whiteHot * (pinpoint * 1.55 + spikes * 0.45) + uStarColor * (tightAiry + spikes * 0.72);
    col *= twinkle * edgeFade;

    float alpha = clamp((pinpoint + tightAiry + spikes * 0.85) * edgeFade, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const MICRO_STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vColor = aColor;
    vTwinkle = 0.84 + 0.16 * sin(uTime * 1.1 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(1.0, -mvPos.z)), 1.6, 8.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MICRO_STAR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec2 c = (gl_PointCoord - 0.5) * 2.0;
    float r = length(c);
    if (r > 1.0) discard;
    float core = exp(-r * r * 5.2);
    float pinpoint = exp(-r * r * 18.0) * 0.65;
    gl_FragColor = vec4(vColor * (1.0 + pinpoint) * vTwinkle, core * 0.96);
  }
`;

export const DEFAULT_PILLARS_POSITION = new THREE.Vector3(140, 28, -420);

export class PillarsOfCreation {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.position = (options.position || DEFAULT_PILLARS_POSITION).clone();
    this.scale = options.scale ?? 350;
    this.seed = options.seed ?? 1616;
    this.label = 'Pilares da Criação';
    this.chartColor = '#d89b52';

    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.animatedMaterials = [];
    this.billboards = [];
    this.starMaterials = [];

    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);

    this._buildMonument();

    if (this.scene) {
      this.scene.add(this.object3D);
    }

    this._onResize = () => {
      const pr = Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio);
      for (const sm of this.starMaterials) {
        sm.uniforms.uPixelRatio.value = pr;
      }
    };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', this._onResize);
    }
  }

  _trackGeo(geo) {
    this.ownedGeometries.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this.ownedMaterials.push(mat);
    return mat;
  }

  _createMicroStarLayer(rng, count, bounds, zRange, renderOrder, allowReddened = false) {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const crispPalette = [
      new THREE.Color('#f2f8ff'),
      new THREE.Color('#9cd0ff'),
      new THREE.Color('#ffe1b0'),
      new THREE.Color('#bddcff'),
      ...(allowReddened
        ? [new THREE.Color('#ffa05e'), new THREE.Color('#eb6a38')]
        : []),
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * bounds.x;
      positions[i * 3 + 1] = (rng() - 0.48) * bounds.y;
      positions[i * 3 + 2] = zRange[0] + rng() * (zRange[1] - zRange[0]);
      sizes[i] = 1.25 + Math.pow(rng(), 2.2) * 2.6;
      phases[i] = rng() * Math.PI * 2;

      const baseCol = crispPalette[Math.floor(rng() * crispPalette.length)];
      const lum = 0.72 + Math.pow(rng(), 1.35) * 0.95;
      colors[i * 3] = baseCol.r * lum;
      colors[i * 3 + 1] = baseCol.g * lum;
      colors[i * 3 + 2] = baseCol.b * lum;
    }

    const geo = this._trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const pr =
      typeof window !== 'undefined'
        ? Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio)
        : 1;

    const mat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: pr },
        },
        vertexShader: MICRO_STAR_VERTEX,
        fragmentShader: MICRO_STAR_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.starMaterials.push(mat);

    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = renderOrder;
    return pts;
  }

  _dustUniforms(noiseTex, depthNorm, seed, opacity) {
    return {
      uNoise: { value: noiseTex },
      uTime: { value: 0 },
      uSliceDepth: { value: depthNorm },
      uSliceSeed: { value: seed },
      uOpacity: { value: opacity },
      uCoreAmber: { value: new THREE.Color('#a85c28') },
      uCopperColor: { value: new THREE.Color('#7a3e1e') },
      uTerracotta: { value: new THREE.Color('#4e2618') },
      uGoldColor: { value: new THREE.Color('#d4a04e') },
      uIonCyanColor: { value: new THREE.Color('#7ad8ea') },
      uTealVeil: { value: new THREE.Color('#2a7a8c') },
      uCrimsonEmbed: { value: new THREE.Color('#e42238') },
    };
  }

  _buildMonument() {
    const rng = mulberry32(this.seed);
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const span = this.scale;
    const unitPlane = this._trackGeo(new THREE.PlaneGeometry(1, 1));

    const volumeRoot = new THREE.Group();
    volumeRoot.rotation.set(0.03, -0.14, 0.01);
    this.object3D.add(volumeRoot);

    const backStars = this._createMicroStarLayer(
      rng,
      520,
      { x: span * 1.7, y: span * 1.5 },
      [-span * 0.36, -span * 0.16],
      2,
      true,
    );
    volumeRoot.add(backStars);

    const hazeConfigs = [
      { zNorm: -0.28, scale: 1.52, opacity: 0.62, rotZ: -0.06, seed: 0.31 },
      { zNorm: -0.16, scale: 1.30, opacity: 0.48, rotZ: 0.10, seed: 0.77 },
      { zNorm: -0.08, scale: 1.18, opacity: 0.34, rotZ: -0.12, seed: 1.14 },
    ];
    hazeConfigs.forEach((hc, idx) => {
      const hazeMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: hc.seed },
            uOpacity: { value: hc.opacity },
            uDeepNavy: { value: new THREE.Color('#082033') },
            uSteelBlue: { value: new THREE.Color('#1a4d72') },
            uSoftTeal: { value: new THREE.Color('#2f8a9a') },
          },
          vertexShader: PILLAR_VERTEX,
          fragmentShader: DEEP_HAZE_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      this.animatedMaterials.push(hazeMat);

      const hazeMesh = new THREE.Mesh(unitPlane, hazeMat);
      hazeMesh.position.set(span * 0.01, span * 0.02, hc.zNorm * span);
      hazeMesh.rotation.z = hc.rotZ;
      hazeMesh.scale.set(span * hc.scale, span * hc.scale * 1.04, 1);
      hazeMesh.renderOrder = 4 + idx;
      volumeRoot.add(hazeMesh);
    });

    const sliceConfigs = [
      { zNorm: -0.12, opacity: 0.30, rotY: -0.16, rotX: 0.03, scale: 1.03, seed: 0.13 },
      { zNorm: -0.07, opacity: 0.40, rotY: 0.11, rotX: -0.02, scale: 1.02, seed: 0.29 },
      { zNorm: -0.03, opacity: 0.50, rotY: -0.05, rotX: 0.02, scale: 1.0, seed: 0.47 },
      { zNorm: 0.0, opacity: 0.58, rotY: 0.0, rotX: 0.0, scale: 1.0, seed: 0.63 },
      { zNorm: 0.035, opacity: 0.46, rotY: 0.07, rotX: -0.02, scale: 0.99, seed: 0.79 },
      { zNorm: 0.08, opacity: 0.34, rotY: -0.12, rotX: 0.03, scale: 0.97, seed: 0.93 },
      { zNorm: 0.12, opacity: 0.24, rotY: 0.15, rotX: -0.03, scale: 0.95, seed: 1.09 },
    ];

    sliceConfigs.forEach((cfg, idx) => {
      const depthNorm = cfg.zNorm / 0.12;
      const dustMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: this._dustUniforms(noiseTex, depthNorm, cfg.seed, cfg.opacity),
          vertexShader: PILLAR_VERTEX,
          fragmentShader: DUST_PILLARS_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
          fog: false,
        }),
      );
      this.animatedMaterials.push(dustMat);

      const sliceMesh = new THREE.Mesh(unitPlane, dustMat);
      sliceMesh.position.set(depthNorm * span * 0.012, 0, cfg.zNorm * span);
      sliceMesh.rotation.set(cfg.rotX, cfg.rotY, 0);
      sliceMesh.scale.set(span * cfg.scale, span * cfg.scale * 1.06, 1);
      sliceMesh.renderOrder = 10 + idx;
      volumeRoot.add(sliceMesh);
    });

    [-0.78, 0.78].forEach((ang, idx) => {
      const sideDustMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: this._dustUniforms(noiseTex, idx === 0 ? -0.32 : 0.32, 1.37 + idx * 0.43, 0.36),
          vertexShader: PILLAR_VERTEX,
          fragmentShader: DUST_PILLARS_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
          fog: false,
        }),
      );
      this.animatedMaterials.push(sideDustMat);

      const obliqueMesh = new THREE.Mesh(unitPlane, sideDustMat);
      obliqueMesh.rotation.y = ang;
      obliqueMesh.scale.set(span * 0.7, span * 1.04, 1);
      obliqueMesh.renderOrder = 18 + idx;
      volumeRoot.add(obliqueMesh);
    });

    const wispMat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSliceSeed: { value: 0.63 },
          uOpacity: { value: 0.42 },
          uCyanMist: { value: new THREE.Color('#7fe0f0') },
          uDeepBlueMist: { value: new THREE.Color('#2a6ea0') },
        },
        vertexShader: PILLAR_VERTEX,
        fragmentShader: PHOTOEVAP_WISPS_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.animatedMaterials.push(wispMat);

    const wispMesh = new THREE.Mesh(unitPlane, wispMat);
    wispMesh.position.set(0, 0, span * 0.015);
    wispMesh.scale.set(span, span * 1.06, 1);
    wispMesh.renderOrder = 22;
    volumeRoot.add(wispMesh);

    const rubyProtostars = [
      { x: -0.065, y: 0.385, z: 0.014, size: 0.034, phase: 0.5 },
      { x: 0.150, y: 0.205, z: 0.012, size: 0.046, phase: 2.2 },
      { x: 0.265, y: -0.020, z: -0.012, size: 0.040, phase: 4.1 },
      { x: 0.110, y: 0.140, z: 0.016, size: 0.028, phase: 1.4 },
      { x: 0.210, y: 0.010, z: 0.010, size: 0.026, phase: 3.6 },
    ];

    rubyProtostars.forEach((rk, idx) => {
      const knotMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: rk.phase },
            uPinColor: { value: new THREE.Color('#ff9a86') },
            uCrimsonColor: { value: new THREE.Color('#e21d32') },
          },
          vertexShader: PILLAR_VERTEX,
          fragmentShader: RUBY_PROTOSTAR_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      this.animatedMaterials.push(knotMat);

      const knotMesh = new THREE.Mesh(unitPlane, knotMat);
      knotMesh.position.set(rk.x * span, rk.y * span * 1.06, rk.z * span);
      knotMesh.scale.setScalar(span * rk.size);
      knotMesh.renderOrder = 30 + idx;
      volumeRoot.add(knotMesh);
      this.billboards.push(knotMesh);
    });

    const embeddedAndFrontStars = this._createMicroStarLayer(
      rng,
      460,
      { x: span * 1.48, y: span * 1.36 },
      [-span * 0.12, span * 0.26],
      28,
      true,
    );
    volumeRoot.add(embeddedAndFrontStars);

    const diffractionStars = [
      { x: -0.30, y: 0.34, z: 0.06, size: 0.070, color: '#a8d8ff', phase: 0.3 },
      { x: 0.02, y: 0.28, z: 0.07, size: 0.062, color: '#ffe6c4', phase: 1.7 },
      { x: 0.26, y: 0.22, z: 0.05, size: 0.074, color: '#8cc8ff', phase: 2.9 },
      { x: 0.08, y: 0.04, z: 0.08, size: 0.054, color: '#ffd29e', phase: 4.1 },
      { x: 0.36, y: -0.08, z: 0.06, size: 0.060, color: '#d4ebff', phase: 5.4 },
      { x: -0.40, y: -0.24, z: 0.09, size: 0.052, color: '#ffb980', phase: 3.3 },
      { x: -0.08, y: 0.52, z: 0.04, size: 0.050, color: '#f4fbff', phase: 2.1 },
      { x: 0.18, y: 0.36, z: 0.08, size: 0.046, color: '#cfe8ff', phase: 0.9 },
    ];

    diffractionStars.forEach((ds, idx) => {
      const diffMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: ds.phase },
            uStarColor: { value: new THREE.Color(ds.color) },
          },
          vertexShader: PILLAR_VERTEX,
          fragmentShader: FINE_DIFFRACTION_STAR_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      this.animatedMaterials.push(diffMat);

      const starMesh = new THREE.Mesh(unitPlane, diffMat);
      starMesh.position.set(ds.x * span, ds.y * span * 1.06, ds.z * span);
      starMesh.scale.setScalar(span * ds.size);
      starMesh.renderOrder = 36 + idx;
      volumeRoot.add(starMesh);
      this.billboards.push(starMesh);
    });
  }

  applyExternalNoiseTexture(tex) {
    if (!tex) return;
    for (const mat of this.animatedMaterials) {
      if (mat.uniforms.uNoise) {
        mat.uniforms.uNoise.value = tex;
      }
    }
  }

  update(elapsed, cameraPosition = null) {
    for (const mat of this.animatedMaterials) {
      if (mat.uniforms.uTime) {
        mat.uniforms.uTime.value = elapsed;
      }
    }
    for (const sm of this.starMaterials) {
      sm.uniforms.uTime.value = elapsed;
    }
    if (cameraPosition) {
      for (const bb of this.billboards) {
        bb.lookAt(cameraPosition);
      }
    }
  }

  dispose() {
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', this._onResize);
    }
    for (const g of this.ownedGeometries) {
      g.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const m of this.ownedMaterials) {
      m.dispose();
    }
    this.ownedMaterials.length = 0;
    if (this.scene) {
      this.scene.remove(this.object3D);
    }
  }
}
