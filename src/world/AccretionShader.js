import * as THREE from 'three';
import { createFbmNoiseTexture } from '../utils/ProceduralTextures.js';
import { assetLoader } from '../assets/AssetLoader.js';

function getNoiseSampler() {
  return assetLoader.getFxTexture('noiseFbm') || createFbmNoiseTexture(256);
}

// Disco de acreção turbulento em espiral com Doppler beaming relativístico
// (um lado mais quente/azulado-branco em HDR, outro âmbar/avermelhado).
export function createAccretionDiskMaterial({ innerRadius = 0.27, outerRadius = 0.96, opacity = 0.92 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNoise: { value: getNoiseSampler() },
      uInner: { value: innerRadius },
      uOuter: { value: outerRadius },
      uOpacity: { value: opacity },
      uHotColor: { value: new THREE.Color('#fff2dc').multiplyScalar(2.4) },
      uMidColor: { value: new THREE.Color('#ff9642').multiplyScalar(1.45) },
      uCoolColor: { value: new THREE.Color('#7a2818') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uNoise;
      uniform float uInner;
      uniform float uOuter;
      uniform float uOpacity;
      uniform vec3 uHotColor;
      uniform vec3 uMidColor;
      uniform vec3 uCoolColor;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r < uInner * 0.85 || r > uOuter) discard;

        float angle = atan(p.y, p.x);
        // Velocidade kepleriana: regiões internas giram mais rápido e formam braços espirais
        float swirl = angle / 6.2831853 + 1.35 / (r + 0.18) - uTime * 0.085;
        vec2 uvA = vec2(fract(swirl * 2.0), r * 1.4 - uTime * 0.02);
        vec2 uvB = vec2(fract(swirl * 4.0 + 0.33), r * 2.7 + uTime * 0.03);

        float nA = texture2D(uNoise, uvA).r;
        float nB = texture2D(uNoise, uvB).g;
        float rings = 0.65 + 0.35 * sin((r - uInner) * 42.0 - nA * 5.0);
        float filaments = smoothstep(0.22, 0.88, nA * 0.62 + nB * 0.38) * rings;

        float innerMask = smoothstep(uInner * 0.92, uInner + 0.055, r);
        float outerMask = 1.0 - smoothstep(uOuter * 0.52, uOuter, r);
        float radialTemp = 1.0 - smoothstep(uInner, uOuter * 0.85, r);

        // Efeito Doppler: o lado que se aproxima brilha mais forte
        float doppler = 0.78 + 0.38 * cos(angle + 0.6);

        vec3 col = mix(uCoolColor, uMidColor, smoothstep(0.0, 0.58, radialTemp));
        col = mix(col, uHotColor, pow(max(0.0001, radialTemp), 2.4));
        col *= (0.55 + 0.85 * filaments) * doppler;

        float alpha = innerMask * outerMask * (0.35 + 0.65 * filaments) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}

// Esfera de horizonte de eventos 3D com borda Fresnel incandescente (anel de fótons)
export function createEventHorizonMaterial({ rimColor = '#ffe4bd', rimIntensity = 2.6 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: { value: new THREE.Color(rimColor).multiplyScalar(rimIntensity) },
      uFade: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      uniform float uFade;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        // Centro negro absoluto que absorve luz; borda fina HDR simulando dobra gravitacional
        float photonEdge = pow(max(0.0001, 1.0 - ndv), 5.5);
        vec3 col = uRimColor * photonEdge;
        gl_FragColor = vec4(col, uFade);
      }
    `,
    transparent: true,
    fog: false,
  });
}
