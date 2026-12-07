import * as THREE from 'three';
import { createFbmNoiseTexture, createRadialGlowTexture } from '../utils/ProceduralTextures.js';
import { mulberry32 } from '../core/Rng.js';
import { RENDER } from '../constants.js';
import { assetLoader } from '../assets/AssetLoader.js';

// Monumento Cósmico Dedicado — Pilares da Criação (Realismo Astronômico JWST NIRCam/MIRI):
// 1. Assimétrico e Escarpado: muralha/base nebulosa maciça na parte inferior esquerda, de onde
//    emergem 3 formações com massas, curvaturas e ângulos bem distintos (Coluna I imponente e
//    curvada com fendas e esporões; Coluna II esguia, recortada e inclinada em ângulo diferente;
//    Coluna III menor, baixa e escarpada à direita) esculpidas por domain warping em cascata +
//    ridged multifractal de alta frequência (dobras, cânions, fiapos arrancados pelo vento UV).
// 2. Sem Contorno Neon Uniforme: cavidade nebulosa azul-profunda e difusa atrás e entre os
//    pilares (integrando ao espaço), com fotoevaporação ciano finíssima e estritamente direcional
//    apenas onde a radiação UV do topo-direito/acima incide diretamente nas cristas expostas.
// 3. Peso de Montanha de Poeira Cósmica: núcleos opacos em carvão/marrom-café profundo
//    (NormalBlending, depthWrite: false) contrastando com cristas e veios afiados em cobre,
//    ouro velho e âmbar translúcido.
// 4. Protoestrelas Carmesim Quase Pontuais: 3 micro-núcleos concentrados em vermelho-carmesim
//    incandescente escondidos nas extremidades finas das protuberâncias.
// 5. Campo Estelar Rico e Nítido: centenas de micro-estrelas finas (brancas, azuladas, douradas
//    e avermelhadas pela extinção da poeira) permeando fundo e frente, mais estrelas de destaque
//    com espículas de difração hexagonais JWST ultrafinas.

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

// Biblioteca GLSL de Simplex 2D, fBm 6 oitavas e Ridged Multifractal afiado de alta frequência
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

  float fbm6(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 6; i++) {
      v += a * (0.5 + 0.5 * snoise(p));
      p = rot * p * 2.08 + vec2(17.3, 9.1);
      a *= 0.49;
    }
    return v;
  }

  // Ridged Multifractal heterogêneo: cria cristas afiadas de montanha de poeira, fendas e filamentos
  float ridgedSharp(vec2 p) {
    float sum = 0.0;
    float amp = 0.56;
    float weight = 1.0;
    mat2 rot = mat2(0.78, 0.625, -0.625, 0.78);
    for (int i = 0; i < 5; i++) {
      float signal = 1.0 - abs(snoise(p));
      signal = signal * signal;
      signal *= weight;
      weight = clamp(signal * 1.85, 0.15, 1.0);
      sum += signal * amp;
      p = rot * p * 2.18 + vec2(6.7, 11.4);
      amp *= 0.48;
    }
    return sum;
  }
`;

// Arquitetura assimétrica das 3 formações + maciço nebuloso inferior-esquerdo
const GLSL_JWST_STRUCTURE = /* glsl */ `
  float smax(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(a, b, h) + k * h * (1.0 - h);
  }

  // Coluna irregular com curvatura em S/arco, estrangulamentos assimétricos e cristas escarpadas
  float craggySpire(
    vec2 p,
    vec2 basePos,
    vec2 tipPos,
    float wBase,
    float wTip,
    float curveA,
    float curveB,
    float seed
  ) {
    vec2 axis = tipPos - basePos;
    float len2 = max(0.0001, dot(axis, axis));
    float t = clamp(dot(p - basePos, axis) / len2, 0.0, 1.0);

    vec2 dir = normalize(axis);
    vec2 perp = vec2(-dir.y, dir.x);

    // Curvatura assimétrica (não-linear) + degraus rochosos ao longo do eixo
    float bend = sin(t * 3.14159265) * curveA
               + sin(t * 6.28318 + 0.8) * curveB * t
               + sin(t * 11.5 + seed * 3.7) * 0.022
               + cos(t * 21.0 - seed * 2.1) * 0.009;

    vec2 spinePt = mix(basePos, tipPos, t) + perp * bend;
    vec2 delta = p - spinePt;

    // Deformação anisotrópica transversal (quebra totalmente qualquer perfil de cilindro/tubo)
    float sideSign = sign(dot(delta, perp));
    float sideAsym = 1.0 + 0.22 * sideSign * sin(t * 9.0 + seed * 2.0);
    float dist = length(vec2(dot(delta, dir), dot(delta, perp) * sideAsym));

    // Gargantas erodidas e cabeça irregular
    float gorge1 = 1.0 - 0.34 * exp(-pow((t - 0.68) / 0.09, 2.0));
    float gorge2 = 1.0 - 0.22 * exp(-pow((t - 0.36) / 0.08, 2.0));
    float cragHead = 0.018 * exp(-pow((t - 0.92) / 0.055, 2.0));
    float targetW = mix(wBase, wTip, pow(t, 0.68)) * gorge1 * gorge2 + cragHead;

    return targetW - dist;
  }

  // Campo estrutural macro (antes da erosão multifractal de alta frequência)
  float evalMacroPillars(vec2 p, float zScale, vec2 zOff, float seed) {
    // 1. MACIÇO NEBULOSO INFERIOR-ESQUERDO (muralha cavernosa larga e oblíqua na base esquerda)
    vec2 bShift = p + zOff * 0.6;
    float wallSlope = -0.30 - (bShift.x + 0.35) * 0.52
                    + sin(bShift.x * 4.5 + seed) * 0.065
                    + cos(bShift.x * 9.0 - seed) * 0.028;
    float leftMassif = (wallSlope - bShift.y) * 0.55;
    // Limita a muralha para concentrar peso embaixo-esquerda e abrir espaço à direita/topo
    leftMassif -= smoothstep(-0.78, -0.96, p.y) * 0.35;
    leftMassif -= smoothstep(0.32, 0.82, p.x) * 0.28;
    leftMassif -= smoothstep(-0.62, -0.92, p.x) * 0.22;

    // 2. FORMAÇÃO I (Principal / Esquerda): imponente, tronco largo, curvada em arco para o topo-centro,
    //    com ombro escarpado à esquerda e fiapos subindo da cabeça
    float p1Main = craggySpire(
      p + zOff,
      vec2(-0.66, -0.44),
      vec2(-0.08, 0.66),
      0.185 * zScale,
      0.062 * zScale,
      -0.075,
      0.032,
      1.3 + seed * 0.2
    );
    // Esporão escarpado esquerdo da Coluna I (onde nasce a protoestrela carmesim famosa)
    float p1CragL = craggySpire(
      p + zOff,
      vec2(-0.47, -0.06),
      vec2(-0.37, 0.27),
      0.078 * zScale,
      0.018 * zScale,
      -0.026,
      -0.012,
      2.8
    );
    // Sub-pináculo pontiagudo no topo da Coluna I
    float p1Pinnacle = craggySpire(
      p + zOff,
      vec2(-0.19, 0.42),
      vec2(-0.05, 0.72),
      0.052 * zScale,
      0.014 * zScale,
      0.015,
      -0.01,
      3.6
    );
    // Contraforte largo unindo a Coluna I à muralha esquerda
    float p1Buttress = craggySpire(
      p + zOff,
      vec2(-0.74, -0.58),
      vec2(-0.42, 0.02),
      0.155 * zScale,
      0.042 * zScale,
      0.03,
      0.01,
      1.9
    );
    float spire1 = smax(smax(p1Main, p1Buttress, 0.055), smax(p1CragL, p1Pinnacle, 0.025), 0.032);

    // 3. FORMAÇÃO II (Secundária / Central): bem mais fina, recortada, em ângulo mais inclinado (~38°),
    //    com pescoço estreito quase rompido e lasca lateral fina
    float p2Main = craggySpire(
      p - zOff * 0.75,
      vec2(-0.22, -0.56),
      vec2(0.30, 0.34),
      0.105 * zScale,
      0.034 * zScale,
      0.045,
      -0.025,
      4.7 + seed * 0.25
    );
    // Lasca/protuberância fina desprendendo do flanco da Coluna II
    float p2Splinter = craggySpire(
      p - zOff * 0.75,
      vec2(0.02, -0.14),
      vec2(0.14, 0.16),
      0.046 * zScale,
      0.013 * zScale,
      -0.018,
      0.01,
      5.9
    );
    float spire2 = smax(p2Main, p2Splinter, 0.024);

    // 4. FORMAÇÃO III (Terceira / Direita-Baixa): bem menor, atarracada, mais baixa e em ângulo mais raso
    float p3Main = craggySpire(
      p + zOff * 0.45,
      vec2(0.08, -0.68),
      vec2(0.49, -0.12),
      0.082 * zScale,
      0.024 * zScale,
      -0.028,
      0.016,
      7.4 + seed * 0.15
    );
    // Pequeno dente secundário na base direita
    float p3Tooth = craggySpire(
      p + zOff * 0.45,
      vec2(0.24, -0.72),
      vec2(0.56, -0.34),
      0.058 * zScale,
      0.016 * zScale,
      0.014,
      0.0,
      8.2
    );
    float spire3 = smax(p3Main, p3Tooth, 0.03);

    float spires = max(spire1, max(spire2, spire3));
    return smax(spires, leftMassif, 0.075);
  }
`;

// ============================================================================
// 1. SHADER DE NÉVOA AZUL PROFUNDA DE FUNDO (integrando os pilares ao espaço, sem contorno neon!)
// ============================================================================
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
    float r = length(p * vec2(0.88, 0.92));
    float vignette = pow(smoothstep(1.0, 0.18, r), 1.45);
    if (vignette <= 0.002) discard;

    vec2 drift = vec2(uTime * 0.0012, -uTime * 0.0016);
    // Cortinas sutis de radiação ultravioleta descendo na diagonal (do aglomerado estelar no topo-direita)
    vec2 rayCoord = vec2(p.x * 1.4 - p.y * 1.1, p.y * 1.2 + p.x * 0.9);
    float n1 = fbm6(rayCoord * 1.8 + uSeed + drift);
    float n2 = fbm6(p * 3.4 - drift * 1.3 + uSeed * 2.1);
    float veilRays = fbm6(vec2(rayCoord.x * 5.2, rayCoord.y * 0.9) + uSeed);

    float cloud = smoothstep(0.22, 0.86, n1 * 0.62 + n2 * 0.38) * (0.72 + 0.38 * veilRays);

    // Gradiente espacial: mais luminoso na região superior/central atrás das colunas, sumindo no vazio
    float upperGlow = smoothstep(-0.75, 0.55, p.y + p.x * 0.2);
    vec3 col = mix(uDeepNavy, uSteelBlue, clamp(cloud * 0.85, 0.0, 1.0));
    col = mix(col, uSoftTeal, clamp(upperGlow * cloud * 0.55, 0.0, 0.65));

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(8.0, 38.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.05, 0.26, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp(cloud * vignette * uOpacity * nearFade * grazingFade, 0.0, 0.62);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// ============================================================================
// 2. SHADER DE MONTANHAS DE POEIRA CÓSMICA (NormalBlending, depthWrite: false)
//    - Domain warping em cascata + ridged multifractal de alta frequência (fendas, dobras, fiapos)
//    - Núcleos pesados em carvão / marrom-café escuro + veios afiados em cobre, ouro velho e âmbar
//    - Ionização ciano finíssima e estritamente direcional apenas nas cristas voltadas à luz UV
// ============================================================================
const DUST_PILLARS_FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime;
  uniform float uSliceDepth;   // -1.0 (fundo) .. 0.0 (miolo) .. +1.0 (frente)
  uniform float uSliceSeed;
  uniform float uOpacity;
  uniform vec3 uCoalColor;
  uniform vec3 uCoffeeColor;
  uniform vec3 uCopperColor;
  uniform vec3 uOldGoldColor;
  uniform vec3 uAmberVeilColor;
  uniform vec3 uIonCyanColor;
  uniform vec3 uCrimsonEmbed;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  ${GLSL_ASTRO_NOISE}
  ${GLSL_JWST_STRUCTURE}

  // Avalia a densidade esculpida com domain-warping duplo e ridged fBm de alta frequência
  // calibrado para formar montanhas coesas de poeira densa com fendas e fiapos finos nas bordas
  float evalSculptedDensity(
    vec2 p,
    float zScale,
    vec2 zOff,
    vec2 drift,
    vec2 seedOff,
    out float outRidgesHi,
    out float outRidgesMed,
    out float outFbmFlow,
    out float outMacro
  ) {
    // Direção do vento estelar fotoevaporativo (estica fiapos finos ao longo da diagonal dos pilares)
    vec2 windDir = normalize(vec2(-0.54, -0.84));
    vec2 windPerp = vec2(-windDir.y, windDir.x);

    // 1º estágio de domain warping (dobras volumétricas maciças de gás)
    vec2 q1 = p * 2.5 + seedOff + drift * 0.6;
    vec2 warp1 = vec2(
      fbm6(q1) - 0.5,
      fbm6(q1 + vec2(4.7, 2.3)) - 0.5
    );

    // 2º estágio: cristas rochosas médias + fendas afiadas de alta frequência
    vec2 q2 = p * 5.2 + warp1 * 1.65 + seedOff * 1.5 - drift * 0.8;
    float rMed = ridgedSharp(q2);
    float rHi = ridgedSharp(p * 12.5 + warp1 * 2.2 + vec2(rMed * 0.55) + seedOff * 2.1);

    // Estriamento direcional fino (fiapos de gás sendo varridos pelo vento UV)
    vec2 streamCoord = vec2(dot(p, windPerp) * 10.5, dot(p, windDir) * 3.1) + warp1 * 1.35 + seedOff;
    float wisps = ridgedSharp(streamCoord);

    outRidgesMed = rMed;
    outRidgesHi = rHi;
    outFbmFlow = wisps;

    // Deforma a estrutura macro com dobras orgânicas mantendo os 3 pilares coesos e distintos
    vec2 pw = p
            + warp1 * (0.098 + 0.022 * abs(uSliceDepth))
            + (vec2(rMed, wisps) - 0.45) * 0.026
            + windDir * (wisps - 0.42) * 0.022;

    float macro = evalMacroPillars(pw, zScale, zOff, uSliceSeed);
    outMacro = macro;

    // Erosão concentrada perto das bordas (preserva o interior sólido e cavernoso, recortando as beiradas em fendas e fiapos)
    float edgeFactor = 1.0 - smoothstep(0.015, 0.095, macro);
    float cragErosion = ((rMed - 0.46) * 0.072 + (rHi - 0.45) * 0.034 + (wisps - 0.47) * 0.046)
                      * (0.38 + 0.62 * edgeFactor);

    return macro + cragErosion;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;

    // Falloff elíptico amplo para dissolver a base nebulosa inferior-esquerda sem corte abrupto
    float edgeDist = length((p - vec2(-0.08, -0.06)) * vec2(0.84, 0.86));
    float frameMask = pow(smoothstep(1.06, 0.54, edgeDist), 1.25);
    if (frameMask <= 0.001) discard;

    vec2 drift = vec2(uTime * 0.0014, -uTime * 0.0020);
    vec2 seedOff = vec2(uSliceSeed * 4.3, uSliceDepth * 2.1);

    float zScale = 1.0 - 0.26 * uSliceDepth * uSliceDepth;
    vec2 zOff = vec2(uSliceDepth * 0.022, -uSliceDepth * 0.015);

    float ridgesHi, ridgesMed, wisps, macroField;
    float dField = evalSculptedDensity(
      p,
      zScale,
      zOff,
      drift,
      seedOff,
      ridgesHi,
      ridgesMed,
      wisps,
      macroField
    );

    // Borda nítida e recortada nas cristas + fiapos finos translúcidos escapando das pontas
    float denseCoreMask = smoothstep(-0.010, 0.036, dField);
    float wispySkirt = smoothstep(-0.082, 0.006, dField) * (1.0 - denseCoreMask)
                     * pow(clamp(wisps * 0.68 + ridgesHi * 0.42, 0.0, 1.0), 1.35) * 0.76;

    float alphaShape = clamp(denseCoreMask + wispySkirt, 0.0, 1.0) * frameMask;
    if (alphaShape < 0.004) discard;

    float microTex = texture2D(uNoise, vUv * 4.5 + seedOff * 0.13).r;
    float macroBillow = fbm6(p * 3.6 + seedOff * 0.8);

    // Espessura óptica interna: massas cavernosas escuras (marrom-café / carvão) no interior dos troncos e da base!
    float deepMass = smoothstep(0.004, 0.072, dField);
    float darkChasms = smoothstep(0.28, 0.76, (1.0 - ridgesMed) * 0.55 + (1.0 - macroBillow) * 0.45)
                     * smoothstep(0.004, 0.055, dField);
    float sootWeight = clamp(deepMass * (0.68 + 0.52 * darkChasms), 0.0, 1.0);

    // ------------------------------------------------------------------------
    // ILUMINAÇÃO DIRECIONAL REAL (Estrelas jovens brilhando do topo-direito / acima)
    // ------------------------------------------------------------------------
    vec2 lightDir = normalize(vec2(0.36, 0.93));
    float eps = 0.013;
    float rH2, rM2, w2, mac2;
    float dTowardsLight = evalSculptedDensity(
      p + lightDir * eps,
      zScale,
      zOff,
      drift,
      seedOff,
      rH2,
      rM2,
      w2,
      mac2
    );
    float slopeLight = clamp((dField - dTowardsLight) / (eps * 1.25), 0.0, 1.6);
    // Forte auto-sombreamento dentro do tronco para dar volume de montanha sólida (não fumaça chapada!)
    float rimZone = 1.0 - smoothstep(0.012, 0.078, dField);
    float directLit = clamp(slopeLight * (0.22 + 0.88 * rimZone), 0.0, 1.3);

    // Veios finos iluminados em cobre e ouro velho apenas nas cristas expostas à luz rasante
    float veinCrest = pow(clamp(ridgesMed * 0.65 + ridgesHi * 0.45, 0.0, 1.0), 2.15);
    float litVeins = veinCrest * (0.14 + 0.92 * directLit) * (1.0 - sootWeight * 0.74);

    // Paleta "Montanha de Poeira Cósmica" (JWST):
    // Interior pesado e escuro: Marrom-café profundo (#1f0e07) -> Carvão opaco (#060404)
    vec3 col = mix(uCoffeeColor, uCoalColor, smoothstep(0.15, 0.72, sootWeight));

    // Encostas translúcidas em cobre queimado e âmbar apenas nas bordas finas e fiapos
    float edgeTranslucency = (1.0 - deepMass * 0.88) * (0.4 + 0.6 * wisps) * (0.55 + 0.45 * microTex);
    col = mix(col, uCopperColor, clamp(edgeTranslucency * 0.85 + litVeins * 0.65, 0.0, 0.88));
    col = mix(col, uAmberVeilColor, clamp(wispySkirt * 0.78 + litVeins * 0.45, 0.0, 0.76));

    // Fios de ouro velho / ocre dourado recortando as cristas iluminadas das colunas
    float goldRim = clamp(directLit * rimZone * (0.42 + 0.78 * veinCrest), 0.0, 1.0);
    col = mix(col, uOldGoldColor, goldRim * 0.92);

    // ------------------------------------------------------------------------
    // BRILHO AZUL-CIANO IONIZADO: FINO E ESTRITAMENTE DIRECIONAL NAS CRISTAS SUPERIORES
    // (Bate apenas no topo e nas quinas voltadas para lightDir — zero contorno neon ao redor!)
    // ------------------------------------------------------------------------
    float razorCrest = exp(-pow((dField + 0.003) / 0.018, 2.0));
    float directionalHit = pow(clamp(slopeLight, 0.0, 1.15), 1.35);
    float upperColumns = smoothstep(-0.26, 0.42, p.y + p.x * 0.14);
    float ionSheen = razorCrest * directionalHit * upperColumns * (0.5 + 0.7 * wisps);
    col += uIonCyanColor * clamp(ionSheen * 0.95, 0.0, 0.82);

    // Micro-incandescência carmesim super localizada nos 3 berçários protoestelares pontuais
    float emb1 = exp(-length(p - vec2(-0.37, 0.27)) * 32.0);
    float emb2 = exp(-length(p - vec2(-0.05, 0.71)) * 36.0);
    float emb3 = exp(-length(p - vec2(0.29, 0.33)) * 34.0);
    col += uCrimsonEmbed * (emb1 * 1.15 + emb2 * 0.95 + emb3 * 1.05) * (0.55 + 0.65 * ridgesHi) * 0.95;

    col *= mix(0.90, 1.05, 0.5 - 0.38 * uSliceDepth);

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(5.0, 26.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.05, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float finalAlpha = clamp(
      alphaShape * mix(0.48, 0.97, clamp(deepMass * 1.2, 0.0, 1.0)) * uOpacity * nearFade * grazingFade,
      0.0,
      0.97
    );
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(col, finalAlpha);
  }
`;

// ============================================================================
// 3. PLUMAS DE FOTOEVAPORAÇÃO DIRECIONAL SUTIL (AdditiveBlending super contido)
//    Apenas fiapos tênues azul-ciano evaporando das pontas superiores na direção da luz
// ============================================================================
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
    float edgeDist = length((p - vec2(-0.04, 0.05)) * vec2(0.9, 0.9));
    float frameMask = pow(smoothstep(1.0, 0.5, edgeDist), 1.4);
    if (frameMask <= 0.001) discard;

    vec2 drift = vec2(uTime * 0.0018, -uTime * 0.0028);
    vec2 seedOff = vec2(uSliceSeed * 3.1, uSliceSeed * 1.7);

    vec2 warp = vec2(fbm6(p * 3.2 + seedOff) - 0.5, fbm6(p * 3.2 + seedOff + 3.7) - 0.5);
    vec2 pw = p + warp * 0.11;

    float macro = evalMacroPillars(pw, 1.0, vec2(0.0), uSliceSeed);

    // Gradiente direcional: só existe no lado voltado para o topo/direita (luz UV), NUNCA contorna a coluna toda!
    vec2 lightDir = normalize(vec2(0.38, 0.92));
    float eps = 0.022;
    float macroSun = evalMacroPillars(pw + lightDir * eps, 1.0, vec2(0.0), uSliceSeed);
    float sunSideOnly = smoothstep(0.0, 1.1, (macro - macroSun) / eps);

    // Fiapos finos evaporando para cima logo fora das cristas iluminadas
    float stream = ridgedSharp(vec2(p.x * 9.5 - p.y * 4.5, p.y * 7.0) + warp * 1.5 - drift + seedOff);
    float outsideBody = 1.0 - smoothstep(-0.015, 0.012, macro);
    float plumeShell = exp(-pow((macro + 0.032) / 0.048, 2.0)) * outsideBody;

    float upperZone = smoothstep(-0.18, 0.48, p.y + p.x * 0.12);
    float wispIntensity = plumeShell * sunSideOnly * upperZone * pow(clamp(stream, 0.0, 1.0), 1.4);

    vec3 col = mix(uDeepBlueMist, uCyanMist, clamp(stream * 0.8, 0.0, 1.0)) * 0.55;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(5.0, 26.0, camDist);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazingFade = smoothstep(0.05, 0.28, abs(dot(normalize(vNormalWorld), V)));

    float alpha = clamp(wispIntensity * frameMask * uOpacity * nearFade * grazingFade, 0.0, 0.28);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// ============================================================================
// 4. MICRO-NÚCLEOS PROTOESTELARES VERMELHO-CARMESIM (quase pontuais, concentrados)
// ============================================================================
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

    // Núcleo pontual super concentrado + micro-jato bipolar fino Herbig-Haro em carmesim profundo
    float pin = exp(-r * 34.0);
    float rubyCore = exp(-r * 13.5);
    float subtleGlow = pow(max(0.0, 1.0 - r), 4.5) * 0.32;

    vec2 rotP = vec2(p.x * 0.72 - p.y * 0.69, p.x * 0.69 + p.y * 0.72);
    float microJet = exp(-abs(rotP.y) * 38.0) * exp(-abs(rotP.x) * 6.5) * 0.85;

    vec3 col = uPinColor * pin * 1.15
             + uCrimsonColor * (rubyCore * 1.45 + microJet * 1.3 + subtleGlow);
    col *= breath;

    float alpha = clamp((pin + rubyCore * 0.9 + microJet * 0.75 + subtleGlow) * breath, 0.0, 1.0);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// ============================================================================
// 5. ESTRELAS COM ESPÍCULAS DE DIFRAÇÃO JWST ULTRAFINAS E DELICADAS
// ============================================================================
const FINE_DIFFRACTION_STAR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uStarColor;
  varying vec2 vUv;

  float razorSpike(vec2 p, vec2 dir, float tightness, float decay) {
    float along = abs(dot(p, dir));
    float perp = abs(dot(p, vec2(-dir.y, dir.x)));
    // Raio capilar fino como agulha óptica
    return exp(-perp * tightness) * exp(-pow(along * decay, 0.88));
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float twinkle = 0.95 + 0.05 * sin(uTime * 1.05 + uPhase);

    // Ponto estelar minúsculo e nítido (sem halo gordo borrado)
    float pinpoint = exp(-r * 42.0);
    float tightAiry = exp(-r * 14.0) * 0.28;

    vec2 dVert = vec2(0.0, 1.0);
    vec2 dDiagA = vec2(0.8660254, 0.5);
    vec2 dDiagB = vec2(0.8660254, -0.5);
    vec2 dHoriz = vec2(1.0, 0.0);

    float spikes = razorSpike(p, dVert, 165.0, 3.2) * 0.82
                 + razorSpike(p, dDiagA, 165.0, 3.1) * 0.80
                 + razorSpike(p, dDiagB, 165.0, 3.1) * 0.80
                 + razorSpike(p, dHoriz, 210.0, 4.6) * 0.34;

    float edgeFade = smoothstep(1.0, 0.74, r);
    vec3 whiteHot = vec3(1.0, 0.99, 0.98);
    vec3 col = whiteHot * (pinpoint * 1.55 + spikes * 0.45) + uStarColor * (tightAiry + spikes * 0.72);
    col *= twinkle * edgeFade;

    float alpha = clamp((pinpoint + tightAiry + spikes * 0.85) * edgeFade, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Campo denso de centenas de micro-estrelas pontuais e nítidas (fundo + interior + frente)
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
    // Perfil estelar nítido e brilhante no centro com borda suave antisserrilhada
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
      new THREE.Color('#f2f8ff'), // branco cristalino
      new THREE.Color('#9cd0ff'), // azul jovem O/B
      new THREE.Color('#ffe1b0'), // dourado estelar
      new THREE.Color('#bddcff'), // azul-prata
      ...(allowReddened
        ? [
            new THREE.Color('#ffa05e'), // âmbar avermelhado pela poeira (extinção IR JWST)
            new THREE.Color('#eb6a38'), // cobre-rubi profundo visto através da borda translúcida
          ]
        : []),
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * bounds.x;
      positions[i * 3 + 1] = (rng() - 0.48) * bounds.y;
      positions[i * 3 + 2] = zRange[0] + rng() * (zRange[1] - zRange[0]);

      // Micro-estrelas finas e nítidas porém perfeitamente visíveis em 1080p/900p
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

  _buildMonument() {
    const rng = mulberry32(this.seed);
    const noiseTex = assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
    const span = this.scale;
    const unitPlane = this._trackGeo(new THREE.PlaneGeometry(1, 1));

    const volumeRoot = new THREE.Group();
    volumeRoot.rotation.set(0.03, -0.14, 0.01);
    this.object3D.add(volumeRoot);

    // ------------------------------------------------------------------------
    // A. CAMPO ESTELAR DE FUNDO (atrás dos pilares: bloqueado pelas partes opacas de carvão,
    //    mas brilhando nos vales entre as colunas e através das bordas translúcidas!)
    // ------------------------------------------------------------------------
    const backStars = this._createMicroStarLayer(
      rng,
      480,
      { x: span * 1.65, y: span * 1.45 },
      [-span * 0.34, -span * 0.17],
      2,
      true,
    );
    volumeRoot.add(backStars);

    // ------------------------------------------------------------------------
    // B. NÉVOA DE FUNDO AZUL PROFUNDA E DIFUSA (atrás e entre os pilares, integrando ao espaço)
    //    2 planos volumétricos largos em profundidade (sem contornar os pilares como neon!)
    // ------------------------------------------------------------------------
    const hazeConfigs = [
      { zNorm: -0.26, scale: 1.42, opacity: 0.56, rotZ: -0.08, seed: 0.31 },
      { zNorm: -0.15, scale: 1.24, opacity: 0.44, rotZ: 0.12, seed: 0.77 },
    ];
    hazeConfigs.forEach((hc, idx) => {
      const hazeMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: hc.seed },
            uOpacity: { value: hc.opacity },
            uDeepNavy: { value: new THREE.Color('#071629') },
            uSteelBlue: { value: new THREE.Color('#13395e') },
            uSoftTeal: { value: new THREE.Color('#226385') },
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
      hazeMesh.position.set(span * 0.02, span * 0.04, hc.zNorm * span);
      hazeMesh.rotation.z = hc.rotZ;
      hazeMesh.scale.set(span * hc.scale, span * hc.scale * 1.02, 1);
      hazeMesh.renderOrder = 4 + idx;
      volumeRoot.add(hazeMesh);
    });

    // ------------------------------------------------------------------------
    // C. PILHA VOLUMÉTRICA 3D DE POEIRA DENSA E ESCARPADA (NormalBlending, depthWrite: false)
    //    7 fatias em profundidade Z + 2 planos oblíquos para paralaxe 3D real
    // ------------------------------------------------------------------------
    const sliceConfigs = [
      { zNorm: -0.13, opacity: 0.48, rotY: -0.19, rotX: 0.04, scale: 1.03, seed: 0.13 },
      { zNorm: -0.082, opacity: 0.64, rotY: 0.13, rotX: -0.03, scale: 1.02, seed: 0.29 },
      { zNorm: -0.038, opacity: 0.80, rotY: -0.06, rotX: 0.02, scale: 1.0, seed: 0.47 },
      { zNorm: 0.0, opacity: 0.94, rotY: 0.0, rotX: 0.0, scale: 1.0, seed: 0.63 },
      { zNorm: 0.038, opacity: 0.78, rotY: 0.08, rotX: -0.02, scale: 0.99, seed: 0.79 },
      { zNorm: 0.082, opacity: 0.56, rotY: -0.14, rotX: 0.03, scale: 0.97, seed: 0.93 },
      { zNorm: 0.128, opacity: 0.38, rotY: 0.18, rotX: -0.04, scale: 0.95, seed: 1.09 },
    ];

    sliceConfigs.forEach((cfg, idx) => {
      const depthNorm = cfg.zNorm / 0.13;
      const dustMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uTime: { value: 0 },
            uSliceDepth: { value: depthNorm },
            uSliceSeed: { value: cfg.seed },
            uOpacity: { value: cfg.opacity },
            uCoalColor: { value: new THREE.Color('#060404') },
            uCoffeeColor: { value: new THREE.Color('#211008') },
            uCopperColor: { value: new THREE.Color('#803918') },
            uOldGoldColor: { value: new THREE.Color('#d69a4a') },
            uAmberVeilColor: { value: new THREE.Color('#b05d23') },
            uIonCyanColor: { value: new THREE.Color('#56c8e8') },
            uCrimsonEmbed: { value: new THREE.Color('#cc1429') },
          },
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
      sliceMesh.scale.set(span * cfg.scale, span * cfg.scale * 1.05, 1);
      sliceMesh.renderOrder = 10 + idx;
      volumeRoot.add(sliceMesh);
    });

    // 2 planos oblíquos laterais para volume 3D quando a sonda contorna de perfil
    [-0.82, 0.82].forEach((ang, idx) => {
      const sideDustMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNoise: { value: noiseTex },
            uTime: { value: 0 },
            uSliceDepth: { value: idx === 0 ? -0.35 : 0.35 },
            uSliceSeed: { value: 1.37 + idx * 0.43 },
            uOpacity: { value: 0.42 },
            uCoalColor: { value: new THREE.Color('#070404') },
            uCoffeeColor: { value: new THREE.Color('#211008') },
            uCopperColor: { value: new THREE.Color('#7a3516') },
            uOldGoldColor: { value: new THREE.Color('#cc9246') },
            uAmberVeilColor: { value: new THREE.Color('#a85820') },
            uIonCyanColor: { value: new THREE.Color('#56c8e8') },
            uCrimsonEmbed: { value: new THREE.Color('#c21327') },
          },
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
      obliqueMesh.scale.set(span * 0.7, span * 1.02, 1);
      obliqueMesh.renderOrder = 18 + idx;
      volumeRoot.add(obliqueMesh);
    });

    // ------------------------------------------------------------------------
    // D. FIAPOS DIRECIONAIS DE FOTOEVAPORAÇÃO SUTIL (apenas nas cristas superiores iluminadas)
    // ------------------------------------------------------------------------
    const wispMat = this._trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSliceSeed: { value: 0.63 },
          uOpacity: { value: 0.52 },
          uCyanMist: { value: new THREE.Color('#66d8f2') },
          uDeepBlueMist: { value: new THREE.Color('#215d96') },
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
    wispMesh.scale.set(span, span * 1.05, 1);
    wispMesh.renderOrder = 22;
    volumeRoot.add(wispMesh);

    // ------------------------------------------------------------------------
    // E. 3 MICRO-NÚCLEOS PROTOESTELARES VERMELHO-CARMESIM (pequenos e concentrados!)
    //    Escondidos nas extremidades mais finas das protuberâncias das colunas
    // ------------------------------------------------------------------------
    const rubyProtostars = [
      // 1. Ponta fina do esporão esquerdo da Coluna I (p = (-0.37, 0.27))
      { x: -0.185, y: 0.135, z: 0.018, size: 0.032, phase: 0.5 },
      // 2. Sub-pináculo superior da Coluna I (p = (-0.05, 0.71))
      { x: -0.026, y: 0.352, z: 0.012, size: 0.026, phase: 2.2 },
      // 3. Extremidade fina da Coluna II recortada (p = (0.29, 0.33))
      { x: 0.145, y: 0.166, z: -0.014, size: 0.028, phase: 4.1 },
    ];

    rubyProtostars.forEach((rk, idx) => {
      const knotMat = this._trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: rk.phase },
            uPinColor: { value: new THREE.Color('#ff8578') },
            uCrimsonColor: { value: new THREE.Color('#e60926') },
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
      knotMesh.position.set(rk.x * span, rk.y * span * 1.05, rk.z * span);
      knotMesh.scale.setScalar(span * rk.size);
      knotMesh.renderOrder = 30 + idx;
      volumeRoot.add(knotMesh);
      this.billboards.push(knotMesh);
    });

    // ------------------------------------------------------------------------
    // F. CAMPO ESTELAR INTEGRADO INTERNO + FRONTAL (centenas de micro-estrelas finas e nítidas)
    // ------------------------------------------------------------------------
    const embeddedAndFrontStars = this._createMicroStarLayer(
      rng,
      440,
      { x: span * 1.45, y: span * 1.32 },
      [-span * 0.12, span * 0.24],
      28,
      true,
    );
    volumeRoot.add(embeddedAndFrontStars);

    // ------------------------------------------------------------------------
    // G. 6 ESTRELAS MAIS BRILHANTES COM ESPÍCULAS DE DIFRAÇÃO JWST ULTRAFINAS
    // ------------------------------------------------------------------------
    const diffractionStars = [
      { x: -0.28, y: 0.36, z: 0.06, size: 0.072, color: '#a8d8ff', phase: 0.3 },
      { x: 0.05, y: 0.33, z: -0.04, size: 0.060, color: '#ffe6c4', phase: 1.7 },
      { x: 0.27, y: 0.26, z: 0.05, size: 0.078, color: '#8cc8ff', phase: 2.9 },
      { x: -0.03, y: 0.04, z: 0.08, size: 0.052, color: '#ffd29e', phase: 4.1 },
      { x: 0.34, y: -0.06, z: -0.04, size: 0.062, color: '#d4ebff', phase: 5.4 },
      { x: -0.38, y: -0.22, z: 0.09, size: 0.054, color: '#ffb980', phase: 3.3 },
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
      starMesh.position.set(ds.x * span, ds.y * span * 1.05, ds.z * span);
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
