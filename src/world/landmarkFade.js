// Aplica fade em marcos grandes sem reescrever o visual de lente.

export function applyLandmarkFade(object3D, fade) {
  if (!object3D) return;
  const t = Math.min(1, Math.max(0, fade));
  object3D.visible = t > 0.02;
  object3D.traverse((child) => {
    const mats = child.material
      ? Array.isArray(child.material)
        ? child.material
        : [child.material]
      : [];
    for (const mat of mats) {
      if (!mat) continue;
      if (!mat.userData.fadeBase) {
        mat.userData.fadeBase = {
          uOpacity: mat.uniforms?.uOpacity ? mat.uniforms.uOpacity.value : null,
        };
      }
      if (mat.uniforms?.uOpacity && mat.userData.fadeBase.uOpacity != null) {
        mat.uniforms.uOpacity.value = mat.userData.fadeBase.uOpacity * t;
      }
      if (mat.uniforms?.uFade) {
        mat.uniforms.uFade.value = t;
      }
      if (typeof mat.opacity === 'number') {
        let unfaded = mat.opacity;
        if (
          mat.userData.fadeApplied &&
          Math.abs(mat.opacity - (mat.userData.lastFadedOpacity ?? -1)) < 1e-5
        ) {
          unfaded = mat.userData.unfadedOpacity ?? mat.opacity;
        }
        mat.userData.unfadedOpacity = unfaded;
        if (mat.transparent || t < 0.999) mat.transparent = true;
        mat.opacity = unfaded * t;
        mat.userData.lastFadedOpacity = mat.opacity;
        mat.userData.fadeApplied = true;
        mat.needsUpdate = true;
      }
    }
  });
}
