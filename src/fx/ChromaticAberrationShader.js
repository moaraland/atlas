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

      // onda de impacto: um anel de distorção que atravessa a tela,
      // como a onda de choque passando através de você
      float band = dist - uShockRadius;
      float ripple = sin(band * 46.0) * exp(-abs(band) * 14.0);
      uv += dir * ripple * 0.02 * uShockAmp;

      // balanço "zonzo" contínuo enquanto desorientado: o mundo ondula devagar
      uv += vec2(
        sin(vUv.y * 9.0 + uTime * 1.9),
        cos(vUv.x * 8.0 + uTime * 1.6)
      ) * 0.005 * uIntensity;

      float baseAberr = 0.0012;
      float aberr = baseAberr + uIntensity * 0.014 * (0.35 + dist);
      vec2 offset = dir * aberr;

      float r = texture2D(tDiffuse, uv + offset).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - offset).b;
      vec3 color = vec3(r, g, b);

      float vignette = smoothstep(0.95, 0.3, dist);
      color *= mix(0.8, 1.0, vignette) * mix(1.0, 0.88, uIntensity * 0.6);

      // brilho suave acompanhando a crista da onda de impacto
      color += vec3(0.5, 0.35, 0.65) * abs(ripple) * 0.35 * uShockAmp;

      float grain = (hash(vUv + fract(uTime) * 13.37) - 0.5) * (0.02 + uIntensity * 0.05);
      color += grain;

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
