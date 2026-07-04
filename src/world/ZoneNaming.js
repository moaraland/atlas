import { mulberry32, hashString } from '../core/Rng.js';
import { WORLD } from '../constants.js';

// Nomes de região gerados deterministicamente a partir das coordenadas da
// macro-zona (grupos de 3x3x3 chunks), ex.: "as dores escuras", "os ecos
// silenciosos" — mesmo espírito de "the dark aches" da referência.

const NOUNS = [
  ['dores', 'f'], ['fendas', 'f'], ['cinzas', 'f'], ['marés', 'f'],
  ['vozes', 'f'], ['ruínas', 'f'], ['brumas', 'f'], ['feridas', 'f'],
  ['ecos', 'm'], ['véus', 'm'], ['sussurros', 'm'], ['abismos', 'm'],
  ['jardins', 'm'], ['ossos', 'm'], ['espelhos', 'm'], ['destroços', 'm'],
];

const ADJECTIVES = {
  f: [
    'escuras', 'silenciosas', 'esquecidas', 'pálidas', 'lentas',
    'errantes', 'frias', 'antigas', 'vazias', 'serenas',
  ],
  m: [
    'escuros', 'silenciosos', 'esquecidos', 'pálidos', 'lentos',
    'errantes', 'frios', 'antigos', 'vazios', 'serenos',
  ],
};

const ZONE_SPAN = WORLD.chunkSize * 3;

export function getZoneName(position) {
  const zx = Math.floor(position.x / ZONE_SPAN);
  const zy = Math.floor(position.y / ZONE_SPAN);
  const zz = Math.floor(position.z / ZONE_SPAN);
  const rng = mulberry32(hashString(`zona:${zx}|${zy}|${zz}`));

  const [noun, gender] = NOUNS[Math.floor(rng() * NOUNS.length)];
  const adjective = ADJECTIVES[gender][Math.floor(rng() * ADJECTIVES[gender].length)];
  const article = gender === 'f' ? 'as' : 'os';
  return `${article} ${noun} ${adjective}`;
}

// Distância (em "anos-luz" fictícios) até o centro da zona atual — só um
// número evocativo para o HUD, como na referência.
export function getZoneDistance(position) {
  const cx = (Math.floor(position.x / ZONE_SPAN) + 0.5) * ZONE_SPAN;
  const cy = (Math.floor(position.y / ZONE_SPAN) + 0.5) * ZONE_SPAN;
  const cz = (Math.floor(position.z / ZONE_SPAN) + 0.5) * ZONE_SPAN;
  const d = Math.hypot(position.x - cx, position.y - cy, position.z - cz);
  return Math.round(d / 10);
}
