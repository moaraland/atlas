import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ChromaticAberrationShader } from './ChromaticAberrationShader.js';
import { RENDER } from '../constants.js';

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    const pr = renderer.getPixelRatio();
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(width, height);

    // 1. Cena linear HDR (HalfFloatType no EffectComposer padrão r169)
    this.composer.addPass(new RenderPass(scene, camera));

    // 2. Bloom seletivo HDR em meia resolução (apenas valores > threshold brilham)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor((width * pr) / 2), Math.floor((height * pr) / 2)),
      RENDER.bloomStrength,
      RENDER.bloomRadius,
      RENDER.bloomThreshold,
    );
    this.composer.addPass(this.bloomPass);

    // 3. Tone mapping (ACESFilmic) + conversão linear -> sRGB
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 4. Antialiasing morfológico (SMAA) em sRGB — leve em iGPU e elimina serrilhado
    this.smaaPass = new SMAAPass(Math.floor(width * pr), Math.floor(height * pr));
    this.composer.addPass(this.smaaPass);

    // 5. Efeitos de tela em espaço perceptual (onda de choque, aberração, grade, vinheta, grain)
    this.aberrationPass = new ShaderPass(ChromaticAberrationShader);
    this.composer.addPass(this.aberrationPass);

    this._onResize = () => {
      const newPr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.composer.setPixelRatio(newPr);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(Math.floor((w * newPr) / 2), Math.floor((h * newPr) / 2));
      this.smaaPass.setSize(Math.floor(w * newPr), Math.floor(h * newPr));
    };
    window.addEventListener('resize', this._onResize);
  }

  setAberrationIntensity(value) {
    this.aberrationPass.uniforms.uIntensity.value = value;
  }

  setShockRipple(radius, amplitude) {
    this.aberrationPass.uniforms.uShockRadius.value = radius;
    this.aberrationPass.uniforms.uShockAmp.value = amplitude;
  }

  setBloomTarget(strength) {
    this.bloomTarget = strength;
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.composer.dispose();
  }

  render(dt, elapsed) {
    if (this.bloomTarget !== undefined) {
      const current = this.bloomPass.strength;
      this.bloomPass.strength = current + (this.bloomTarget - current) * Math.min(1, dt * 1.5);
    }
    this.aberrationPass.uniforms.uTime.value = elapsed;
    this.composer.render(dt);
  }
}
