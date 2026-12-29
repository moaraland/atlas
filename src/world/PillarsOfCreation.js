import * as THREE from 'three';

// Pilares da Criação procedurais. Silhueta, luz e cor seguem a foto JWST NIRCam:
// massa azul-aço inclinada, interiores escuros, bordas erodidas e fundo ferrugem irregular.

export const DEFAULT_PILLARS_POSITION = new THREE.Vector3(140, 28, -420);

const VOLUME_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUME_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uCameraLocal;
  uniform vec3 uLightDir;
  varying vec3 vLocalPos;

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i);
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.57 * noise3(p);
    v += 0.28 * noise3(p * 2.07 + vec3(1.7, 9.2, 3.4));
    v += 0.15 * noise3(p * 4.13 + vec3(3.1, 1.4, 7.8));
    return v;
  }

  float fbm2(vec3 p) {
    return 0.64 * noise3(p) + 0.36 * noise3(p * 2.11 + 3.7);
  }

  float ridged(vec3 p) {
    float n = fbm2(p);
    return 1.0 - abs(n * 2.0 - 1.0);
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float sdCapsule(vec3 p, vec3 a, vec3 b, float ra, float rb) {
    vec3 pa = p - a;
    vec3 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    float r = mix(ra, rb, h);
    return length(pa - ba * h) - r;
  }

  float sdEllipsoid(vec3 p, vec3 r) {
    float k0 = length(p / r);
    float k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / max(k1, 1e-4);
  }

  // Silhueta da foto, em espaço local y para cima.
  // Crista baixa à esquerda, corpo comum, pilar dominante com cabeça em gancho,
  // segundo pilar mais curto e um terceiro menor. Vãos escuros entre eles.
  float pillarSdf(vec3 p) {
    vec3 q = p;
    q.x += 0.018 * sin(p.y * 3.1 + uSeed);
    q.z += 0.012 * sin(p.y * 2.4 - p.x * 1.7);

    // Crista inferior esquerda: vários picos, não um pé arredondado.
    float ridge = sdCapsule(q, vec3(-0.78, -0.98, 0.04), vec3(-0.58, -0.28, 0.01), 0.22, 0.15);
    ridge = min(ridge, sdCapsule(q, vec3(-0.68, -0.52, 0.02), vec3(-0.50, -0.02, 0.0), 0.13, 0.075));
    ridge = min(ridge, sdCapsule(q, vec3(-0.96, -0.82, -0.01), vec3(-0.74, -0.16, 0.02), 0.09, 0.042));
    ridge = min(ridge, sdCapsule(q, vec3(-0.50, -0.96, 0.05), vec3(-0.34, -0.36, 0.01), 0.10, 0.05));
    ridge = min(ridge, sdEllipsoid(q - vec3(-0.62, -0.18, 0.0), vec3(0.12, 0.16, 0.08)));
    ridge = min(ridge, sdCapsule(q, vec3(-0.88, -0.40, 0.0), vec3(-0.66, 0.00, 0.02), 0.06, 0.03));
    ridge = min(ridge, sdCapsule(q, vec3(-0.80, -0.16, 0.01), vec3(-0.64, 0.08, 0.0), 0.045, 0.022));

    // Corpo comum, mais alto que largo, ligado à crista.
    float body = sdEllipsoid(q - vec3(-0.18, -0.08, 0.0), vec3(0.28, 0.32, 0.18));
    body = smin(body, sdCapsule(q, vec3(-0.38, -0.34, 0.0), vec3(-0.04, 0.08, 0.02), 0.15, 0.12), 0.05);
    body = smin(body, sdEllipsoid(q - vec3(-0.06, 0.10, 0.01), vec3(0.18, 0.20, 0.13)), 0.045);

    // Pilar dominante: laje grossa inclinada e cabeça volumosa em gancho.
    float shaft = sdCapsule(q, vec3(-0.04, 0.00, 0.0), vec3(0.16, 0.42, 0.02), 0.135, 0.10);
    float neck = sdCapsule(q, vec3(0.14, 0.40, 0.02), vec3(0.34, 0.56, 0.0), 0.09, 0.074);
    float head = sdEllipsoid(q - vec3(0.32, 0.66, -0.01), vec3(0.20, 0.11, 0.11));
    float hook = sdCapsule(q, vec3(0.46, 0.62, 0.0), vec3(0.18, 0.80, -0.02), 0.075, 0.045);
    float crown = sdCapsule(q, vec3(0.28, 0.74, 0.01), vec3(0.10, 0.88, -0.015), 0.05, 0.028);
    head = smin(head, sdEllipsoid(q - vec3(0.40, 0.70, 0.0), vec3(0.09, 0.08, 0.07)), 0.02);
    shaft = smin(shaft, sdEllipsoid(q - vec3(0.04, 0.22, 0.01), vec3(0.11, 0.16, 0.08)), 0.03);
    float dominant = smin(shaft, neck, 0.024);
    dominant = smin(dominant, smin(head, hook, 0.02), 0.022);
    dominant = smin(dominant, crown, 0.016);

    // Segundo pilar, mais curto, ponta arredondada.
    float second = sdCapsule(q, vec3(0.02, 0.02, -0.03), vec3(0.52, 0.24, -0.02), 0.11, 0.062);
    second = smin(second, sdEllipsoid(q - vec3(0.54, 0.25, -0.02), vec3(0.08, 0.06, 0.055)), 0.02);
    second = smin(second, sdCapsule(q, vec3(0.32, 0.14, -0.02), vec3(0.46, 0.20, -0.01), 0.045, 0.028), 0.016);

    // Terceiro pilar, menor e mais baixo.
    float third = sdCapsule(q, vec3(0.06, -0.18, 0.02), vec3(0.46, -0.02, 0.0), 0.078, 0.042);
    third = smin(third, sdEllipsoid(q - vec3(0.46, -0.01, 0.0), vec3(0.055, 0.04, 0.038)), 0.016);

    float mass = smin(ridge, body, 0.05);
    mass = smin(mass, dominant, 0.018);
    mass = smin(mass, second, 0.014);
    mass = smin(mass, third, 0.012);

    // Vãos da foto: céu entre o gancho e o segundo pilar, e entre o segundo e o terceiro.
    mass = max(mass, -sdEllipsoid(q - vec3(0.20, 0.34, 0.02), vec3(0.13, 0.15, 0.16)));
    mass = max(mass, -sdEllipsoid(q - vec3(0.28, 0.06, 0.0), vec3(0.12, 0.10, 0.15)));
    mass = max(mass, -sdEllipsoid(q - vec3(0.24, -0.14, 0.02), vec3(0.10, 0.07, 0.14)));
    // Baía escura à esquerda do corpo central.
    mass = max(mass, -sdEllipsoid(q - vec3(-0.34, 0.02, 0.06), vec3(0.10, 0.16, 0.10)));
    // Mordidas no contorno, para a silhueta não ficar lisa.
    mass = max(mass, -sdEllipsoid(q - vec3(-0.70, -0.48, 0.08), vec3(0.07, 0.09, 0.08)));
    mass = max(mass, -sdEllipsoid(q - vec3(0.08, 0.52, 0.07), vec3(0.06, 0.07, 0.08)));
    mass = max(mass, -sdEllipsoid(q - vec3(0.36, 0.18, 0.06), vec3(0.05, 0.045, 0.07)));
    return mass;
  }

  float dustDensity(vec3 p, out float cavity, out float rimHint, out float eroded) {
    float bound = pillarSdf(p);
    if (bound > 0.16) {
      cavity = 0.0;
      rimHint = 0.0;
      eroded = bound;
      return 0.0;
    }

    vec3 warp = vec3(
      fbm2(p * 2.6 + uSeed) - 0.5,
      fbm2(p * 2.6 + vec3(4.2, uSeed, 1.1)) - 0.5,
      fbm2(p * 2.6 + vec3(1.3, 2.8, uSeed)) - 0.5
    );
    vec3 pw = p + warp * 0.08;
    float sdf = pillarSdf(pw);
    float n = fbm3(pw * 4.2 + vec3(uSeed, 0.2, 1.4));
    float lump = fbm2(pw * 2.15 + vec3(1.1, uSeed, 0.6)) - 0.5;
    float ridgeN = ridged(pw * 5.6 + vec3(0.4, uSeed, 2.2));
    float fine = ridged(pw * 8.4 + 1.7);
    eroded = sdf - lump * 0.14 - (ridgeN - 0.5) * 0.09 - (fine - 0.5) * 0.012 - (n - 0.5) * 0.03;

    float inside = smoothstep(0.02, -0.03, eroded);
    float depth = smoothstep(0.0, -0.1, sdf);
    cavity = clamp(smoothstep(0.36, 0.8, n) * 0.7 + depth * 0.4, 0.0, 1.0);

    // Interior translúcido: o miolo escuro aparece através da borda.
    float body = inside * mix(0.28, 0.55, 1.0 - cavity * 0.4);

    float shell = exp(-pow(eroded / 0.018, 2.0));
    rimHint = shell * smoothstep(0.05, -0.02, sdf);

    float wisp = smoothstep(0.0, 0.08, -sdf) * smoothstep(-0.012, 0.05, eroded);
    wisp *= smoothstep(0.64, 0.92, ridgeN) * 0.42;

    return clamp(body + rimHint * 0.85 + wisp, 0.0, 2.0);
  }

  vec3 dustNormal(vec3 p) {
    float e = 0.022;
    vec2 k = vec2(1.0, -1.0);
    vec3 n = k.xyy * pillarSdf(p + k.xyy * e)
           + k.yyx * pillarSdf(p + k.yyx * e)
           + k.yxy * pillarSdf(p + k.yxy * e)
           + k.xxx * pillarSdf(p + k.xxx * e);
    n = normalize(n + 1e-4);
    float bump = ridged(p * 5.2) - 0.5;
    float bump2 = fbm2(p * 3.2) - 0.5;
    return normalize(n + vec3(bump + bump2, bump * 0.45, -bump * 0.7) * 0.7);
  }

  float rustField(vec3 p) {
    float face = max(abs(p.x), max(abs(p.y), abs(p.z)));
    if (face > 0.92) return 0.0;
    float n = fbm2(p * 1.55 + vec3(2.1, uSeed, 0.4));
    float n2 = fbm2(p * 3.1 + vec3(0.6, 1.4, uSeed));
    // Nuvem irregular atrás dos pilares, sem encostar nas faces do volume.
    vec3 c = (p - vec3(0.04, 0.2, -0.26)) * vec3(0.7, 0.58, 1.05);
    float plume = smoothstep(1.2, 0.2, length(c) + (n - 0.5) * 0.8 + (n2 - 0.5) * 0.32);
    float top = smoothstep(-1.1, -0.05, p.y * 0.75 + p.x * 0.08);
    float behind = mix(0.0, 1.0, smoothstep(0.12, -0.35, p.z));
    float safety = smoothstep(0.78, 0.42, face);
    return plume * top * behind * safety * (0.4 + 0.6 * n);
  }

  vec2 hitBox(vec3 ro, vec3 rd) {
    vec3 invRd = 1.0 / rd;
    vec3 t0 = (-vec3(0.5) - ro) * invRd;
    vec3 t1 = ( vec3(0.5) - ro) * invRd;
    vec3 tmin = min(t0, t1);
    vec3 tmax = max(t0, t1);
    float tN = max(max(tmin.x, tmin.y), tmin.z);
    float tF = min(min(tmax.x, tmax.y), tmax.z);
    return vec2(tN, tF);
  }

  void main() {
    vec3 ro = uCameraLocal;
    vec3 rd = normalize(vLocalPos - uCameraLocal);
    vec2 tb = hitBox(ro, rd);
    if (tb.x > tb.y || tb.y < 0.0) discard;

    float t = max(tb.x, 0.0);
    float tEnd = tb.y;
    float span = max(tEnd - t, 1e-3);
    float fine = span / 34.0;
    t += fine * hash13(vec3(gl_FragCoord.xy, 0.37));

    vec3 col = vec3(0.0);
    float alpha = 0.0;
    vec3 light = normalize(uLightDir);

    for (int i = 0; i < 56; i++) {
      if (t > tEnd || alpha > 0.96) break;
      vec3 p = (ro + rd * t) * 2.0;
      float bound = pillarSdf(p);
      float stepLen = fine;
      if (bound > 0.12) stepLen = clamp(bound * 0.55, fine, fine * 3.2);

      float rust = rustField(p);
      if (rust > 0.01 && alpha < 0.96) {
        float height = smoothstep(-0.9, 0.75, p.y + 0.1 * p.x);
        vec3 rustCol = mix(vec3(0.02, 0.016, 0.03), vec3(0.48, 0.14, 0.04), height);
        rustCol = mix(rustCol, vec3(1.05, 0.42, 0.1), smoothstep(-0.1, 0.75, p.y) * rust);
        float rustA = clamp(rust * stepLen * 3.4, 0.0, 0.24) * (1.0 - alpha);
        col += rustCol * rustA * 2.8;
        alpha += rustA;
      }

      if (bound > 0.12) {
        t += stepLen;
        continue;
      }

      float cavity, rimHint, eroded;
      float dens = dustDensity(p, cavity, rimHint, eroded);
      if (dens > 0.03) {
        vec3 n = dustNormal(p);
        float ndl = clamp(dot(n, light), 0.0, 1.0);
        float back = clamp(dot(n, -light), 0.0, 1.0);
        float fres = pow(1.0 - abs(dot(n, -rd)), 2.1);
        float ao = mix(0.18, 1.0, 1.0 - cavity);
        float low = smoothstep(0.15, -0.78, p.y);

        vec3 shadow = vec3(0.006, 0.014, 0.028);
        vec3 steel = vec3(0.07, 0.18, 0.30);
        vec3 silver = vec3(0.68, 0.82, 0.92);
        vec3 ice = vec3(0.20, 0.46, 0.62);

        // Interior quase negro; a luz e o azul ficam nas bordas e nas faces voltadas para cima.
        float lit = pow(ndl, 0.75);
        float core = smoothstep(-0.02, -0.12, eroded);
        float skin = 1.0 - core;
        vec3 dust = mix(vec3(0.01, 0.025, 0.045), vec3(0.10, 0.24, 0.38), 0.2 + 0.65 * lit);
        dust *= mix(0.35, 1.0, skin);
        dust *= mix(1.0, 0.4, cavity);
        float edge = clamp(fres * 0.85 + rimHint * fres * 0.6, 0.0, 1.0);
        dust = mix(dust, vec3(0.55, 0.74, 0.86), edge);
        dust += vec3(0.62, 0.78, 0.9) * edge * 0.35;
        dust += vec3(0.16, 0.36, 0.5) * low * 0.2;
        float fold = ridged(p * 5.4 + vec3(uSeed, 0.3, 1.1));
        dust *= mix(0.62, 1.18, fold);
        dust += vec3(0.4, 0.16, 0.04) * back * rimHint * 0.04;
        dust.b = max(dust.b, dust.r * 1.45);
        dust.g = max(dust.g, dust.r * 1.12);

        float ember = 0.0;
        ember += exp(-length(p - vec3(0.28, 0.74, 0.02)) * 70.0);
        ember += exp(-length(p - vec3(0.46, 0.20, 0.0)) * 78.0);
        ember += exp(-length(p - vec3(0.38, -0.05, 0.02)) * 84.0);
        ember += exp(-length(p - vec3(0.12, 0.56, 0.03)) * 80.0);
        dust += vec3(0.95, 0.34, 0.08) * ember * rimHint * 0.55;

        float a = clamp(dens * 0.62, 0.0, 0.9) * (1.0 - alpha);
        col += dust * a;
        alpha += a;
      }

      t += fine;
    }

    if (alpha < 0.012) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export class PillarsOfCreation {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.position = (options.position || DEFAULT_PILLARS_POSITION).clone();
    this.scale = options.scale ?? 350;
    this.seed = options.seed ?? 1616;
    this.label = 'Pilares da Criação';
    this.chartColor = '#9eb8c8';

    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.animatedMaterials = [];
    this.billboards = [];
    this.starMaterials = [];
    this._camLocal = new THREE.Vector3();

    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);
    this.object3D.rotation.set(0.0, -0.08, -0.02);

    this._buildMonument();

    if (this.scene) this.scene.add(this.object3D);
  }

  _trackGeo(geo) {
    this.ownedGeometries.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this.ownedMaterials.push(mat);
    return mat;
  }

  _buildMonument() {
    const span = this.scale;
    const geo = this._trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const mat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: (this.seed % 1000) * 0.017 },
          uCameraLocal: { value: new THREE.Vector3(0, 0, 2) },
          // Luz vinda de cima e de trás, como o brilho da foto.
          uLightDir: { value: new THREE.Vector3(0.22, 0.62, -0.75).normalize() },
        },
        vertexShader: VOLUME_VERTEX,
        fragmentShader: VOLUME_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        fog: false,
      }),
    );
    this.animatedMaterials.push(mat);
    this.volumeMesh = new THREE.Mesh(geo, mat);
    this.volumeMesh.scale.set(span * 1.22, span * 1.34, span * 1.05);
    this.volumeMesh.renderOrder = 12;
    this.object3D.add(this.volumeMesh);
    this.volumeMat = mat;
  }

  applyExternalNoiseTexture() {}

  update(elapsed, cameraPosition = null) {
    this.volumeMat.uniforms.uTime.value = elapsed;
    if (cameraPosition && this.volumeMesh) {
      this.volumeMesh.updateWorldMatrix(true, false);
      this._camLocal.copy(cameraPosition);
      this.volumeMesh.worldToLocal(this._camLocal);
      this.volumeMat.uniforms.uCameraLocal.value.copy(this._camLocal);
    }
  }

  dispose() {
    for (const g of this.ownedGeometries) g.dispose();
    this.ownedGeometries.length = 0;
    for (const m of this.ownedMaterials) m.dispose();
    this.ownedMaterials.length = 0;
    if (this.scene) this.scene.remove(this.object3D);
  }
}
