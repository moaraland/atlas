import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { LENSING } from '../constants.js';
import { GravitationalLensingShader } from './gravitationalLensing.js';

export class GravitationalLensingPass extends Pass {
  constructor() {
    super();
    this.needsSwap = true;
    this.uniforms = THREE.UniformsUtils.clone(GravitationalLensingShader.uniforms);
    this.material = new THREE.ShaderMaterial({
      name: GravitationalLensingShader.name,
      uniforms: this.uniforms,
      vertexShader: GravitationalLensingShader.vertexShader,
      fragmentShader: GravitationalLensingShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }

  setDepthTexture(texture) {
    this.uniforms.tDepth.value = texture;
  }

  setCameraPlanes(near, far) {
    this.uniforms.uNear.value = near;
    this.uniforms.uFar.value = far;
  }

  setAspect(aspect) {
    this.uniforms.uAspect.value = aspect;
  }

  setLenses(lenses) {
    const count = Math.min(lenses.length, LENSING.maxLenses);
    this.uniforms.uLensCount.value = count;
    for (let i = 0; i < LENSING.maxLenses; i += 1) {
      const lens = lenses[i];
      if (!lens) {
        this.uniforms.uLensFade.value[i] = 0;
        this.uniforms.uLensEinstein.value[i] = 0;
        continue;
      }
      this.uniforms.uLensCenter.value[i].set(lens.uvX, lens.uvY);
      this.uniforms.uLensEinstein.value[i] = lens.einsteinUv;
      this.uniforms.uLensHorizon.value[i] = lens.horizonUv;
      this.uniforms.uLensInfluence.value[i] = lens.influenceUv;
      this.uniforms.uLensDistance.value[i] = lens.distance;
      this.uniforms.uLensWorldHorizon.value[i] = lens.horizonRadius;
      this.uniforms.uLensFade.value[i] = lens.fade;
    }
    this.enabled = count > 0;
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    if (readBuffer.depthTexture) {
      this.uniforms.tDepth.value = readBuffer.depthTexture;
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (this.clear) renderer.clear();
    this.fsQuad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.fsQuad.dispose();
  }
}

export class ForegroundRestorePass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = true;
    this.copyMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.copyMaterial);
    this._savedMask = 0;
  }

  render(renderer, writeBuffer, readBuffer) {
    this.copyMaterial.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    renderer.clear();
    this.fsQuad.render(renderer);

    const previousAutoClear = renderer.autoClear;
    const previousBackground = this.scene.background;
    const previousFog = this.scene.fog;
    renderer.autoClear = false;
    this.scene.background = null;
    this.scene.fog = null;
    this._savedMask = this.camera.layers.mask;
    renderer.clearDepth();
    // Buracos negros ficam fora do passe de lente e voltam nítidos por cima do fundo dobrado.
    this.camera.layers.set(LENSING.blackHoleLayer);
    renderer.render(this.scene, this.camera);
    this.camera.layers.set(LENSING.foregroundLayer);
    renderer.render(this.scene, this.camera);
    this.camera.layers.mask = this._savedMask;
    this.scene.background = previousBackground;
    this.scene.fog = previousFog;
    renderer.autoClear = previousAutoClear;
  }

  dispose() {
    this.copyMaterial.dispose();
    this.fsQuad.dispose();
  }
}
