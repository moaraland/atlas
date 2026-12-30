import * as THREE from 'three';
import { PLANET_SUN, PLANET_LAYOUT } from '../data/planets.js';
import {
  fadeForDistance,
  jupiterBody,
  neptuneBody,
  placePlanetsInRegion,
  planetsNear,
  saturnBody,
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
  uniform float uFogScale;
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
    float effFog = uFogDensity * uFogScale;
    float fogFactor = 1.0 - exp(-effFog * effFog * vFogDepth * vFogDepth);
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
  uniform float uFogScale;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFogDepth;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    float fres = pow(1.0 - abs(dot(N, V)), 3.6);
    float day = clamp(dot(N, normalize(uSunDir)) * 0.55 + 0.45, 0.0, 1.0);
    float effFog = uFogDensity * uFogScale;
    float fogFactor = 1.0 - exp(-effFog * effFog * vFogDepth * vFogDepth);
    float alpha = fres * 0.28 * day * uFade * (1.0 - clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const RING_VERT = `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying float vFogDepth;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec4 mv = viewMatrix * wp;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

// Sistema de anéis translúcidos estilo Saturno / Cassini:
// - Anel C interno translúcido, Anel B creme-dourado luminoso, Divisão de Cassini aberta
//   e Anel A externo translúcido com fenda fina de Encke (sem listras de vinil).
// - Sombra 3D esferoidal exata do planeta projetada sobre o plano dos anéis.
const RING_FRAG = `
  uniform vec3 uSunDir;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetRadius;
  uniform float uOblate;
  uniform float uInnerRadius;
  uniform float uOuterRadius;
  uniform float uOpacity;
  uniform float uFade;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uFogScale;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying float vFogDepth;

  void main() {
    float r = length(vLocalPos.xy);
    float u = (r - uInnerRadius) / max(0.001, uOuterRadius - uInnerRadius);
    if (u < 0.0 || u > 1.0) discard;

    // Anel C (0.00..0.20): véu interno tênue em cinza-champanhe
    float cRing = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.17, 0.22, u)) * 0.16;

    // Anel B (0.20..0.555): faixa principal ampla e cremosa com modulação suave de larga escala
    float bEnv = smoothstep(0.18, 0.24, u) * (1.0 - smoothstep(0.525, 0.565, u));
    float bSubtle = 0.86
      + 0.10 * sin(u * 21.0 + 0.6)
      + 0.05 * sin(u * 47.0 - 1.2);
    float bRing = bEnv * (0.58 + 0.24 * smoothstep(0.24, 0.48, u)) * bSubtle;

    // Divisão de Cassini (0.555..0.635): fenda escura aberta entre os anéis B e A
    float cassiniFloor = smoothstep(0.555, 0.585, u) * (1.0 - smoothstep(0.605, 0.635, u)) * 0.025;

    // Anel A (0.635..0.955): gelo pálido translúcido com fenda fina de Encke (~0.875)
    float aEnv = smoothstep(0.625, 0.66, u) * (1.0 - smoothstep(0.92, 0.985, u));
    float encke = 1.0 - 0.72 * exp(-pow((u - 0.875) / 0.011, 2.0));
    float aSubtle = 0.92 + 0.08 * cos(u * 26.0 + 0.4);
    float aRing = aEnv * 0.46 * encke * aSubtle;

    // Anel F externo tênue (~0.985)
    float fRing = exp(-pow((u - 0.982) / 0.008, 2.0)) * 0.14;

    float tau = cRing + bRing + cassiniFloor + aRing + fRing;
    if (tau < 0.004) discard;

    // Cor radial: Anel C acinzentado-quente, Anel B marfim/ouro-pálido, Anel A gelo-pérola
    vec3 colC = vec3(0.62, 0.57, 0.50);
    vec3 colB = mix(vec3(0.86, 0.77, 0.62), vec3(0.95, 0.89, 0.77), smoothstep(0.22, 0.50, u));
    vec3 colA = vec3(0.82, 0.79, 0.73);
    vec3 baseCol = mix(colC, colB, smoothstep(0.17, 0.24, u));
    baseCol = mix(baseCol, colA, smoothstep(0.58, 0.66, u));

    // Sombra 3D esferoidal exata projetada pelo globo do planeta na direção anti-solar
    vec3 L = normalize(uSunDir);
    vec3 rel = vWorldPos - uPlanetCenter;
    vec3 scaledRel = vec3(rel.x, rel.y / max(0.5, uOblate), rel.z);
    vec3 scaledL = normalize(vec3(L.x, L.y / max(0.5, uOblate), L.z));
    float along = dot(scaledRel, scaledL);
    float perp = length(scaledRel - scaledL * along);
    float planetShadow = along < 0.0
      ? smoothstep(uPlanetRadius * 0.965, uPlanetRadius * 1.045, perp)
      : 1.0;

    // Espalhamento solar nos cristais de gelo (brilha tanto a favor quanto contra a luz)
    vec3 V = normalize(cameraPosition - vWorldPos);
    float sunPlane = abs(dot(normalize(vNormalWorld), L));
    float forwardScatter = pow(max(0.0, dot(-V, L)), 3.0) * 0.28;
    float phaseLight = (0.68 + 0.32 * smoothstep(0.02, 0.45, sunPlane)) + forwardScatter;

    vec3 lit = baseCol * phaseLight * mix(0.055, 1.0, planetShadow);

    float effFog = uFogDensity * uFogScale;
    float fogFactor = 1.0 - exp(-effFog * effFog * vFogDepth * vFogDepth);
    lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));

    // Suaviza levemente apenas quando a câmera cruza exatamente a lâmina de 0° para não serrilhar
    float edgeSoft = 0.72 + 0.28 * smoothstep(0.01, 0.14, abs(dot(normalize(vNormalWorld), V)));
    float alpha = clamp(tau * uOpacity * uFade * edgeSoft, 0.0, 0.92);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(lit, alpha);
  }
`;

function makeBodyMaterial(night, rim, rimStrength, fallback, fogScale = 0.85) {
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
      uFogScale: { value: fogScale },
      uHasMap: { value: 0 },
      uFallback: { value: new THREE.Color(fallback) },
    },
    vertexShader: BODY_VERT,
    fragmentShader: BODY_FRAG,
  });
}

function makeAtmoMaterial(color, fogScale = 0.85) {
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
      uFogScale: { value: fogScale },
    },
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
  });
}

function makeRingMaterial(spec, innerRadius, outerRadius, fogScale = 0.45) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uSunDir: { value: SUN.clone() },
      uPlanetCenter: {
        value: new THREE.Vector3(spec.position.x, spec.position.y, spec.position.z),
      },
      uPlanetRadius: { value: spec.radius },
      uOblate: { value: spec.oblate || 1 },
      uInnerRadius: { value: innerRadius },
      uOuterRadius: { value: outerRadius },
      uOpacity: { value: spec.rings.opacity ?? 0.9 },
      uFade: { value: 1 },
      uFogColor: { value: new THREE.Color('#03040a') },
      uFogDensity: { value: 0.0011 },
      uFogScale: { value: fogScale },
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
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
    this.saturn = saturnBody();
    this.neptune = neptuneBody();
    this.jupiterView = this._createBody(this.jupiter, 128, 84);
    this.moonViews = this.jupiter.moons.map((moon) => this._createMoon(moon, 0.45));
    this.saturnView = this._createBody(this.saturn, 128, 84);
    this.saturnMoonViews = this.saturn.moons.map((moon) => this._createMoon(moon, 0.45));
    this.neptuneView = this._createBody(this.neptune, 120, 80);
    this.neptuneMoonViews = this.neptune.moons.map((moon) => this._createMoon(moon, 0.45));
    this.giantSystems = [
      { body: this.jupiter, view: this.jupiterView, moonViews: this.moonViews },
      { body: this.saturn, view: this.saturnView, moonViews: this.saturnMoonViews },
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
        : spec.kind === 'ringedGiant'
          ? '#d9c396'
          : spec.kind === 'ocean'
            ? '#2a5f9a'
            : spec.kind === 'rocky'
              ? '#8a4a32'
              : '#c4a882';
    const fogScale = spec.landmark ? 0.45 : 0.85;
    const material = makeBodyMaterial(spec.night, spec.rim, spec.rimStrength, fallback, fogScale);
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
      const atmoMat = makeAtmoMaterial(spec.atmosphereColor || spec.rim, fogScale);
      atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(spec.radius * (spec.atmosphereScale || 1.02), 64, 40),
        atmoMat,
      );
      atmosphere.scale.copy(mesh.scale);
      atmosphere.position.copy(mesh.position);
      this.group.add(atmosphere);
    }

    let rings = null;
    if (spec.rings) {
      const innerR = spec.radius * (spec.rings.innerScale || 1.24);
      const outerR = spec.radius * (spec.rings.outerScale || 2.34);
      const ringMat = makeRingMaterial(spec, innerR, outerR, fogScale);
      rings = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 160, 4), ringMat);
      rings.position.copy(mesh.position);
      rings.rotation.order = 'ZXY';
      rings.rotation.x = Math.PI / 2 + (spec.rings.tiltX ?? 0.32);
      rings.rotation.z = spec.rings.tiltZ ?? -(spec.tilt || 0.42);
      rings.renderOrder = 6;
      this.group.add(rings);
    }

    return { spec, mesh, material, atmosphere, rings };
  }

  _createMoon(moon, fogScale = 0.6) {
    const material = makeBodyMaterial(moon.night, moon.rim || '#d8c8a8', 0.024, '#b7a48a', fogScale);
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
    if (view.rings) {
      view.rings.material.uniforms.uFade.value = fade;
      view.rings.material.uniforms.uFogColor.value.copy(this._fogColor);
      view.rings.material.uniforms.uFogDensity.value = this._fogDensity;
      view.rings.visible = fade > 0.01;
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
    if (view.rings) {
      this.group.remove(view.rings);
      view.rings.geometry?.dispose();
      view.rings.material?.dispose();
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

  getRingedGiant() {
    return this.saturn;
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
        : parentId === 'saturn'
          ? this.saturnMoonViews
          : parentId === 'jupiter'
            ? this.moonViews
            : [...this.moonViews, ...this.saturnMoonViews, ...this.neptuneMoonViews];
    return views.map((view) => ({
      id: view.spec.id,
      label: view.spec.label,
      radius: view.spec.radius,
      position: view.mesh.position.clone(),
    }));
  }
}
