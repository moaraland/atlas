import * as THREE from 'three';
import { PALETTE, CAMERA, RENDER } from '../constants.js';
import { createSpaceEnvironment } from './SpaceEnvironment.js';

const KEY_LIGHT_OFFSET = new THREE.Vector3(12, 18, 10);

export function createSceneSetup(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.background);
  scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0011);

  const camera = new THREE.PerspectiveCamera(
    CAMERA.fov,
    window.innerWidth / window.innerHeight,
    CAMERA.near,
    CAMERA.far,
  );
  camera.position.set(0, CAMERA.followHeight, CAMERA.followDistance);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // O antialiasing real é feito via SMAAPass no EffectComposer
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = RENDER.exposure;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Ambiente IBL procedural para reflexos PBR imediatos (substituível por HDRI externo)
  const envRT = createSpaceEnvironment(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.05;

  // Iluminação espacial coerente em mundo infinito:
  // 1) HemisphereLight para preenchimento suave azulado vs contra-luz violeta escura
  const hemiLight = new THREE.HemisphereLight(0x9ec0ff, 0x1c1433, 0.65);
  scene.add(hemiLight);

  // 2) DirectionalLight estelar acompanhando o jogador para auto-sombreamento PCFSoft
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
  keyLight.position.copy(KEY_LIGHT_OFFSET);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 60;
  const shadowExtent = 12;
  keyLight.shadow.camera.left = -shadowExtent;
  keyLight.shadow.camera.right = shadowExtent;
  keyLight.shadow.camera.top = shadowExtent;
  keyLight.shadow.camera.bottom = -shadowExtent;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);
  scene.add(keyLight.target);

  // 3) Rim light fria vinda do ângulo oposto para destacar silhuetas contra o vazio
  const rimLight = new THREE.DirectionalLight(0x5fb8ff, 0.85);
  rimLight.position.set(-14, -6, -12);
  scene.add(rimLight);
  scene.add(rimLight.target);

  function updateLightingFocus(targetPosition) {
    keyLight.position.copy(targetPosition).add(KEY_LIGHT_OFFSET);
    keyLight.target.position.copy(targetPosition);
    rimLight.position.copy(targetPosition).addScaledVector(KEY_LIGHT_OFFSET, -0.8);
    rimLight.target.position.copy(targetPosition);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER.maxPixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    scene,
    camera,
    renderer,
    hemiLight,
    keyLight,
    rimLight,
    envRenderTarget: envRT,
    updateLightingFocus,
  };
}
