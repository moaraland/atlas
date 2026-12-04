// Pass final em espaço perceptual (pós-OutputPass e pós-SMAA):
// aplica onda de choque, aberração cromática dinâmica (apenas quando
// desorientado), contraste cinematográfico sutil, vinheta e film grain calibrado.
export const ChromaticAberrationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uIntensity: { value: 0 },
    uTime: { value: 0 },
    uShockRadius: { value: 10 }, // raio (em uv) do anel de impacto; >2 = inativo
    uShockAmp: { value: 0 }, // amplitude do anel de impacto
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    uniform float uTime;
    uniform float uShockRadius;
    uniform float uShockAmp;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);
      vec2 dir = dist > 0.0001 ? normalize(center) : vec2(0.0);

      vec2 uv = vUv;

      // Onda de impacto: anel de distorção atravessando a tela
      float band = dist - uShockRadius;
      float ripple = sin(band * 46.0) * exp(-abs(band) * 14.0);
      uv += dir * ripple * 0.02 * uShockAmp;

      // Balanço "zonzo" contínuo enquanto desorientado
      if (uIntensity > 0.001) {
        uv += vec2(
          sin(vUv.y * 9.0 + uTime * 1.9),
          cos(vUv.x * 8.0 + uTime * 1.6)
        ) * 0.005 * uIntensity;
      }

      // Aberração cromática apenas durante impacto/desorientação para preservar nitidez no voo normal
      float aberr = (uIntensity * 0.014 + uShockAmp * 0.004) * (0.35 + dist);
      vec3 color;
      if (aberr > 0.00015) {
        vec2 offset = dir * aberr;
        float r = texture2D(tDiffuse, uv + offset).r;
        float g = texture2D(tDiffuse, uv).g;
        float b = texture2D(tDiffuse, uv - offset).b;
        color = vec3(r, g, b);
      } else {
        color = texture2D(tDiffuse, uv).rgb;
      }

      // Brilho violeta acompanhando a crista da onda de impacto
      color += vec3(0.52, 0.34, 0.72) * abs(ripple) * 0.32 * uShockAmp;

      // Curva sutil de contraste e riqueza tonal nas sombras espaciais
      color = clamp(color, 0.0, 1.0);
      color = mix(color, smoothstep(0.0, 1.0, color), 0.12);

      // Vinheta suave nas bordas
      float vignette = smoothstep(0.98, 0.32, dist);
      color *= mix(0.82, 1.0, vignette) * mix(1.0, 0.88, uIntensity * 0.6);

      // Grain sutil em espaço perceptual sRGB (sem estourar pretos)
      float grainAmp = 0.008 + uIntensity * 0.032;
      float grain = (hash(vUv * 512.0 + fract(uTime) * 13.37) - 0.5) * grainAmp;
      color = clamp(color + grain, 0.0, 1.0);

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
