import * as THREE from 'three';

// Gera um mapa de ambiente (IBL) procedural via PMREMGenerator para dar
// reflexos especulares ricos (frios no zênite, âmbar sutil no horizonte e
// pontos estelares intensos) em materiais PBR antes mesmo de carregar um HDRI.
export function createSpaceEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#040611');

  // Domo suave com gradiente espacial para reflexos difusos/metálicos
  const domeGeo = new THREE.SphereGeometry(50, 32, 24);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    toneMapped: false,
    uniforms: {
      uTop: { value: new THREE.Color('#1c3564') },
      uMid: { value: new THREE.Color('#070b18') },
      uHorizon: { value: new THREE.Color('#2d1f3d') },
      uBottom: { value: new THREE.Color('#03040a') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 col = y >= 0.0
          ? mix(uMid, uTop, pow(max(0.0001, y), 0.65))
          : mix(uMid, uBottom, pow(max(0.0001, -y), 0.8));
        float horizonBand = exp(-abs(y) * 6.5);
        col += uHorizon * horizonBand * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Fontes luminosas HDR no domo para criar highlights especulares vivos em metais e cristais
  const accents = [
    { pos: [24, 30, 16], radius: 5.5, color: '#cfe8ff', intensity: 5.5 },
    { pos: [-28, 10, -20], radius: 7.0, color: '#ffc98b', intensity: 3.6 },
    { pos: [10, -22, -26], radius: 6.5, color: '#8b68ff', intensity: 3.0 },
    { pos: [-16, 26, 24], radius: 4.0, color: '#5fe0c9', intensity: 3.2 },
  ];

  const tempMeshes = [];
  for (const acc of accents) {
    const g = new THREE.SphereGeometry(acc.radius, 16, 16);
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(acc.color).multiplyScalar(acc.intensity),
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...acc.pos);
    envScene.add(mesh);
    tempMeshes.push({ g, m });
  }

  const renderTarget = pmrem.fromScene(envScene, 0.035);

  domeGeo.dispose();
  domeMat.dispose();
  for (const item of tempMeshes) {
    item.g.dispose();
    item.m.dispose();
  }
  pmrem.dispose();

  return renderTarget;
}
