import { VEILS } from '../data/veils.js';
import { LIGHT_STAGES } from '../data/lightStages.js';
import { clamp } from '../utils/MathUtils.js';

export function hexToHsl(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

function hueToRgb(p, q, t) {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

export function hslToHex(h, s, l) {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = clamp(s, 0, 1);
  const ll = clamp(l, 0, 1);

  let r;
  let g;
  let b;
  if (ss === 0) {
    r = ll;
    g = ll;
    b = ll;
  } else {
    const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
    const p = 2 * ll - q;
    r = hueToRgb(p, q, hh + 1 / 3);
    g = hueToRgb(p, q, hh);
    b = hueToRgb(p, q, hh - 1 / 3);
  }

  const toByte = (v) =>
    clamp(Math.round(v * 255), 0, 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function shiftHexColor(hex, hueShiftDeg, { maxLightness = 1, maxSaturation = 1 } = {}) {
  const { h, s, l } = hexToHsl(hex);
  let nextS = Math.min(s, maxSaturation);
  let nextL = Math.min(l, maxLightness);
  let out = hslToHex(h + hueShiftDeg, nextS, nextL);

  // Protege os tetos mesmo após quantização para 8 bits por canal
  let check = hexToHsl(out);
  if (check.l > maxLightness) {
    nextL = Math.max(0, maxLightness - 0.004);
    out = hslToHex(h + hueShiftDeg, nextS, nextL);
    check = hexToHsl(out);
  }
  if (check.s > maxSaturation) {
    nextS = Math.max(0, maxSaturation - 0.01);
    out = hslToHex(h + hueShiftDeg, nextS, nextL);
  }
  return out;
}

/**
 * Calcula o número do Véu (>= 1) a partir da distância acumulada de deriva.
 * Progressão monotônica com passo crescente até VEILS.maxStepDistance.
 */
export function getVeilForDistance(distance) {
  if (!Number.isFinite(distance) || distance <= 0) return 1;

  const { baseDistance, stepIncrease, maxStepDistance } = VEILS;
  let veil = 1;
  let remaining = distance;

  while (true) {
    const step = Math.min(baseDistance + (veil - 1) * stepIncrease, maxStepDistance);
    if (step >= maxStepDistance) {
      return veil + Math.floor(remaining / maxStepDistance);
    }
    if (remaining < step) return veil;
    remaining -= step;
    veil += 1;
  }
}

/**
 * Retorna a distância acumulada mínima necessária para alcançar um Véu.
 */
export function getDistanceForVeil(veil) {
  const v = Math.max(1, Math.floor(Number.isFinite(veil) ? veil : 1));
  const { baseDistance, stepIncrease, maxStepDistance } = VEILS;
  let total = 0;
  for (let i = 1; i < v; i += 1) {
    const step = Math.min(baseDistance + (i - 1) * stepIncrease, maxStepDistance);
    if (step >= maxStepDistance) {
      total += (v - i) * maxStepDistance;
      break;
    }
    total += step;
  }
  return total;
}

function clampRarities(rarities) {
  const epica = Math.min(rarities.epica, VEILS.maxEpicWeight);
  const overflow = rarities.epica - epica;
  return {
    comum: rarities.comum + overflow,
    raro: rarities.raro,
    epica,
  };
}

function clampAnomalies(anomalies) {
  return {
    shockwave: Math.min(anomalies.shockwave, VEILS.maxShockwaveChance),
    blackHole: Math.min(anomalies.blackHole, VEILS.maxBlackHoleChance),
    magnetar: Math.min(anomalies.magnetar, VEILS.maxMagnetarChance),
  };
}

/**
 * Retorna o perfil completo de atmosfera, áudio e geração de chunks para qualquer Véu (I..V e VI+).
 * Garante sempre tetos seguros de bloom, raridades, anomalias, luminosidade e saturação.
 */
export function getVeilProfile(veil) {
  const v = Math.max(1, Math.floor(Number.isFinite(veil) ? veil : 1));
  const profiles = VEILS.profiles;
  const veilFive = profiles[profiles.length - 1];

  if (v <= profiles.length) {
    const base = profiles[v - 1];
    return {
      veil: v,
      archetypeIndex: v - 1,
      hueShiftDeg: 0,
      background: base.background,
      fog: base.fog,
      fogDensity: base.fogDensity,
      hemiSky: base.hemiSky,
      hemiGround: base.hemiGround,
      hemiIntensity: base.hemiIntensity,
      keyColor: base.keyColor,
      keyIntensity: base.keyIntensity,
      rimColor: base.rimColor,
      rimIntensity: base.rimIntensity,
      nebula: [...base.nebula],
      bloomStrength: Math.min(base.bloomStrength, VEILS.maxBloomStrength),
      bloomHushed: Math.min(base.bloomHushed, VEILS.maxBloomHushed),
      rarities: clampRarities(base.rarities),
      anomalies: clampAnomalies(base.anomalies),
      audio: {
        ...base.audio,
        rootsHz: [...base.audio.rootsHz],
        noteEvery: [...base.audio.noteEvery],
      },
    };
  }

  // Ciclo harmônico VI+: cicla arquétipos II..V (índices 1..4) com leve deslocamento de matiz
  const cycleIndex = (v - 2) % 4;
  const archetypeIndex = 1 + cycleIndex;
  const base = profiles[archetypeIndex];
  const cycleLap = Math.floor((v - 2) / 4);
  const shifts = VEILS.cycleHueShifts;
  const rawShift = shifts[(cycleLap - 1) % shifts.length];
  const hueShiftDeg = clamp(rawShift, -VEILS.maxHueShiftDeg, VEILS.maxHueShiftDeg);

  const bgShifted = shiftHexColor(base.background, hueShiftDeg, {
    maxLightness: VEILS.maxBgLightness,
  });

  return {
    veil: v,
    archetypeIndex,
    hueShiftDeg,
    background: bgShifted,
    fog: bgShifted,
    fogDensity: base.fogDensity,
    hemiSky: base.hemiSky,
    hemiGround: base.hemiGround,
    hemiIntensity: base.hemiIntensity,
    keyColor: base.keyColor,
    keyIntensity: base.keyIntensity,
    rimColor: shiftHexColor(base.rimColor, hueShiftDeg),
    rimIntensity: base.rimIntensity,
    nebula: base.nebula.map((hex) =>
      shiftHexColor(hex, hueShiftDeg, { maxSaturation: VEILS.maxNebulaSaturation }),
    ),
    bloomStrength: Math.min(base.bloomStrength, VEILS.maxBloomStrength),
    bloomHushed: Math.min(base.bloomHushed, VEILS.maxBloomHushed),
    // Em VI+, raridades e anomalias ficam travadas no teto seguro do Véu V
    rarities: clampRarities(veilFive.rarities),
    anomalies: clampAnomalies(veilFive.anomalies),
    audio: {
      ...base.audio,
      rootsHz: [...base.audio.rootsHz],
      noteEvery: [...base.audio.noteEvery],
    },
  };
}

/**
 * Calcula o Estágio de Ressonância de Luz (0..4) a partir da luz acumulada na visita.
 */
export function getLightStage(light) {
  if (!Number.isFinite(light) || light <= 0) return 0;
  let stage = 0;
  for (let i = 0; i < LIGHT_STAGES.length; i += 1) {
    if (light >= LIGHT_STAGES[i].threshold) {
      stage = i;
    } else {
      break;
    }
  }
  return stage;
}

export function getLightStageConfig(stage) {
  const maxIndex = LIGHT_STAGES.length - 1;
  const idx = clamp(Math.floor(Number.isFinite(stage) ? stage : 0), 0, maxIndex);
  return LIGHT_STAGES[idx];
}

export function toRoman(n) {
  if (!Number.isFinite(n) || n < 1) return `${n}`;
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return n <= numerals.length ? numerals[n - 1] : `${Math.floor(n)}`;
}

// ---------- Deduplicação determinística de relíquias na sessão (P-010 / 2A) ----------

export function makeRelicKey(chunkKey, relicIndex) {
  return `${chunkKey}:${relicIndex}`;
}

export class SessionRelicTracker {
  constructor() {
    this._collected = new Set();
  }

  markCollected(chunkKey, relicIndex) {
    this._collected.add(makeRelicKey(chunkKey, relicIndex));
  }

  markKeyCollected(relicKey) {
    if (typeof relicKey === 'string' && relicKey.length > 0) {
      this._collected.add(relicKey);
    }
  }

  isCollected(chunkKey, relicIndex) {
    return this._collected.has(makeRelicKey(chunkKey, relicIndex));
  }

  isKeyCollected(relicKey) {
    return this._collected.has(relicKey);
  }

  get size() {
    return this._collected.size;
  }

  clear() {
    this._collected.clear();
  }
}
