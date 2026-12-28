// Dados externos do Eixo A — Véus (I -> V + ciclo harmônico VI+).
// Valores calibrados conforme docs/sistemas/veus-e-luz.md e docs/02-arte.md (Opção A).
// Faixas sugeridas anotadas em comentário ao lado de cada parâmetro ajustável.

export const VEILS = {
  baseDistance: 2200, // faixa: 1600 - 2800 u (distância Véu I -> II)
  stepIncrease: 400, // faixa: 0 - 600 u (incremento por véu subsequente)
  maxStepDistance: 4200, // faixa: 3000 - 5000 u (teto entre véus altos)
  transitionDurationSec: 10.0, // faixa: 6.0 - 15.0 s (interpolação visual/sonora)

  // Tetos seguros de geração e pós-processamento (nunca ultrapassados, mesmo em VI+)
  maxShockwaveChance: 0.65, // faixa: 0.50 - 0.75
  maxBlackHoleChance: 0.12, // faixa: 0.06 - 0.18
  maxMagnetarChance: 0.15, // faixa: 0.08 - 0.22
  maxEpicWeight: 0.22, // faixa: 0.15 - 0.30
  maxBloomStrength: 0.76, // teto visual <= 0.78
  maxBloomHushed: 0.35, // teto visual <= 0.36

  // Parâmetros de segurança do ciclo VI+ (Ecos do Infinito)
  cycleHueShifts: [10, -10, 14, -14], // deslocamento determinístico em graus (clamp ±15°)
  maxHueShiftDeg: 15,
  maxBgLightness: 0.07, // luminosidade máxima de background/fog (<= 7%)
  maxNebulaSaturation: 0.55, // saturação máxima de nebula[] (<= 55%)

  // Perfis dos 5 arquétipos principais (índices 0..4 => Véus I..V)
  profiles: [
    {
      // Véu I — Limiar Azul (base v0.1.0)
      background: '#03040a',
      fog: '#03040a',
      fogDensity: 0.0011,
      hemiSky: '#9ec0ff',
      hemiGround: '#1c1433',
      hemiIntensity: 0.65,
      keyColor: '#fff1dc',
      keyIntensity: 2.1,
      rimColor: '#5fb8ff',
      rimIntensity: 0.85,
      nebula: ['#3d6ea8', '#5a86c4', '#7a9ad4', '#2f5f96'],
      bloomStrength: 0.68,
      bloomHushed: 0.32,
      rarities: { comum: 0.65, raro: 0.25, epica: 0.1 },
      anomalies: { shockwave: 0.5, blackHole: 0.07, magnetar: 0.07 },
      audio: {
        rootsHz: [55, 61.74, 49, 41.2], // A1, B1, G1, E1
        filterBase: 320,
        filterLfoDepth: 140,
        filterLfoRate: 0.045,
        noteEvery: [4, 11],
        noteGain: 0.12,
        octaveGain: 0.05,
        reverbGain: 0.55,
      },
    },
    {
      // Véu II — Bruma Turquesa
      background: '#030a0f',
      fog: '#030a0f',
      fogDensity: 0.0012,
      hemiSky: '#8ee4e0',
      hemiGround: '#12232c',
      hemiIntensity: 0.68,
      keyColor: '#ffebd0',
      keyIntensity: 2.05,
      rimColor: '#5fe0c9',
      rimIntensity: 0.9,
      nebula: ['#237c82', '#3aa8a0', '#5fe0c9', '#2f6f86'],
      bloomStrength: 0.7,
      bloomHushed: 0.33,
      rarities: { comum: 0.6, raro: 0.28, epica: 0.12 },
      anomalies: { shockwave: 0.54, blackHole: 0.08, magnetar: 0.09 },
      audio: {
        rootsHz: [61.74, 65.41, 55, 49], // B1, C2, A1, G1
        filterBase: 380,
        filterLfoDepth: 155,
        filterLfoRate: 0.042,
        noteEvery: [3.5, 9.5],
        noteGain: 0.13,
        octaveGain: 0.055,
        reverbGain: 0.58,
      },
    },
    {
      // Véu III — Fendas Violeta
      background: '#070412',
      fog: '#070412',
      fogDensity: 0.00115,
      hemiSky: '#b49cff',
      hemiGround: '#201038',
      hemiIntensity: 0.64,
      keyColor: '#f6e8ff',
      keyIntensity: 2.15,
      rimColor: '#a478ff',
      rimIntensity: 0.95,
      nebula: ['#5d42a8', '#8c52b8', '#355396', '#b876c9'],
      bloomStrength: 0.72,
      bloomHushed: 0.34,
      rarities: { comum: 0.54, raro: 0.31, epica: 0.15 },
      anomalies: { shockwave: 0.58, blackHole: 0.11, magnetar: 0.11 },
      audio: {
        rootsHz: [49, 43.65, 41.2, 51.91], // G1, F1, E1, G#1
        filterBase: 300,
        filterLfoDepth: 130,
        filterLfoRate: 0.028,
        noteEvery: [4.5, 11.5],
        noteGain: 0.115,
        octaveGain: 0.048,
        reverbGain: 0.64,
      },
    },
    {
      // Véu IV — Maré Dourada (Opção A)
      background: '#040b0c',
      fog: '#040b0c',
      fogDensity: 0.001,
      hemiSky: '#9ed4c4',
      hemiGround: '#261d12',
      hemiIntensity: 0.7,
      keyColor: '#ffe4b5',
      keyIntensity: 2.2,
      rimColor: '#d4b172',
      rimIntensity: 0.9,
      nebula: ['#b88d4c', '#d4b172', '#8f6b3e', '#c9a066'],
      bloomStrength: 0.74,
      bloomHushed: 0.34,
      rarities: { comum: 0.48, raro: 0.34, epica: 0.18 },
      anomalies: { shockwave: 0.62, blackHole: 0.12, magnetar: 0.13 },
      audio: {
        rootsHz: [55, 65.41, 73.42, 49], // A1, C2, D2, G1
        filterBase: 410,
        filterLfoDepth: 150,
        filterLfoRate: 0.032,
        noteEvery: [5.5, 13],
        noteGain: 0.125,
        octaveGain: 0.06,
        reverbGain: 0.7,
      },
    },
    {
      // Véu V — Horizonte Antigo (Opção A — ápice 5–10 min e teto de geração)
      background: '#02050c',
      fog: '#02050c',
      fogDensity: 0.00078,
      hemiSky: '#cfe4ff',
      hemiGround: '#14192b',
      hemiIntensity: 0.72,
      keyColor: '#fff6e8',
      keyIntensity: 2.25,
      rimColor: '#a8d4ff',
      rimIntensity: 1.0,
      nebula: ['#4f77ad', '#c8b48a', '#7c6fb8', '#8ab4d6'],
      bloomStrength: 0.76,
      bloomHushed: 0.35,
      rarities: { comum: 0.42, raro: 0.36, epica: 0.22 },
      anomalies: { shockwave: 0.65, blackHole: 0.12, magnetar: 0.15 },
      audio: {
        rootsHz: [65.41, 73.42, 55, 82.41], // C2, D2, A1, E2
        filterBase: 460,
        filterLfoDepth: 165,
        filterLfoRate: 0.036,
        noteEvery: [4.5, 11],
        noteGain: 0.13,
        octaveGain: 0.075,
        reverbGain: 0.72,
      },
    },
  ],
};
