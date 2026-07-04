import * as THREE from 'three';

// Fitas aurorais: cortinas de luz serpenteando ao longe, como se os corpos
// celestes (magnetar, buraco negro) tingissem o espaço-tempo ao redor.
// Cada fita é um plano longo cujos vértices ondulam no vertex shader; o
// fragment shader faz o gradiente vertical, as bandas fluindo e o fade das
// pontas. Tudo aditivo e discreto — cenário, não protagonista.

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uWaveAmp;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float along = uv.x * 6.2831;
    // serpenteia em duas frequências, como uma cortina ao vento solar
    pos.y += sin(along * 1.7 + uTime * 0.22 + uPhase) * uWaveAmp;
    pos.z += cos(along * 1.1 - uTime * 0.13 + uPhase * 2.0) * uWaveAmp * 0.7;
    pos.y += sin(along * 4.3 - uTime * 0.31 + uPhase) * uWaveAmp * 0.25;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    // gradiente vertical: base mais viva, topo dissolvendo (cortina auroral)
    float vertical = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.12, vUv.y);
    // fade suave nas duas pontas da fita
    float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    // bandas de luz fluindo lentamente ao longo da fita
    float bands = 0.6
      + 0.4 * sin(vUv.x * 21.0 - uTime * 0.5 + uPhase)
      * sin(vUv.x * 7.0 + uTime * 0.23);
    vec3 color = mix(uColorA, uColorB, vUv.y + 0.25 * sin(vUv.x * 9.0 + uTime * 0.15));
    gl_FragColor = vec4(color, vertical * ends * bands * uOpacity);
  }
`;

const RIBBONS = [
  {
    colorA: '#3fd9a4', colorB: '#3f8fd9', // verde -> azul (aurora clássica)
    dir: new THREE.Vector3(-0.55, 0.42, 0.72), roll: 0.4,
    length: 760, height: 110, dist: 0.86, waveAmp: 34, opacity: 0.34, phase: 0,
  },
  {
    colorA: '#8f5cd9', colorB: '#d95ca8', // violeta -> rosa (eco do magnetar)
    dir: new THREE.Vector3(0.75, 0.3, 0.58), roll: -0.7,
    length: 620, height: 85, dist: 0.94, waveAmp: 26, opacity: 0.26, phase: 2.4,
  },
  {
    colorA: '#3fbcd9', colorB: '#5c74d9', // ciano -> índigo
    dir: new THREE.Vector3(0.1, -0.48, -0.87), roll: 1.1,
    length: 700, height: 95, dist: 0.9, waveAmp: 30, opacity: 0.22, phase: 4.4,
  },
];

const SKY_RADIUS = 640;

export class Auroras {
  constructor(scene) {
    this.group = new THREE.Group();
    this.materials = [];

    for (const spec of RIBBONS) {
      const geometry = new THREE.PlaneGeometry(spec.length, spec.height, 96, 1);
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: spec.phase },
          uWaveAmp: { value: spec.waveAmp },
          uColorA: { value: new THREE.Color(spec.colorA) },
          uColorB: { value: new THREE.Color(spec.colorB) },
          uOpacity: { value: spec.opacity },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      });
      this.materials.push(material);

      const ribbon = new THREE.Mesh(geometry, material);
      ribbon.frustumCulled = false;
      ribbon.position.copy(spec.dir.clone().normalize().multiplyScalar(SKY_RADIUS * spec.dist));
      ribbon.lookAt(0, 0, 0);
      ribbon.rotateZ(spec.roll);
      this.group.add(ribbon);
    }

    scene.add(this.group);
  }

  dispose() {
    this.materials.forEach((m) => m.dispose());
    this.group.children.forEach((child) => {
      if (child.geometry) child.geometry.dispose();
    });
  }

  update(cameraPosition, elapsed) {
    this.group.position.copy(cameraPosition);
    for (const material of this.materials) {
      material.uniforms.uTime.value = elapsed;
    }
  }
}
