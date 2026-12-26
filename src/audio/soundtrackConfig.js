// Configuração da trilha principal em arquivo (Creative Commons) e helpers
// puros para URL, fallback e pontos de loop. Sem dependência de AudioContext,
// para poder ser testado em Node.

export const SOUNDTRACK = {
  relativePath: 'audio/ultra-deep-field.mp3',
  fadeTau: 4.2,
  gain: 0.9,
  crossfadeSec: 2.8,
  silenceThreshold: 0.002,
  loopTailSec: 0.18,
  title: 'Ultra Deep Field',
  artist: 'Stellardrone',
  album: 'Light Years',
  year: 2013,
  license: 'CC BY 3.0 / CC BY 4.0',
  sourceUrl: 'https://stellardrone.bandcamp.com/album/light-years',
  archiveUrl: 'https://archive.org/details/Stellardrone-LightYears',
};

export const SOUNDTRACK_CREDIT =
  '“Ultra Deep Field” — Stellardrone · Light Years · CC BY 3.0 / CC BY 4.0';

export function resolvePublicAssetUrl(relativePath, baseUrl = './') {
  const path = String(relativePath || '')
    .replace(/^\.\//, '')
    .replace(/^\//, '');
  let base = baseUrl == null || baseUrl === '' ? './' : String(baseUrl);
  if (!base.endsWith('/')) base += '/';
  return `${base}${path}`;
}

export function getViteBaseUrl() {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) {
      return import.meta.env.BASE_URL;
    }
  } catch {
    // Node / ambientes sem import.meta.env
  }
  return './';
}

export function getSoundtrackUrl(baseUrl = getViteBaseUrl()) {
  return resolvePublicAssetUrl(SOUNDTRACK.relativePath, baseUrl);
}

export function isLikelyAudioResponse(response) {
  if (!response || !response.ok) return false;
  const headers = response.headers;
  const contentType = (
    (headers && typeof headers.get === 'function' && headers.get('content-type')) ||
    ''
  ).toLowerCase();
  if (contentType.includes('text/html')) return false;
  return true;
}

export function chooseMusicBackend(soundtrackStarted) {
  return soundtrackStarted ? 'soundtrack' : 'ambient-pad';
}

// Detecta a região útil da faixa: mantém o fade-in artístico no início e
// corta o silêncio longo do final, para o loop não abrir um buraco.
export function findLoopRegion(
  channelData,
  sampleRate,
  {
    threshold = SOUNDTRACK.silenceThreshold,
    tailSec = SOUNDTRACK.loopTailSec,
  } = {},
) {
  const duration = channelData && sampleRate ? channelData.length / sampleRate : 0;
  if (!channelData || !sampleRate || channelData.length === 0) {
    return { loopStart: 0, loopEnd: Math.max(0, duration), duration };
  }

  let last = channelData.length - 1;
  while (last > 0 && Math.abs(channelData[last]) < threshold) last -= 1;

  const loopStart = 0;
  const loopEnd = Math.min(duration, last / sampleRate + tailSec);
  const minSpan = Math.min(duration, 1);
  return {
    loopStart,
    loopEnd: Math.max(loopStart + minSpan, loopEnd),
    duration,
  };
}
