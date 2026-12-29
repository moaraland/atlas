import * as THREE from 'three';
import { PLANET_SUN, PLANET_LAYOUT } from '../data/planets.js';
import {
  fadeForDistance,
  jupiterBody,
  neptuneBody,
  placePlanetsInRegion,
  planetsNear,
} from './planetPlacement.js';
import { moonWorldPosition } from './planetOrbits.js';
import { resolveProximity } from './planetProximity.js';

const SUN = new THREE.Vector3(PLANET_SUN.x, PLANET_SUN.y, PLANET_SUN.z).normalize();

const BODY_VERT = `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * wp;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const BODY_FRAG = `
  uniform sampler2D uMap;
  uniform vec3 uSunDir;
  uniform float uNight;
  uniform vec3 uRim;
  uniform float uRimStrength;
  uniform float uFade;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uHasMap;
  uniform vec3 uFallback;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFogDepth;
  void main() {
    vec3 albedo = mix(uFallback, texture2D(uMap, vUv).rgb, uHasMap);
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    float ndotl = dot(N, normalize(uSunDir));
    float wrap = clamp((ndotl + 0.12) / 1.12, 0.0, 1.0);
    float day = pow(wrap, 0.78);
    float mu = max(dot(N, V), 0.0);
    float limb = mix(0.55, 1.0, pow(mu, 0.38));
    vec3 lit = albedo * (uNight + (1.0 - uNight) * day) * limb;
    float fres = pow(1.0 - mu, 4.0);
    lit += uRim * fres * uRimStrength * day;
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(lit, uFade);
  }
`;

const ATMO_VERT = `
  varying vec3 vN;
  varying vec3 vV;
  varying float vFogDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * wp;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const ATMO_FRAG = `
  uniform vec3 uSunDir;
  uniform vec3 uColor;
  uniform float uFade;
  uniform float uFogDensity;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFogDepth;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    float fres = pow(1.0 - abs(dot(N, V)), 3.6);
    float day = clamp(dot(N, normalize(uSunDir)) * 0.55 + 0.45, 0.0, 1.0);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    float alpha = fres * 0.28 * day * uFade * (1.0 - clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function makeBodyMaterial(night, rim, rimStrength, fallback) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: null },
      uSunDir: { value: SUN.clone() },
      uNight: { value: night },
      uRim: { value: new THREE.Color(rim) },
      uRimStrength: { value: rimStrength },
      uFade: { value: 1 },
      uFogColor: { value: new THREE.Color('#03040a') },
      uFogDensity: { value: 0.0011 },
      uHasMap: { value: 0 },
      uFallback: { value: new THREE.Color(fallback) },
    },
    vertexShader: BODY_VERT,
    fragmentShader: BODY_FRAG,
  });
}

function makeAtmoMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSunDir: { value: SUN.clone() },
      uColor: { value: new THREE.Color(color) },
      uFade: { value: 1 },
      uFogDensity: { value: 0.0011 },
    },
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
  });
}

function configureMap(texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export class PlanetaryBodies {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'planetary-bodies';
    scene.add(this.group);

    this.loader = new THREE.TextureLoader();
    this.textures = new Map();
    this.pendingMaps = new Map();
    this.jupiter = jupiterBody();
    this.neptune = neptuneBody();
    this.jupiterView = this._createBody(this.jupiter, 128, 84);
    this.moonViews = this.jupiter.moons.map((moon) => this._createMoon(moon));
    this.neptuneView = this._createBody(this.neptune, 120, 80);
    this.neptuneMoonViews = this.neptune.moons.map((moon) => this._createMoon(moon));
    this.giantSystems = [
      { body: this.jupiter, view: this.jupiterView, moonViews: this.moonViews },
      { body: this.neptune, view: this.neptuneView, moonViews: this.neptuneMoonViews },
    ];
    this.wandererViews = new Map();
    this.time = 0;
    this._fogColor = new THREE.Color('#03040a');
    this._fogDensity = 0.0011;
    this._proximity = [];
    this._moonScratch = { x: 0, y: 0, z: 0 };
  }

  _loadMap(url, material) {
    const cached = this.textures.get(url);
    if (cached) {
      material.uniforms.uMap.value = cached;
      material.uniforms.uHasMap.value = 1;
      return;
    }

    if (!this.pendingMaps.has(url)) this.pendingMaps.set(url, []);
    this.pendingMaps.get(url).push(material);
    if (this.textures.has(url)) return;

    this.textures.set(url, null);
    if (typeof Image === 'undefined') return;
    this.loader.load(
      url,
      (texture) => {
        const map = configureMap(texture);
        this.textures.set(url, map);
        const waiting = this.pendingMaps.get(url) || [];
        for (const mat of waiting) {
          mat.uniforms.uMap.value = map;
          mat.uniforms.uHasMap.value = 1;
        }
        this.pendingMaps.delete(url);
      },
      undefined,
      () => {
        this.textures.set(url, null);
        this.pendingMaps.delete(url);
      },
    );
  }

  _createBody(spec, widthSegs, heightSegs) {
    const fallback =
      spec.kind === 'iceGiant'
        ? '#1e5b9e'
        : spec.kind === 'ocean'
          ? '#2a5f9a'
          : spec.kind === 'rocky'
            ? '#8a4a32'
            : '#c4a882';
    const material = makeBodyMaterial(spec.night, spec.rim, spec.rimStrength, fallback);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(spec.radius, widthSegs, heightSegs),
      material,
    );
    mesh.scale.set(1, spec.oblate || 1, 1);
    mesh.rotation.z = spec.tilt || 0;
    mesh.rotation.y = spec.mapRotation || 0;
    mesh.position.set(spec.position.x, spec.position.y, spec.position.z);
    this.group.add(mesh);
    this._loadMap(spec.map, material);

    let atmosphere = null;
    if (spec.atmosphere) {
      const atmoMat = makeAtmoMaterial(spec.atmosphereColor || spec.rim);
      atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(spec.radius * (spec.atmosphereScale || 1.02), 64, 40),
        atmoMat,
      );
      atmosphere.scale.copy(mesh.scale);
      atmosphere.position.copy(mesh.position);
      this.group.add(atmosphere);
    }

    return { spec, mesh, material, atmosphere };
  }

  _createMoon(moon) {
    const material = makeBodyMaterial(moon.night, moon.rim || '#d8c8a8', 0.024, '#b7a48a');
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(moon.radius, 64, 42), material);
    mesh.rotation.y = moon.mapRotation || 0;
    this.group.add(mesh);
    this._loadMap(moon.map, material);
    return { spec: moon, mesh, material };
  }

  _syncFog(scene) {
    if (scene.fog && scene.fog.color) {
      this._fogColor.copy(scene.fog.color);
      this._fogDensity = scene.fog.density ?? this._fogDensity;
    }
  }

  _applyFade(view, fade) {
    view.material.uniforms.uFade.value = fade;
    view.material.uniforms.uFogColor.value.copy(this._fogColor);
    view.material.uniforms.uFogDensity.value = this._fogDensity;
    view.mesh.visible = fade > 0.01;
    if (view.atmosphere) {
      view.atmosphere.material.uniforms.uFade.value = fade;
      view.atmosphere.material.uniforms.uFogDensity.value = this._fogDensity;
      view.atmosphere.visible = fade > 0.01;
    }
  }

  _ensureWanderer(spec) {
    let view = this.wandererViews.get(spec.id);
    if (view) return view;
    view = this._createBody(spec, 96, 64);
    this.wandererViews.set(spec.id, view);
    return view;
  }

  _disposeView(view) {
    if (!view) return;
    if (view.spec?.map && this.pendingMaps.has(view.spec.map)) {
      const remaining = this.pendingMaps.get(view.spec.map).filter((mat) => mat !== view.material);
      if (remaining.length > 0) this.pendingMaps.set(view.spec.map, remaining);
      else this.pendingMaps.delete(view.spec.map);
    }
    if (view.mesh) {
      this.group.remove(view.mesh);
      view.mesh.geometry?.dispose();
    }
    view.material?.dispose();
    if (view.atmosphere) {
      this.group.remove(view.atmosphere);
      view.atmosphere.geometry?.dispose();
      view.atmosphere.material?.dispose();
    }
  }

  update(dt, elapsed, playerPosition, scene = this.scene) {
    this.time = elapsed;
    this._syncFog(scene);
    this._proximity.length = 0;

    for (const system of this.giantSystems) {
      const { body, view, moonViews } = system;
      const dist = Math.hypot(
        playerPosition.x - body.position.x,
        playerPosition.y - body.position.y,
        playerPosition.z - body.position.z,
      );
      const fade = fadeForDistance(dist);
      view.mesh.rotation.y = (body.mapRotation || 0) + elapsed * body.spin;
      this._applyFade(view, fade);

      if (fade > 0.01) {
        this._proximity.push({
          radius: body.radius,
          position: body.position,
        });
      }

      for (const moonView of moonViews) {
        const world = moonWorldPosition(
          body.position,
          moonView.spec,
          elapsed,
          this._moonScratch,
        );
        moonView.mesh.position.set(world.x, world.y, world.z);
        moonView.mesh.rotation.y = (moonView.spec.mapRotation || 0) + elapsed * moonView.spec.spin;
        this._applyFade(moonView, fade);
        if (fade > 0.01) {
          this._proximity.push({
            radius: moonView.spec.radius,
            position: { x: world.x, y: world.y, z: world.z },
          });
        }
      }
    }

    const nearby = planetsNear(playerPosition);
    const seen = new Set();
    for (const spec of nearby.wanderers) {
      seen.add(spec.id);
      const view = this._ensureWanderer(spec);
      const dist = Math.hypot(
        playerPosition.x - spec.position.x,
        playerPosition.y - spec.position.y,
        playerPosition.z - spec.position.z,
      );
      const fade = fadeForDistance(dist);
      view.mesh.rotation.y = (spec.mapRotation || 0) + elapsed * spec.spin;
      this._applyFade(view, fade);
      if (fade > 0.01) {
        this._proximity.push({ radius: spec.radius, position: spec.position });
      }
    }

    for (const [id, view] of this.wandererViews) {
      if (seen.has(id)) continue;
      this._disposeView(view);
      this.wandererViews.delete(id);
    }
  }

  resolvePlayerProximity(position, velocity, dt) {
    return resolveProximity(position, velocity, this._proximity, dt, PLANET_LAYOUT);
  }

  // A câmera segue a sonda com atraso; se ela entrar no corpo, empurra para fora.
  resolveCameraProximity(cameraPosition) {
    let touched = false;
    for (const body of this._proximity) {
      const keep = body.radius + 2.4;
      let dx = cameraPosition.x - body.position.x;
      let dy = cameraPosition.y - body.position.y;
      let dz = cameraPosition.z - body.position.z;
      let dist = Math.hypot(dx, dy, dz);
      if (dist >= keep) continue;
      if (dist < 1e-4) {
        dx = 1;
        dist = 1e-4;
      }
      const scale = keep / dist;
      cameraPosition.x = body.position.x + dx * scale;
      cameraPosition.y = body.position.y + dy * scale;
      cameraPosition.z = body.position.z + dz * scale;
      touched = true;
    }
    return touched;
  }

  getJupiter() {
    return this.jupiter;
  }

  getIceGiant() {
    return this.neptune;
  }

  findAnyWanderer() {
    return placePlanetsInRegion(-3, 3).wanderers[0] || null;
  }

  getVisibleWanderers() {
    return [...this.wandererViews.values()]
      .filter((view) => view.mesh.visible)
      .map((view) => view.spec);
  }

  getMoonWorldPositions(parentId = null) {
    const views =
      parentId === 'neptune'
        ? this.neptuneMoonViews
        : parentId === 'jupiter'
          ? this.moonViews
          : [...this.moonViews, ...this.neptuneMoonViews];
    return views.map((view) => ({
      id: view.spec.id,
      label: view.spec.label,
      radius: view.spec.radius,
      position: view.mesh.position.clone(),
    }));
  }
}
