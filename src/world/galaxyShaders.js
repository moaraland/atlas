// Shaders procedurais de morfologia galáctica (elíptica, lenticular, irregular, espiral).
// Silhueta reconhecível, bordas suaves, sem quadrados visíveis.
// O ruído vem da textura FBM já usada no céu — sem laço procedural por fragmento.

export const GALAXY_DISC_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GALAXY_DISC_VERTEX_INSTANCED = /* glsl */ `
  attribute vec4 aMorph;
  attribute vec3 aCore;
  attribute vec3 aArm;
  attribute vec3 aOuter;
  attribute vec4 aShape;
  attribute float aOpacity;
  varying vec2 vUv;
  varying vec4 vMorph;
  varying vec3 vCore;
  varying vec3 vArm;
  varying vec3 vOuter;
  varying vec4 vShape;
  varying float vOpacity;
  void main() {
    vUv = uv;
    vMorph = aMorph;
    vCore = aCore;
    vArm = aArm;
    vOuter = aOuter;
    vShape = aShape;
    vOpacity = aOpacity;
    vec4 mvPosition = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const GALAXY_MORPH_SNIPPET = /* glsl */ `
  vec4 paintGalaxy(
    vec2 p,
    float type,
    float axisRatio,
    float arms,
    float twist,
    float bar,
    float dustAmt,
    float seed,
    vec3 coreColor,
    vec3 armColor,
    vec3 outerColor,
    sampler2D noiseTex,
    float time
  ) {
    float r = length(p);
    float edge = smoothstep(1.0, 0.74, r);
    vec2 nuv = p * 0.42 + vec2(0.5 + seed, 0.5 - seed * 0.37);
    float n = texture2D(noiseTex, nuv).r;
    float n2 = texture2D(noiseTex, nuv * 1.65 + 0.19).g;

    vec3 col = vec3(0.0);
    float dens = 0.0;

    if (type < 0.5) {
      vec2 e = vec2(p.x, p.y / max(0.32, axisRatio));
      float re = length(e);
      float core = exp(-re * 3.6);
      float halo = exp(-pow(max(re, 0.0001), 0.82) * 1.48);
      dens = (halo * 0.8 + core * 0.38) * (0.92 + 0.08 * n);
      col = mix(outerColor, coreColor, clamp(core * 0.7 + halo * 0.28, 0.0, 1.0)) * dens;
    } else if (type < 1.5) {
      float bulge = exp(-r * 5.8);
      float diskY = max(0.12, axisRatio * 0.62);
      float diskR = length(vec2(p.x * 0.86, p.y / diskY));
      float disk = exp(-diskR * 1.55) * smoothstep(1.05, 0.06, diskR);
      float lane = exp(-abs(p.y) * mix(8.0, 22.0, dustAmt)) * smoothstep(0.03, 0.32, abs(p.x)) * dustAmt;
      dens = bulge * 0.7 + disk * 1.05;
      vec3 diskCol = mix(armColor, outerColor, smoothstep(0.1, 0.9, abs(p.x)));
      col = coreColor * bulge * 0.82 + diskCol * disk * 1.18;
      col *= 1.0 - lane * 0.92;
      dens *= 1.0 - lane * 0.62;
    } else if (type < 2.5) {
      vec2 q = p + vec2((n - 0.5) * 0.26, (n2 - 0.5) * 0.22);
      float clumps = 0.0;
      clumps += exp(-dot(q - vec2(-0.2, 0.14), q - vec2(-0.2, 0.14)) * 8.2);
      clumps += exp(-dot(q - vec2(0.24, -0.1), q - vec2(0.24, -0.1)) * 9.4) * 0.95;
      clumps += exp(-dot(q - vec2(0.02, 0.28), q - vec2(0.02, 0.28)) * 12.0) * 0.8;
      clumps += exp(-dot(q - vec2(-0.3, -0.22), q - vec2(-0.3, -0.22)) * 11.0) * 0.72;
      clumps += exp(-dot(q - vec2(0.32, 0.2), q - vec2(0.32, 0.2)) * 14.0) * 0.58;
      clumps *= 0.55 + 0.7 * n;
      float envelope = smoothstep(1.02, 0.18, length(q * vec2(1.0, 1.18)));
      dens = clumps * envelope * 0.95;
      float blue = smoothstep(0.32, 0.74, n2 + n * 0.3);
      col = mix(coreColor, armColor, blue) * dens * 1.05;
      col += outerColor * dens * 0.22;
    } else {
      float discY = max(0.14, axisRatio);
      vec2 sp = vec2(p.x, p.y / discY);
      float sr = length(sp);
      float theta = atan(sp.y, sp.x) - time * 0.0025;
      float bulgeR = length(vec2(p.x, p.y / mix(0.62, 1.0, clamp(axisRatio, 0.0, 1.0))));
      float bulge = exp(-bulgeR * 6.2);
      float logR = log(max(0.035, sr));
      float phase = theta * max(arms, 1.0) - logR * twist + (n - 0.5) * 2.1;
      float armWave = pow(max(0.0001, 0.5 + 0.5 * cos(phase)), 2.7);
      float spur = pow(max(0.0001, 0.5 + 0.5 * cos(phase * 2.0 + 1.1)), 3.4) * 0.34;
      float discEnvelope = smoothstep(0.02, 0.18, sr) * pow(max(0.0001, 1.0 - sr), 1.55) * smoothstep(1.04, 0.72, sr);
      float dustLane = smoothstep(0.25, 0.78, n2) * (0.7 + 0.3 * sin(phase - 0.8));
      float edgeMix = smoothstep(0.34, 0.18, axisRatio);
      float edgeDisc = exp(-sr * 1.65) * smoothstep(1.04, 0.08, sr);
      float armDensity = mix((armWave + spur) * discEnvelope * (0.5 + 0.78 * dustLane), edgeDisc * (0.78 + 0.35 * n), edgeMix * 0.62);
      float barMask = exp(-pow(sp.y / 0.12, 2.0)) * exp(-pow(sp.x / 0.38, 2.0)) * bar;
      dens = bulge * 0.52 + armDensity * 1.08 + barMask * 0.78;
      vec3 armCol = mix(armColor, outerColor, smoothstep(0.2, 0.88, sr));
      col = armCol * armDensity * 1.32 + coreColor * bulge * 0.66 + mix(coreColor, armColor, 0.4) * barMask * 0.95;
      float haloR = length(vec2(p.x, p.y / max(0.36, axisRatio)));
      float softHalo = exp(-haloR * 3.1) * 0.16 * (0.65 + 0.35 * n);
      col += mix(coreColor, armColor, 0.6) * softHalo;
      dens += softHalo;
      float edgeDust = exp(-abs(p.y) / max(0.024, discY * 0.24)) * smoothstep(0.04, 0.42, abs(p.x)) * dustAmt * edgeMix;
      col *= 1.0 - edgeDust * 0.82;
      dens *= 1.0 - edgeDust * 0.45;
    }

    col *= edge;
    dens *= edge;
    return vec4(col, dens);
  }
`;

const GALAXY_DISTANT_SNIPPET = /* glsl */ `
  vec4 paintDistantGalaxy(
    vec2 p,
    float type,
    float axisRatio,
    float arms,
    float twist,
    float bar,
    float dustAmt,
    float seed,
    vec3 coreColor,
    vec3 armColor,
    vec3 outerColor,
    sampler2D noiseTex
  ) {
    float r = length(p);
    float edge = smoothstep(1.0, 0.7, r);
    float n = texture2D(noiseTex, p * 0.38 + vec2(0.5 + seed, 0.5 - seed * 0.31)).r;
    vec3 col = vec3(0.0);
    float dens = 0.0;

    if (type < 0.5) {
      vec2 e = vec2(p.x, p.y / max(0.34, axisRatio));
      float re = length(e);
      float halo = exp(-re * 1.7);
      dens = halo * (0.9 + 0.1 * n);
      col = mix(outerColor, coreColor, halo) * dens;
    } else if (type < 1.5) {
      float bulge = exp(-r * 5.2);
      float diskY = max(0.14, axisRatio * 0.7);
      float disk = exp(-length(vec2(p.x, p.y / diskY)) * 1.7);
      float lane = exp(-abs(p.y) * 16.0) * dustAmt;
      dens = bulge * 0.75 + disk;
      col = coreColor * bulge * 0.9 + armColor * disk;
      col *= 1.0 - lane * 0.8;
    } else if (type < 2.5) {
      vec2 q = p + vec2((n - 0.5) * 0.22, (seed - 0.5) * 0.16);
      float clumps = exp(-dot(q - vec2(-0.18, 0.12), q - vec2(-0.18, 0.12)) * 7.5);
      clumps += exp(-dot(q - vec2(0.22, -0.1), q - vec2(0.22, -0.1)) * 8.4);
      clumps += exp(-dot(q - vec2(0.02, 0.26), q - vec2(0.02, 0.26)) * 10.0) * 0.75;
      dens = clumps * smoothstep(1.0, 0.2, length(q));
      col = mix(coreColor, armColor, 0.55 + 0.35 * n) * dens;
    } else {
      float discY = max(0.14, axisRatio);
      vec2 sp = vec2(p.x, p.y / discY);
      float sr = length(sp);
      float theta = atan(sp.y, sp.x);
      float logR = log(max(0.04, sr));
      float phase = theta * max(arms, 1.0) - logR * twist;
      float armWave = pow(max(0.0001, 0.5 + 0.5 * cos(phase)), 2.4);
      float disc = smoothstep(0.04, 0.2, sr) * pow(max(0.0001, 1.0 - sr), 1.4) * smoothstep(1.04, 0.72, sr);
      float edgeMix = smoothstep(0.34, 0.18, axisRatio);
      float edgeDisc = exp(-sr * 1.7) * smoothstep(1.04, 0.08, sr);
      float armDens = mix(armWave * disc, edgeDisc * 0.85, edgeMix * 0.65);
      float barMask = exp(-pow(sp.y / 0.12, 2.0)) * exp(-pow(sp.x / 0.36, 2.0)) * bar;
      float bulgeR = length(vec2(p.x, p.y / mix(0.65, 1.0, clamp(axisRatio, 0.0, 1.0))));
      float bulge = exp(-bulgeR * 5.6);
      dens = bulge * 0.54 + armDens + barMask * 0.7;
      col = mix(armColor, outerColor, clamp(sr, 0.0, 1.0)) * armDens * 1.2 + coreColor * bulge * 0.72 + armColor * barMask;
      float edgeDust = exp(-abs(p.y) / max(0.026, discY * 0.25)) * smoothstep(0.04, 0.4, abs(p.x)) * dustAmt * edgeMix;
      col *= 1.0 - edgeDust * 0.78;
    }

    col *= edge;
    dens *= edge;
    return vec4(col, dens);
  }
`;

export const GALAXY_DISC_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uCoreColor;
  uniform vec3 uArmColor;
  uniform vec3 uOuterColor;
  uniform float uType;
  uniform float uArms;
  uniform float uTwist;
  uniform float uBar;
  uniform float uAxisRatio;
  uniform float uDust;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  ${GALAXY_MORPH_SNIPPET}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    if (length(p) > 1.0) discard;
    vec4 painted = paintGalaxy(
      p, uType, uAxisRatio, uArms, uTwist, uBar, uDust, uSeed,
      uCoreColor, uArmColor, uOuterColor, uNoise, uTime
    );
    float alpha = clamp(painted.a * uOpacity, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(painted.rgb, alpha);
  }
`;

export const GALAXY_DISC_FRAGMENT_INSTANCED = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec4 vMorph;
  varying vec3 vCore;
  varying vec3 vArm;
  varying vec3 vOuter;
  varying vec4 vShape;
  varying float vOpacity;

  ${GALAXY_DISTANT_SNIPPET}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float c = cos(vShape.x);
    float s = sin(vShape.x);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    if (length(p) > 1.0) discard;
    vec4 painted = paintDistantGalaxy(
      p, vMorph.x, vMorph.y, vMorph.z, vMorph.w, vShape.y, vShape.z, vShape.w,
      vCore, vArm, vOuter, uNoise
    );
    float alpha = clamp(painted.a * uOpacity * vOpacity, 0.0, 1.0);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(painted.rgb, alpha);
  }
`;
