import * as THREE from 'three';
import { VEILS } from '../data/veils.js';
import { getVeilProfile } from '../core/VeilsAndLight.js';
import { lerp } from '../utils/MathUtils.js';

function snapshotFromProfile(profile) {
  return {
    background: new THREE.Color(profile.background),
    fog: new THREE.Color(profile.fog),
    fogDensity: profile.fogDensity,
    hemiSky: new THREE.Color(profile.hemiSky),
    hemiGround: new THREE.Color(profile.hemiGround),
    hemiIntensity: profile.hemiIntensity,
    keyColor: new THREE.Color(profile.keyColor),
    keyIntensity: profile.keyIntensity,
    rimColor: new THREE.Color(profile.rimColor),
    rimIntensity: profile.rimIntensity,
    bloomStrength: profile.bloomStrength,
    bloomHushed: profile.bloomHushed,
  };
}

function cloneSnapshot(s) {
  return {
    background: s.background.clone(),
    fog: s.fog.clone(),
    fogDensity: s.fogDensity,
    hemiSky: s.hemiSky.clone(),
    hemiGround: s.hemiGround.clone(),
    hemiIntensity: s.hemiIntensity,
    keyColor: s.keyColor.clone(),
    keyIntensity: s.keyIntensity,
    rimColor: s.rimColor.clone(),
    rimIntensity: s.rimIntensity,
    bloomStrength: s.bloomStrength,
    bloomHushed: s.bloomHushed,
  };
}

/**
 * Interpola suavemente (~10 s, curva smoothstep) a atmosfera visual da cena
 * (fundo, névoa, iluminação 3-pontos e bloom) a cada mudança de Véu,
 * respeitando continuamente o estado Q (silêncio) sem clarões nem saltos.
 */
export class VeilAtmosphere {
  constructor({ scene, hemiLight, keyLight, rimLight, postFX, bus }) {
    this.scene = scene;
    this.hemiLight = hemiLight;
    this.keyLight = keyLight;
    this.rimLight = rimLight;
    this.postFX = postFX;
    this.hushed = false;

    const initial = snapshotFromProfile(getVeilProfile(1));
    this.current = initial;
    this.from = cloneSnapshot(initial);
    this.to = cloneSnapshot(initial);
    this.progress = 1;
    this.duration = VEILS.transitionDurationSec;

    this._applyCurrent();

    bus?.on('veil-changed', (veil) => this.setVeil(veil));
    bus?.on('hush-changed', (hushed) => this.setHushed(hushed));
  }

  setVeil(veil) {
    this.from = cloneSnapshot(this.current);
    this.to = snapshotFromProfile(getVeilProfile(veil));
    this.progress = 0;
  }

  setHushed(hushed) {
    this.hushed = Boolean(hushed);
    this._applyBloom();
  }

  update(dt) {
    if (this.progress >= 1) return;

    const step = this.duration > 0 ? dt / this.duration : 1;
    this.progress = Math.min(1, this.progress + Math.max(0, step));
    const t = this.progress;
    const s = t * t * (3 - 2 * t); // smoothstep

    this.current.background.lerpColors(this.from.background, this.to.background, s);
    this.current.fog.lerpColors(this.from.fog, this.to.fog, s);
    this.current.fogDensity = lerp(this.from.fogDensity, this.to.fogDensity, s);
    this.current.hemiSky.lerpColors(this.from.hemiSky, this.to.hemiSky, s);
    this.current.hemiGround.lerpColors(this.from.hemiGround, this.to.hemiGround, s);
    this.current.hemiIntensity = lerp(this.from.hemiIntensity, this.to.hemiIntensity, s);
    this.current.keyColor.lerpColors(this.from.keyColor, this.to.keyColor, s);
    this.current.keyIntensity = lerp(this.from.keyIntensity, this.to.keyIntensity, s);
    this.current.rimColor.lerpColors(this.from.rimColor, this.to.rimColor, s);
    this.current.rimIntensity = lerp(this.from.rimIntensity, this.to.rimIntensity, s);
    this.current.bloomStrength = lerp(this.from.bloomStrength, this.to.bloomStrength, s);
    this.current.bloomHushed = lerp(this.from.bloomHushed, this.to.bloomHushed, s);

    this._applyCurrent();
  }

  _applyBloom() {
    if (!this.postFX) return;
    const target = this.hushed
      ? Math.min(this.current.bloomHushed, VEILS.maxBloomHushed)
      : Math.min(this.current.bloomStrength, VEILS.maxBloomStrength);
    this.postFX.setBloomTarget(target);
  }

  _applyCurrent() {
    if (this.scene.background && this.scene.background.isColor) {
      this.scene.background.copy(this.current.background);
    }
    if (this.scene.fog) {
      this.scene.fog.color.copy(this.current.fog);
      this.scene.fog.density = this.current.fogDensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(this.current.hemiSky);
      this.hemiLight.groundColor.copy(this.current.hemiGround);
      this.hemiLight.intensity = this.current.hemiIntensity;
    }
    if (this.keyLight) {
      this.keyLight.color.copy(this.current.keyColor);
      this.keyLight.intensity = this.current.keyIntensity;
    }
    if (this.rimLight) {
      this.rimLight.color.copy(this.current.rimColor);
      this.rimLight.intensity = this.current.rimIntensity;
    }
    this._applyBloom();
  }
}
