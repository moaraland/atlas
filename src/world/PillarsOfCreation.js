import * as THREE from 'three';
import { createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { RENDER } from '../constants.js';

// Monumento Cósmico Dedicado — Pilares da Criação (Textura Astronômica JWST + Paralaxe 3D):
// - Usa a textura de alta fidelidade `public/textures/pillars.png` em 3 planos suaves escalonados
//   em profundidade Z (fundo atmosférico, plano principal de poeira opaca e camada frontal de
//   brilho translúcido), criando paralaxe interna real ao voar perto ou contornar o monumento.
// - Remoção limpa do fundo preto puro (#000000) com falloff elíptico suave (zero bordas quadradas)
//   e preservação de oclusão nos núcleos escuros de carvão/marrom-café (bloqueando estrelas atrás).
// - Combinado com centenas de estrelas 3D reais atrás e na frente dos pilares, 5 estrelas brilhantes
//   com raios de difração ultrafinos estilo JWST e pulsação sutil nos 2 nós vermelho-rubi das pontas.

const LAYER_VERTEX = /* glsl */ `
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

// Shader para os planos de poeira (NormalBlending):
// Remove 100% do preto puro (#000000..#070606) com bordas suaves, mantendo os núcleos escuros
// de carvão dentro dos pilares sólidos e pesados para ocluir estrelas atrás deles.
const PILLAR_TEX_DUST_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSoftBlur;
  uniform vec3 uTint;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  float perceptualMax(vec3 linearRgb) {
    float m = max(max(linearRgb.r, linearRgb.g), linearRgb.b);
    return pow(max(0.0, m), 0.454545); // linear -> sRGB aproximado
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;

    // Falloff elíptico + bordas super suaves para dissolver organicamente as pontas da falésia diagonal no vazio
    float boxEdge = max(abs(p.x), abs(p.y));
    float radialEdge = length(p * vec2(0.96, 0.96));
    float borderFade = pow(smoothstep(0.99, 0.64, boxEdge), 1.35)
                     * smoothstep(1.18, 0.78, radialEdge);
    if (borderFade <= 0.001) discard;

    // Deriva respiratória quase imperceptível no gás (preserva a nitidez dos filamentos JWST)
    vec2 microDrift = vec2(
      sin(uTime * 0.14 + vUv.y * 5.0),
      cos(uTime * 0.11 + vUv.x * 4.5)
    ) * (0.00055 + uSoftBlur * 0.0012);

    vec2 uv = clamp(vUv + microDrift, 0.002, 0.998);
    vec3 texCol = texture2D(uMap, uv).rgb;

    // Camada de fundo pode ter suavização muito leve para criar sensação de profundidade atmosférica
    if (uSoftBlur > 0.001) {
      float b = uSoftBlur;
      vec3 blurSum = texCol * 0.40
        + texture2D(uMap, clamp(uv + vec2(b, 0.0), 0.002, 0.998)).rgb * 0.15
        + texture2D(uMap, clamp(uv - vec2(b, 0.0), 0.002, 0.998)).rgb * 0.15
        + texture2D(uMap, clamp(uv + vec2(0.0, b), 0.002, 0.998)).rgb * 0.15
        + texture2D(uMap, clamp(uv - vec2(0.0, b), 0.002, 0.998)).rgb * 0.15;
      texCol = blurSum;
    }

    // Amostragem de vizinhança para distinguir "preto vazio externo" de "fenda escura dentro do pilar"
    float rN = 0.014;
    float pCenter = perceptualMax(texCol);
    float pN1 = perceptualMax(texture2D(uMap, clamp(uv + vec2(rN, 0.0), 0.002, 0.998)).rgb);
    float pN2 = perceptualMax(texture2D(uMap, clamp(uv - vec2(rN, 0.0), 0.002, 0.998)).rgb);
    float pN3 = perceptualMax(texture2D(uMap, clamp(uv + vec2(0.0, rN), 0.002, 0.998)).rgb);
    float pN4 = perceptualMax(texture2D(uMap, clamp(uv - vec2(0.0, rN), 0.002, 0.998)).rgb);
    float pMinNeighbor = min(min(pN1, pN2), min(pN3, pN4));

    // Bordas externas escuras ficam transparentes para não criar mancha preta sobre o céu azulado;
    // apenas a poeira ocre/cobre iluminada e fendas cercadas pelos 4 lados mantêm peso opaco.
    float directMask = pow(smoothstep(0.115, 0.36, pCenter), 1.25);
    float interiorWeight = smoothstep(0.055, 0.16, pCenter) * smoothstep(0.17, 0.35, pMinNeighbor);
    float alpha = max(directMask, interiorWeight * 0.88);

    float denseBoost = smoothstep(0.20, 0.44, pCenter);
    alpha = clamp(mix(alpha, 0.96, denseBoost * 0.78), 0.0, 0.96);

    // Subtrai o piso residual de preto para evitar qualquer "véu cinza" sobre o espaço profundo
    vec3 cleanCol = max(vec3(0.0), texCol - vec3(0.0012)) * uTint;

    // Fade suave quando a câmera chega extremamente perto ou olha quase de quina (90°)
    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(5.0, 24.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.06, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float finalAlpha = alpha * borderFade * uOpacity * nearFade * grazingFade;
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(cleanCol, finalAlpha);
  }
`;

// Shader para a 3ª camada frontal translúcida (AdditiveBlending):
// Isola apenas os realces mais brilhantes (cristas douradas e névoa azul-ciano ionizada)
// para criar brilho volumétrico frontal com paralaxe suave sem borrar a silhueta principal.
const PILLAR_TEX_GLOW_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  float perceptualMax(vec3 linearRgb) {
    float m = max(max(linearRgb.r, linearRgb.g), linearRgb.b);
    return pow(max(0.0, m), 0.454545);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float boxEdge = max(abs(p.x), abs(p.y));
    float borderFade = pow(smoothstep(0.98, 0.62, boxEdge), 1.4);
    if (borderFade <= 0.001) discard;

    vec2 drift = vec2(
      cos(uTime * 0.16 + vUv.y * 4.0),
      sin(uTime * 0.13 + vUv.x * 4.0)
    ) * 0.0014;
    vec2 uv = clamp(vUv + drift, 0.002, 0.998);

    float b = 0.0032;
    vec3 c0 = texture2D(uMap, uv).rgb;
    vec3 cBlur = c0 * 0.48
      + texture2D(uMap, clamp(uv + vec2(b, b), 0.002, 0.998)).rgb * 0.13
      + texture2D(uMap, clamp(uv + vec2(-b, b), 0.002, 0.998)).rgb * 0.13
      + texture2D(uMap, clamp(uv + vec2(b, -b), 0.002, 0.998)).rgb * 0.13
      + texture2D(uMap, clamp(uv + vec2(-b, -b), 0.002, 0.998)).rgb * 0.13;

    float perc = perceptualMax(cBlur);
    // Detecta regiões ionizadas azul-ciano e cristas muito iluminadas
    float cyanBias = clamp((cBlur.b + cBlur.g * 0.65 - cBlur.r * 1.1) * 5.0, 0.0, 1.0);
    float brightMask = smoothstep(0.14, 0.58, perc) * 0.75 + cyanBias * smoothstep(0.05, 0.24, perc) * 0.88;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(5.0, 24.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.06, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp(brightMask * borderFade * uOpacity * nearFade * grazingFade, 0.0, 0.58);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(cBlur * 1.15, alpha);
  }
`;

// Estrelas de destaque com raios de difração hexagonais JWST ultrafinos e delicados
const FINE_DIFFRACTION_STAR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uStarColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float razorSpike(vec2 p, vec2 dir, float tightness, float decay) {
    float along = abs(dot(p, dir));
    float perp = abs(dot(p, vec2(-dir.y, dir.x)));
    return exp(-perp * tightness) * exp(-pow(along * decay, 0.88));
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float camDist = length(cameraPosition - vWorldPos);
    float distFade = smoothstep(780.0, 220.0, camDist);
    if (distFade <= 0.005) discard;

    float twinkle = 0.94 + 0.06 * sin(uTime * 1.05 + uPhase);
    float pinpoint = exp(-r * 44.0);
    float tightAiry = exp(-r * 15.0) * 0.24;

    vec2 dVert = vec2(0.0, 1.0);
    vec2 dDiagA = vec2(0.8660254, 0.5);
    vec2 dDiagB = vec2(0.8660254, -0.5);
    vec2 dHoriz = vec2(1.0, 0.0);

    float spikes = razorSpike(p, dVert, 175.0, 3.4) * 0.76
                 + razorSpike(p, dDiagA, 175.0, 3.3) * 0.74
                 + razorSpike(p, dDiagB, 175.0, 3.3) * 0.74
                 + razorSpike(p, dHoriz, 225.0, 4.9) * 0.30;

    float edgeFade = smoothstep(1.0, 0.74, r);
    vec3 col = vec3(1.0, 0.99, 0.98) * (pinpoint * 1.45 + spikes * 0.42)
             + uStarColor * (tightAiry + spikes * 0.68);
    col *= twinkle * edgeFade * distFade;

    float alpha = clamp((pinpoint + tightAiry + spikes * 0.8) * edgeFade * distFade, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Micro-estrelas 3D reais embutidas na nuvem: dissolvem suavemente à distância
// para nunca formar aglomerado artificial visto de longe.
const MICRO_STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vDistFade;
  void main() {
    vColor = aColor;
    vTwinkle = 0.84 + 0.16 * sin(uTime * 1.1 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.0, -mvPos.z);
    vDistFade = smoothstep(720.0, 210.0, dist);
    gl_PointSize = clamp(aSize * uPixelRatio * (270.0 / dist), 0.65, 5.8);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MICRO_STAR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vDistFade;
  void main() {
    if (vDistFade <= 0.005) discard;
    vec2 c = (gl_PointCoord - 0.5) * 2.0;
    float r = length(c);
    if (r > 1.0) discard;
    float core = exp(-r * r * 5.8);
    float pinpoint = exp(-r * r * 20.0) * 0.6;
    float alpha = core * 0.88 * vDistFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor * (1.0 + pinpoint) * vTwinkle, alpha);
  }
`;

export const DEFAULT_PILLARS_POSITION = new THREE.Vector3(-90, 155, -590);
export const DEFAULT_PILLARS_TEXTURE_URL = './textures/pillars.png';

function createFallbackBlackTexture() {
  const data = new Uint8Array([0, 0, 0, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class PillarsOfCreation {
  /**
   * @param {THREE.Scene} scene
   * @param {{
   *   position?: THREE.Vector3,
   *   scale?: number,
   *   seed?: number,
   *   intensity?: number,
   *   textureUrl?: string,
   *   texture?: THREE.Texture,
   * }} options
   */
  constructor(scene, options = {}) {
    this.scene = scene;
    this.position = (options.position || DEFAULT_PILLARS_POSITION).clone();
    this.scale = options.scale ?? 420;
    this.seed = options.seed ?? 1616;
    this.intensity = options.intensity ?? 1.0;
    this.textureUrl = options.textureUrl || DEFAULT_PILLARS_TEXTURE_URL;
    this.label = 'Pilares da Criação';
    this.chartColor = '#d89b52';

    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.ownedTextures = [];
    this.animatedMaterials = [];
    this.texturedMaterials = [];
    this.opacityTargets = [];
    this.starMaterials = [];
    this.billboards = [];

    this.object3D = new THREE.Group();
    this.object3D.position.copy(this.position);

    const initialTex = options.texture || this._trackTex(createFallbackBlackTexture());
    this._buildMonument(initialTex);
    this.setIntensity(this.intensity);

    if (options.texture) {
      this.ready = Promise.resolve(options.texture);
    } else {
      this.ready = this._loadTexture(this.textureUrl);
    }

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

  _trackTex(tex) {
    this.ownedTextures.push(tex);
    return tex;
  }

  _loadTexture(url) {
    if (typeof Image === 'undefined') {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = 8;
          tex.generateMipmaps = true;
          tex.needsUpdate = true;
          this._trackTex(tex);
          this.setTexture(tex);
          resolve(tex);
        },
        undefined,
        () => resolve(null),
      );
    });
  }

  setTexture(tex) {
    if (!tex) return;
    for (const mat of this.texturedMaterials) {
      if (mat.uniforms.uMap) {
        mat.uniforms.uMap.value = tex;
      }
    }
  }

  setIntensity(factor = 1.0) {
    this.intensity = Math.max(0, Math.min(1.2, factor));
    for (const entry of this.opacityTargets) {
      if (entry.uniform) {
        entry.uniform.value = entry.base * this.intensity;
      } else if (entry.material) {
        entry.material.opacity = entry.base * this.intensity;
      }
    }
  }

  _createMicroStarLayer(rng, count, bounds, zRange, renderOrder, allowReddened = false) {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#f2f8ff'),
      new THREE.Color('#9cd0ff'),
      new THREE.Color('#ffe2b2'),
      new THREE.Color('#c2ddff'),
      ...(allowReddened ? [new THREE.Color('#ffaa66'), new THREE.Color('#e67642')] : []),
    ];

    // Distribuição radial elíptica inclinada (~36°) acompanhando a crista diagonal da nebulosa,
    // sem cantos quadrados nem concentração artificial nas bordas.
    const cosA = Math.cos(0.62);
    const sinA = Math.sin(0.62);
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = Math.pow(rng(), 0.85);
      const ex = Math.cos(ang) * rad * bounds.x * 0.48;
      const ey = Math.sin(ang) * rad * bounds.y * 0.28;
      positions[i * 3] = ex * cosA - ey * sinA;
      positions[i * 3 + 1] = ex * sinA + ey * cosA;
      positions[i * 3 + 2] = zRange[0] + rng() * (zRange[1] - zRange[0]);

      sizes[i] = 1.05 + Math.pow(rng(), 2.4) * 2.1;
      phases[i] = rng() * Math.PI * 2;

      const baseCol = palette[Math.floor(rng() * palette.length)];
      const lum = 0.62 + Math.pow(rng(), 1.5) * 0.85;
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

  _buildMonument(initialTex) {
    const rng = mulberry32(this.seed);
    const span = this.scale;
    const unitPlane = this._trackGeo(new THREE.PlaneGeometry(1, 1));

    const volumeRoot = new THREE.Group();
    if (this.position.lengthSq() > 1) {
      // Orienta o plano frontal na direção da origem (0,0,0) para boa leitura ao se aproximar,
      // mantendo a paralaxe 3D real ao contornar o monumento.
      volumeRoot.lookAt(this.position.clone().negate());
    } else {
      // Leve rotação espacial para o preview isolado centrado na origem
      volumeRoot.rotation.set(0.02, -0.18, 0.0);
    }
    this.object3D.add(volumeRoot);

    // ------------------------------------------------------------------------
    // A. ESTRELAS 3D DE FUNDO (atrás dos pilares: orgânicas ao longo da crista)
    // ------------------------------------------------------------------------
    const backStars = this._createMicroStarLayer(
      rng,
      105,
      { x: span * 1.05, y: span * 0.92 },
      [-span * 0.30, -span * 0.09],
      2,
      true,
    );
    volumeRoot.add(backStars);

    // Bruma azul-profunda muito sutil atrás dos pilares para integração atmosférica com o vazio
    const backHazeMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture(2.3),
        color: new THREE.Color('#0c3352'),
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.opacityTargets.push({ material: backHazeMat, base: 0.14 });
    const backHaze = new THREE.Sprite(backHazeMat);
    backHaze.position.set(span * 0.04, span * 0.08, -span * 0.13);
    backHaze.scale.set(span * 0.88, span * 0.84, 1);
    backHaze.renderOrder = 4;
    volumeRoot.add(backHaze);

    // ------------------------------------------------------------------------
    // B. PILHA DE 3 PLANOS SUAVES COM PARALAXE 3D USANDO `pillars.png`
    // ------------------------------------------------------------------------
    // Plano 1 (Fundo — camada atmosférica difusa logo atrás para volume 3D sem "eco/duplicação" nas pontas)
    const backPlaneMat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: initialTex },
          uTime: { value: 0 },
          uOpacity: { value: 0.22 },
          uSoftBlur: { value: 0.011 },
          uTint: { value: new THREE.Color('#687c9e') },
        },
        vertexShader: LAYER_VERTEX,
        fragmentShader: PILLAR_TEX_DUST_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        fog: false,
      }),
    );
    this.animatedMaterials.push(backPlaneMat);
    this.texturedMaterials.push(backPlaneMat);
    this.opacityTargets.push({ uniform: backPlaneMat.uniforms.uOpacity, base: 0.22 });

    const backPlane = new THREE.Mesh(unitPlane, backPlaneMat);
    backPlane.position.set(-span * 0.003, span * 0.002, -span * 0.034);
    backPlane.rotation.y = -0.028;
    backPlane.scale.setScalar(span * 1.012);
    backPlane.renderOrder = 8;
    volumeRoot.add(backPlane);

    // Plano 2 (Hero Principal — nitidez total da captura JWST, núcleos opacos de poeira escura)
    const heroPlaneMat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: initialTex },
          uTime: { value: 0 },
          uOpacity: { value: 1.0 },
          uSoftBlur: { value: 0.0 },
          uTint: { value: new THREE.Color('#ffffff') },
        },
        vertexShader: LAYER_VERTEX,
        fragmentShader: PILLAR_TEX_DUST_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        fog: false,
      }),
    );
    this.animatedMaterials.push(heroPlaneMat);
    this.texturedMaterials.push(heroPlaneMat);
    this.opacityTargets.push({ uniform: heroPlaneMat.uniforms.uOpacity, base: 1.0 });

    const heroPlane = new THREE.Mesh(unitPlane, heroPlaneMat);
    heroPlane.position.set(0, 0, 0);
    heroPlane.scale.setScalar(span);
    heroPlane.renderOrder = 12;
    volumeRoot.add(heroPlane);

    // Plano 3 (Frontal Translúcido — brilho suave das cristas ciano/douradas com paralaxe sutil à frente)
    const frontGlowMat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: initialTex },
          uTime: { value: 0 },
          uOpacity: { value: 0.24 },
        },
        vertexShader: LAYER_VERTEX,
        fragmentShader: PILLAR_TEX_GLOW_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.animatedMaterials.push(frontGlowMat);
    this.texturedMaterials.push(frontGlowMat);
    this.opacityTargets.push({ uniform: frontGlowMat.uniforms.uOpacity, base: 0.24 });

    const frontGlowPlane = new THREE.Mesh(unitPlane, frontGlowMat);
    frontGlowPlane.position.set(span * 0.002, -span * 0.001, span * 0.026);
    frontGlowPlane.rotation.y = 0.022;
    frontGlowPlane.scale.setScalar(span * 0.996);
    frontGlowPlane.renderOrder = 16;
    volumeRoot.add(frontGlowPlane);

    // ------------------------------------------------------------------------
    // C. ESTRELAS 3D REAIS NA FRENTE E AO REDOR DOS PILARES (paralaxe espacial real)
    // ------------------------------------------------------------------------
    const frontStars = this._createMicroStarLayer(
      rng,
      70,
      { x: span * 0.98, y: span * 0.86 },
      [span * 0.08, span * 0.28],
      20,
      true,
    );
    volumeRoot.add(frontStars);

    // ------------------------------------------------------------------------
    // D. 5 ESTRELAS BRILHANTES COM RAIOS DE DIFRAÇÃO JWST ULTRAFINOS
    // ------------------------------------------------------------------------
    const diffractionStars = [
      { x: -0.26, y: 0.26, z: 0.10, size: 0.064, color: '#9ed4ff', phase: 0.2 },
      { x: 0.04, y: 0.30, z: -0.09, size: 0.068, color: '#cfe8ff', phase: 1.8 },
      { x: -0.32, y: -0.24, z: 0.14, size: 0.050, color: '#ffe5c2', phase: 3.1 },
      { x: 0.28, y: -0.14, z: 0.08, size: 0.058, color: '#a8d6ff', phase: 4.4 },
      { x: 0.34, y: 0.26, z: -0.12, size: 0.054, color: '#ffd9a8', phase: 5.5 },
    ];

    diffractionStars.forEach((ds, idx) => {
      const diffMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: ds.phase },
            uStarColor: { value: new THREE.Color(ds.color) },
          },
          vertexShader: LAYER_VERTEX,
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
      starMesh.position.set(ds.x * span, ds.y * span, ds.z * span);
      starMesh.scale.setScalar(span * ds.size);
      starMesh.renderOrder = 25 + idx;
      volumeRoot.add(starMesh);
      this.billboards.push(starMesh);
    });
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
    for (const g of this.ownedGeometries) g.dispose();
    this.ownedGeometries.length = 0;
    for (const m of this.ownedMaterials) m.dispose();
    this.ownedMaterials.length = 0;
    for (const t of this.ownedTextures) t.dispose();
    this.ownedTextures.length = 0;
    if (this.scene) {
      this.scene.remove(this.object3D);
    }
  }
}
