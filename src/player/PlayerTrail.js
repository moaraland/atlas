import * as THREE from 'three';
import { LIGHT_CAPS, LIGHT_PULSE, LIGHT_HUSH } from '../data/lightStages.js';
import { getLightStageConfig } from '../core/VeilsAndLight.js';
import { damp, lerp } from '../utils/MathUtils.js';

// Rastro contínuo em fita 3D (camera-facing ribbon) com gradiente HDR:
// elimina o aspecto pontilhado em curvas rápidas e afina suavemente até desaparecer.

const NODE_COUNT = 84;
const MIN_STEP_DIST = 0.22;

const RIBBON_VERTEX = /* glsl */ `
  attribute vec3 aTangent;
  attribute float aSide;
  attribute float aAge;
  uniform float uLifeTime;
  uniform float uBaseWidth;
  varying float vLife;
  varying float vSide;

  void main() {
    float t = clamp(aAge / uLifeTime, 0.0, 1.0);
    vLife = 1.0 - t;
    vSide = aSide;

    vec4 mvCenter = modelViewMatrix * vec4(position, 1.0);
    vec3 viewTangent = normalize((modelViewMatrix * vec4(aTangent, 0.0)).xyz + vec3(0.0, 0.0, 0.0001));
    vec3 viewDir = normalize(-mvCenter.xyz);
    vec3 perp = normalize(cross(viewDir, viewTangent));

    // Afila na ponta antiga e também suaviza o nascimento logo atrás da sonda
    float taper = pow(max(0.0001, vLife), 1.35) * smoothstep(0.0, 0.06, t + 0.03);
    mvCenter.xyz += perp * aSide * uBaseWidth * taper;

    gl_Position = projectionMatrix * mvCenter;
  }
`;

const RIBBON_FRAGMENT = /* glsl */ `
  uniform vec3 uHotColor;
  uniform vec3 uTailColor;
  uniform float uSurge;
  uniform float uAlphaMult;
  varying float vLife;
  varying float vSide;

  void main() {
    if (vLife <= 0.001) discard;
    // Perfil transversal gaussiano: centro incandescente e bordas difusas sem serrilhado
    float core = exp(-vSide * vSide * 3.6);
    vec3 col = mix(uTailColor, uHotColor * (1.15 + uSurge * 0.85), pow(max(0.0001, vLife), 1.6) * core);
    float alpha = min(0.92, core * vLife * vLife * (0.62 + uSurge * 0.28) * uAlphaMult);
    gl_FragColor = vec4(col, alpha);
  }
`;

export class PlayerTrail {
  constructor(scene, bus = null) {
    this.scene = scene;
    this.nodes = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      this.nodes.push({
        pos: new THREE.Vector3(),
        age: 9999,
      });
    }
    this.initialized = false;
    this.stageConfig = getLightStageConfig(0);
    this.hushed = false;
    this.hushBlend = 0;

    this.lifeTime = this.stageConfig.trailBaseLifetime;
    this.surgeFactor = 0;
    this._curBaseWidth = this.stageConfig.trailBaseWidth;
    this._curAlphaMult = this.stageConfig.trailAlphaMult;
    this._curHotColor = new THREE.Color(this.stageConfig.trailHotColor);
    this._targetHotColor = new THREE.Color(this.stageConfig.trailHotColor);
    this._curTailColor = new THREE.Color(this.stageConfig.trailTailColor);
    this._targetTailColor = new THREE.Color(this.stageConfig.trailTailColor);
    this._warmHotColor = new THREE.Color(LIGHT_PULSE.warmHotColor);
    this._tmpHotColor = new THREE.Color();

    bus?.on('light-stage-changed', ({ stage }) => this.setLightStage(stage));
    bus?.on('hush-changed', (hushed) => this.setHushed(hushed));

    const vertCount = NODE_COUNT * 2;
    const positions = new Float32Array(vertCount * 3);
    const tangents = new Float32Array(vertCount * 3);
    const sides = new Float32Array(vertCount);
    const ages = new Float32Array(vertCount).fill(9999);

    for (let i = 0; i < NODE_COUNT; i++) {
      sides[i * 2] = -1;
      sides[i * 2 + 1] = 1;
      tangents[i * 6 + 2] = -1;
      tangents[i * 6 + 5] = -1;
    }

    const indices = [];
    for (let i = 0; i < NODE_COUNT - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setIndex(indices);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aTangent', new THREE.BufferAttribute(tangents, 3));
    this.geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    this.geometry.setAttribute('aAge', new THREE.BufferAttribute(ages, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uLifeTime: { value: this.stageConfig.trailBaseLifetime },
        uBaseWidth: { value: this.stageConfig.trailBaseWidth },
        uHotColor: { value: this._curHotColor.clone() },
        uTailColor: { value: this._curTailColor.clone() },
        uSurge: { value: 0 },
        uAlphaMult: { value: this.stageConfig.trailAlphaMult },
      },
      vertexShader: RIBBON_VERTEX,
      fragmentShader: RIBBON_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this._tmpTangent = new THREE.Vector3();
  }

  setLightStage(stage) {
    this.stageConfig = getLightStageConfig(stage);
    this._targetHotColor.set(this.stageConfig.trailHotColor);
    this._targetTailColor.set(this.stageConfig.trailTailColor);
  }

  setHushed(hushed) {
    this.hushed = Boolean(hushed);
  }

  _pushNode(position) {
    // Move o nó mais antigo para o topo e evita alocações por frame
    const recycled = this.nodes.pop();
    recycled.pos.copy(position);
    recycled.age = 0;
    this.nodes.unshift(recycled);
  }

  update(dt, position, surging, awakenPulse = 0) {
    if (!this.initialized) {
      for (const n of this.nodes) {
        n.pos.copy(position);
        n.age = 9999;
      }
      this.nodes[0].age = 0;
      this.initialized = true;
    }

    for (const n of this.nodes) {
      n.age += dt;
    }

    const headDist = this.nodes[0].pos.distanceTo(position);
    if (headDist >= MIN_STEP_DIST) {
      this._pushNode(position);
    } else {
      this.nodes[0].pos.copy(position);
      this.nodes[0].age = 0;
    }

    const cfg = this.stageConfig;
    const stageLambda = 2.6;
    const colorStep = 1 - Math.exp(-stageLambda * dt);

    this.hushBlend = damp(this.hushBlend, this.hushed ? 1 : 0, LIGHT_HUSH.dampLambda, dt);
    const surgeLife = Math.min(LIGHT_CAPS.trailMaxSurgeLifetime, cfg.trailSurgeLifetime);
    const targetLife = surging ? surgeLife : cfg.trailBaseLifetime;
    this.lifeTime += (targetLife - this.lifeTime) * Math.min(1, dt * 4);
    this.surgeFactor += ((surging ? 1 : 0) - this.surgeFactor) * Math.min(1, dt * 6);
    this._curBaseWidth = damp(this._curBaseWidth, cfg.trailBaseWidth, stageLambda, dt);
    const targetAlphaMult = cfg.trailAlphaMult * lerp(1, LIGHT_HUSH.trailAlphaMult, this.hushBlend);
    this._curAlphaMult = damp(this._curAlphaMult, targetAlphaMult, stageLambda, dt);
    this._curHotColor.lerp(this._targetHotColor, colorStep);
    this._curTailColor.lerp(this._targetTailColor, colorStep);

    this._tmpHotColor.copy(this._curHotColor);
    if (awakenPulse > 0) {
      this._tmpHotColor.lerp(this._warmHotColor, Math.min(1, awakenPulse * 0.8));
    }

    this.material.uniforms.uLifeTime.value = this.lifeTime;
    this.material.uniforms.uSurge.value = this.surgeFactor;
    this.material.uniforms.uBaseWidth.value = this._curBaseWidth + this.surgeFactor * 0.14;
    this.material.uniforms.uAlphaMult.value = this._curAlphaMult;
    this.material.uniforms.uHotColor.value.copy(this._tmpHotColor);
    this.material.uniforms.uTailColor.value.copy(this._curTailColor);

    const posAttr = this.geometry.getAttribute('position');
    const tanAttr = this.geometry.getAttribute('aTangent');
    const ageAttr = this.geometry.getAttribute('aAge');

    for (let i = 0; i < NODE_COUNT; i++) {
      const curr = this.nodes[i];
      const prev = this.nodes[Math.max(0, i - 1)];
      const next = this.nodes[Math.min(NODE_COUNT - 1, i + 1)];

      this._tmpTangent.subVectors(prev.pos, next.pos);
      if (this._tmpTangent.lengthSq() < 0.00001) {
        this._tmpTangent.set(0, 0, -1);
      } else {
        this._tmpTangent.normalize();
      }

      const pBase = i * 6;
      posAttr.array[pBase] = curr.pos.x;
      posAttr.array[pBase + 1] = curr.pos.y;
      posAttr.array[pBase + 2] = curr.pos.z;
      posAttr.array[pBase + 3] = curr.pos.x;
      posAttr.array[pBase + 4] = curr.pos.y;
      posAttr.array[pBase + 5] = curr.pos.z;

      tanAttr.array[pBase] = this._tmpTangent.x;
      tanAttr.array[pBase + 1] = this._tmpTangent.y;
      tanAttr.array[pBase + 2] = this._tmpTangent.z;
      tanAttr.array[pBase + 3] = this._tmpTangent.x;
      tanAttr.array[pBase + 4] = this._tmpTangent.y;
      tanAttr.array[pBase + 5] = this._tmpTangent.z;

      ageAttr.array[i * 2] = curr.age;
      ageAttr.array[i * 2 + 1] = curr.age;
    }

    posAttr.needsUpdate = true;
    tanAttr.needsUpdate = true;
    ageAttr.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.mesh);
  }
}
