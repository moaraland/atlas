import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ChromaticAberrationShader } from './ChromaticAberrationShader.js';

export class PostFX {
  constructor(renderer, scene, camera) {
    // Sem MSAA no composer: numa iGPU (Intel UHD) o custo derruba o FPS de
    // ~35 para ~12; o serrilhado das linhas finas é disfarçado pelo grain e
    // pelo bloom. Bloom roda em meia resolução — visualmente idêntico
    // (é baixa frequência) e bem mais barato.
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),
      0.85, // strength
      0.55, // radius
      0.18, // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.aberrationPass = new ShaderPass(ChromaticAberrationShader);
    this.composer.addPass(this.aberrationPass);

    this.composer.addPass(new OutputPass());

    window.addEventListener('resize', () => {
      this.composer.setSize(window.innerWidth, window.innerHeight);
      this.bloomPass.setSize(window.innerWidth / 2, window.innerHeight / 2);
    });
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
