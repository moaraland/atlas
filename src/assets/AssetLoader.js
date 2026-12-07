import * as THREE from 'three';
import { ASSET_MANIFEST } from './manifest.js';

// Verifica silenciosamente se um arquivo estático existe em public/
// (descarta respostas HTML do fallback SPA do Vite quando o arquivo não existe).
async function assetExists(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) return false;
    return true;
  } catch {
    return false;
  }
}

class AssetLoader {
  constructor() {
    this.models = new Map(); // key -> { scene, unitScale }
    this.pbrSets = new Map(); // setName -> { map, normalMap, roughnessMap, metalnessMap }
    this.fxTextures = new Map(); // key -> THREE.Texture
    this.envRenderTarget = null;

    this._gltfLoader = null;
    this._gltfLoaderPromise = null;
    this._dracoLoader = null;
    this._texLoader = new THREE.TextureLoader();
  }

  async _getGltfLoader() {
    if (this._gltfLoader) return this._gltfLoader;
    if (!this._gltfLoaderPromise) {
      this._gltfLoaderPromise = Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
      ]).then(([{ GLTFLoader }, { DRACOLoader }]) => {
        const gltfLoader = new GLTFLoader();
        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath(ASSET_MANIFEST.dracoDecoderPath);
        gltfLoader.setDRACOLoader(dracoLoader);
        this._dracoLoader = dracoLoader;
        this._gltfLoader = gltfLoader;
        return gltfLoader;
      });
    }
    return this._gltfLoaderPromise;
  }

  // Descobre quais arquivos opcionais existem em public/ e carrega apenas os presentes.
  async loadOptionalAssets(renderer, onProgress) {
    const envUrls = ASSET_MANIFEST.environment;
    const modelEntries = Object.entries(ASSET_MANIFEST.models);
    const pbrEntries = Object.entries(ASSET_MANIFEST.pbrSets).flatMap(([setName, maps]) =>
      Object.entries(maps).map(([slot, url]) => ({ setName, slot, url })),
    );
    const fxEntries = Object.entries(ASSET_MANIFEST.fxTextures);

    const [envResults, modelResults, pbrResults, fxResults] = await Promise.all([
      Promise.all(envUrls.map((url) => assetExists(url))),
      Promise.all(modelEntries.map(([, url]) => assetExists(url))),
      Promise.all(pbrEntries.map(({ url }) => assetExists(url))),
      Promise.all(fxEntries.map(([, spec]) => assetExists(spec.url))),
    ]);

    const tasks = [];

    // 1. Ambiente HDRI / EXR (usa o primeiro encontrado)
    const foundEnvIdx = envResults.findIndex(Boolean);
    if (foundEnvIdx !== -1) {
      const envUrl = envUrls[foundEnvIdx];
      tasks.push(async () => {
        await this._loadEnvironment(envUrl, renderer);
      });
    }

    // 2. Modelos .glb
    modelEntries.forEach(([key, url], i) => {
      if (modelResults[i]) {
        tasks.push(async () => {
          await this._loadModel(key, url);
        });
      }
    });

    // 3. Conjuntos PBR
    pbrEntries.forEach(({ setName, slot, url }, i) => {
      if (pbrResults[i]) {
        tasks.push(async () => {
          const isColor = slot === 'map';
          const tex = await this._loadTexture(url, { srgb: isColor, repeat: true });
          if (!this.pbrSets.has(setName)) this.pbrSets.set(setName, {});
          this.pbrSets.get(setName)[slot] = tex;
        });
      }
    });

    // 4. Texturas FX / ruído
    fxEntries.forEach(([key, spec], i) => {
      if (fxResults[i]) {
        tasks.push(async () => {
          const tex = await this._loadTexture(spec.url, spec);
          this.fxTextures.set(key, tex);
        });
      }
    });

    const total = tasks.length;
    if (total === 0) {
      if (onProgress) onProgress(1, 0, 0);
      return { loadedCount: 0 };
    }

    let completed = 0;
    if (onProgress) onProgress(0, 0, total);

    await Promise.all(
      tasks.map(async (run) => {
        try {
          await run();
        } catch (err) {
          console.warn('[AssetLoader] Falha ao carregar asset opcional:', err);
        } finally {
          completed += 1;
          if (onProgress) onProgress(completed / total, completed, total);
        }
      }),
    );

    return {
      loadedCount: completed,
      hasEnvironment: Boolean(this.envRenderTarget),
      models: Array.from(this.models.keys()),
      fxTextures: Array.from(this.fxTextures.keys()),
    };
  }

  async _loadEnvironment(url, renderer) {
    const isExr = url.toLowerCase().endsWith('.exr');
    let loader;
    if (isExr) {
      const { EXRLoader } = await import('three/examples/jsm/loaders/EXRLoader.js');
      loader = new EXRLoader();
    } else {
      const { RGBELoader } = await import('three/examples/jsm/loaders/RGBELoader.js');
      loader = new RGBELoader();
    }
    const rawTex = await loader.loadAsync(url);
    rawTex.mapping = THREE.EquirectangularReflectionMapping;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(rawTex);

    rawTex.dispose();
    pmrem.dispose();

    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.envRenderTarget = rt;
  }

  async _loadModel(key, url) {
    const loader = await this._getGltfLoader();
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;

    // Centraliza o pivot na bounding box e calcula escala de normalização para 1 unidade
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const wrapper = new THREE.Group();
    root.position.sub(center);
    wrapper.add(root);

    wrapper.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.userData.sharedAsset = true;
        if (child.geometry) child.geometry.userData.sharedAsset = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            m.userData.sharedAsset = true;
          });
        }
      }
    });

    this.models.set(key, { template: wrapper, unitScale: 1 / maxDim });
  }

  async _loadTexture(url, { srgb = false, repeat = false } = {}) {
    const tex = await this._texLoader.loadAsync(url);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  getEnvironmentTexture() {
    return this.envRenderTarget ? this.envRenderTarget.texture : null;
  }

  getFxTexture(key) {
    return this.fxTextures.get(key) || null;
  }

  getNebulaTextures() {
    const list = [];
    const n1 = this.fxTextures.get('nebula01');
    const n2 = this.fxTextures.get('nebula02');
    if (n1) list.push(n1);
    if (n2) list.push(n2);
    return list;
  }

  getPbrMaterialProps(setName) {
    return this.pbrSets.get(setName) || {};
  }

  // Clona um modelo .glb normalizado para o diâmetro desejado (targetDiameter em unidades do mundo)
  instantiateModel(key, targetDiameter = 1.0, options = {}) {
    const entry = this.models.get(key);
    if (!entry) return null;

    const instance = entry.template.clone(true);
    instance.scale.setScalar(entry.unitScale * targetDiameter);

    if (options.emissiveTint || options.fog === false) {
      instance.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const cloneMat = (m) => {
          const cloned = m.clone();
          cloned.userData.sharedAsset = false;
          if (options.fog === false) cloned.fog = false;
          if (options.emissiveTint && 'emissive' in cloned) {
            if (cloned.emissive.r === 0 && cloned.emissive.g === 0 && cloned.emissive.b === 0) {
              cloned.emissive.copy(options.emissiveTint);
              cloned.emissiveIntensity = 0.55 * (options.emissiveBoost || 1);
            } else {
              cloned.emissive.lerp(options.emissiveTint, 0.5);
              cloned.emissiveIntensity *= options.emissiveBoost || 1;
            }
          }
          return cloned;
        };
        child.material = Array.isArray(child.material)
          ? child.material.map(cloneMat)
          : cloneMat(child.material);
      });
    }

    return instance;
  }

  // Cria um InstancedMesh de asteroides/destroços para um chunk caso propAsteroid (.glb) exista
  createChunkPropsInstancedMesh(rng, origin, chunkSize, count = 12) {
    const entry = this.models.get('propAsteroid');
    if (!entry) return null;

    let firstMesh = null;
    entry.template.traverse((c) => {
      if (!firstMesh && c.isMesh) firstMesh = c;
    });
    if (!firstMesh) return null;

    const instanced = new THREE.InstancedMesh(firstMesh.geometry, firstMesh.material, count);
    instanced.castShadow = true;
    instanced.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(
        origin.x + rng() * chunkSize,
        origin.y + rng() * chunkSize,
        origin.z + rng() * chunkSize,
      );
      dummy.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
      const scale = entry.unitScale * (2.2 + rng() * 9.5);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
    return instanced;
  }

  dispose() {
    if (this._dracoLoader) this._dracoLoader.dispose();
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    for (const tex of this.fxTextures.values()) tex.dispose();
    for (const set of this.pbrSets.values()) {
      Object.values(set).forEach((t) => t.dispose());
    }
  }
}

export const assetLoader = new AssetLoader();
