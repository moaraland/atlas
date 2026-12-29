import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ChromaticAberrationShader } from './ChromaticAberrationShader.js';
import { GravitationalLensingPass, ForegroundRestorePass } from './GravitationalLensingPass.js';
import { LENSING, RENDER } from '../constants.js';

function ensureDepthTexture(target, width, height) {
  if (!target.depthTexture) {
    const depthTexture = new THREE.DepthTexture(width, height);
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;
    target.depthTexture = depthTexture;
    return;
  }
  target.depthTexture.image.width = width;
  target.depthTexture.image.height = height;
  target.depthTexture.needsUpdate = true;
}

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.camera = camera;
    this.scene = scene;
    const pr = renderer.getPixelRatio();
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(width, height);
    this._attachComposerDepth();

    scene.traverse((obj) => {
      if (obj.isLight) {
        obj.layers.enable(LENSING.foregroundLayer);
        obj.layers.enable(LENSING.blackHoleLayer);
      }
    });

    // 1. Cena linear HDR (HalfFloatType no EffectComposer padrão r169)
    this.composer.addPass(new RenderPass(scene, camera));

    // 2. Lente gravitacional no fundo, antes do bloom, com profundidade da cena
    this.lensingPass = new GravitationalLensingPass();
    this.lensingPass.setCameraPlanes(camera.near, camera.far);
    this.lensingPass.setAspect(camera.aspect);
    this.composer.addPass(this.lensingPass);

    this.restorePass = new ForegroundRestorePass(scene, camera);
    this.restorePass.enabled = false;
    this.composer.addPass(this.restorePass);

    // 3. Bloom seletivo HDR em meia resolução (apenas valores > threshold brilham)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor((width * pr) / 2), Math.floor((height * pr) / 2)),
      RENDER.bloomStrength,
      RENDER.bloomRadius,
      RENDER.bloomThreshold,
    );
    this.composer.addPass(this.bloomPass);

    // 4. Tone mapping (ACESFilmic) + conversão linear -> sRGB
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 5. Antialiasing morfológico (SMAA) em sRGB — leve em iGPU e elimina serrilhado
    this.smaaPass = new SMAAPass(Math.floor(width * pr), Math.floor(height * pr));
    this.composer.addPass(this.smaaPass);

    // 6. Efeitos de tela em espaço perceptual (onda de choque, aberração, grade, vinheta, grain)
    this.aberrationPass = new ShaderPass(ChromaticAberrationShader);
    this.composer.addPass(this.aberrationPass);

    this.lensingEnabled = true;

    this._onResize = () => {
      const newPr = Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.composer.setPixelRatio(newPr);
      this.composer.setSize(w, h);
      this._attachComposerDepth();
      this.bloomPass.setSize(Math.floor((w * newPr) / 2), Math.floor((h * newPr) / 2));
      this.smaaPass.setSize(Math.floor(w * newPr), Math.floor(h * newPr));
      this.lensingPass.setAspect(w / Math.max(1, h));
    };
    window.addEventListener('resize', this._onResize);
  }

  _attachComposerDepth() {
    const pr = this.composer.renderer.getPixelRatio();
    const w = Math.floor(this.composer._width * pr);
    const h = Math.floor(this.composer._height * pr);
    ensureDepthTexture(this.composer.renderTarget1, w, h);
    ensureDepthTexture(this.composer.renderTarget2, w, h);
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

  setLensingEnabled(enabled) {
    this.lensingEnabled = Boolean(enabled);
    if (!this.lensingEnabled) {
      this.lensingPass.enabled = false;
      this.restorePass.enabled = false;
    }
  }

  setLenses(lenses) {
    this.lensingPass.setCameraPlanes(this.camera.near, this.camera.far);
    this.lensingPass.setAspect(this.camera.aspect);
    if (!this.lensingEnabled) {
      this.lensingPass.enabled = false;
      this.restorePass.enabled = false;
      return;
    }
    this.lensingPass.setLenses(lenses);
    this.restorePass.enabled = lenses.length > 0;
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.lensingPass.dispose();
    this.restorePass.dispose();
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
