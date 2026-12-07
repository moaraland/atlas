// Diário local em localStorage com separação estrita entre sessão atual (fresca
// no Véu I / Estágio 0) e histórico persistido entre visitas (coleção, véu mais
// distante e descobertas). Degrada silenciosamente para memória se localStorage
// estiver indisponível, bloqueado, cheio ou corrompido.

const DEFAULT_STORAGE_KEY = 'atlas-drift:journal:v1';
const SCHEMA_VERSION = 1;
const MAX_STORED_DISCOVERIES = 200;
const VALID_RARITIES = new Set(['comum', 'raro', 'epica']);

function resolveDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Acesso a window.localStorage pode lançar SecurityError em abas restritas
  }
  return null;
}

function emptyCounts() {
  return { comum: 0, raro: 0, epica: 0 };
}

function isValidCount(v) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

function parsePersistedPayload(raw) {
  const data = JSON.parse(raw);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Estrutura inválida');
  }
  if (data.version !== SCHEMA_VERSION) {
    throw new Error('Versão inválida');
  }
  if (
    typeof data.furthestVeil !== 'number' ||
    !Number.isInteger(data.furthestVeil) ||
    data.furthestVeil < 1
  ) {
    throw new Error('furthestVeil inválido');
  }
  if (!data.counts || typeof data.counts !== 'object') {
    throw new Error('counts inválido');
  }
  const { comum, raro, epica } = data.counts;
  if (!isValidCount(comum) || !isValidCount(raro) || !isValidCount(epica)) {
    throw new Error('contadores inválidos');
  }
  if (!Array.isArray(data.discoveries)) {
    throw new Error('discoveries inválido');
  }

  const discoveries = [];
  for (const item of data.discoveries) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.name !== 'string' ||
      item.name.length === 0 ||
      !VALID_RARITIES.has(item.rarity)
    ) {
      throw new Error('descoberta inválida');
    }
    discoveries.push({ name: item.name, rarity: item.rarity });
  }

  return {
    furthestVeil: data.furthestVeil,
    counts: { comum, raro, epica },
    discoveries: discoveries.slice(-MAX_STORED_DISCOVERIES),
  };
}

export class JournalStorage {
  constructor(options = {}) {
    this._key = options.key || DEFAULT_STORAGE_KEY;
    this._storage = 'storage' in options ? options.storage : resolveDefaultStorage();
    this._persistent = false;

    this.furthestVeil = 1;
    this.counts = emptyCounts();
    this.priorDiscoveries = [];
    this.sessionDiscoveries = [];

    this._load();
  }

  _probePersistence() {
    if (!this._storage) return false;
    try {
      const probeKey = `${this._key}:__probe__`;
      this._storage.setItem(probeKey, '1');
      this._storage.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  _load() {
    if (!this._storage) {
      this._persistent = false;
      return;
    }

    try {
      const raw = this._storage.getItem(this._key);
      if (raw === null || raw === undefined) {
        // Verifica se escrita está liberada sem poluir o storage
        this._persistent = this._probePersistence();
        return;
      }

      const parsed = parsePersistedPayload(raw);
      this.furthestVeil = parsed.furthestVeil;
      this.counts = parsed.counts;
      this.priorDiscoveries = parsed.discoveries;
      this._persistent = true;
    } catch {
      // JSON corrompido ou erro de acesso: limpa entrada inválida silenciosamente e retesta persistência
      this._safeRemove();
      this.furthestVeil = 1;
      this.counts = emptyCounts();
      this.priorDiscoveries = [];
      this.sessionDiscoveries = [];
      this._persistent = this._probePersistence();
    }
  }

  _safeRemove() {
    if (!this._storage) return;
    try {
      this._storage.removeItem(this._key);
    } catch {
      // Silencioso: nunca lança erro não tratado
    }
  }

  _save() {
    if (!this._persistent || !this._storage) return false;
    try {
      const combined = [...this.priorDiscoveries, ...this.sessionDiscoveries].slice(
        -MAX_STORED_DISCOVERIES,
      );
      const payload = {
        version: SCHEMA_VERSION,
        furthestVeil: this.furthestVeil,
        counts: { ...this.counts },
        discoveries: combined,
      };
      this._storage.setItem(this._key, JSON.stringify(payload));
      return true;
    } catch {
      this._persistent = false;
      return false;
    }
  }

  isPersistent() {
    return this._persistent;
  }

  recordVeil(veil) {
    const v = Math.max(1, Math.floor(Number.isFinite(veil) ? veil : 1));
    if (v > this.furthestVeil) {
      this.furthestVeil = v;
      this._save();
    }
  }

  recordRelic(relic) {
    if (!relic || !VALID_RARITIES.has(relic.rarity) || typeof relic.name !== 'string') return;
    this.counts[relic.rarity] += 1;
    this.sessionDiscoveries.push({ name: relic.name, rarity: relic.rarity });
    if (this.sessionDiscoveries.length > MAX_STORED_DISCOVERIES) {
      this.sessionDiscoveries.splice(0, this.sessionDiscoveries.length - MAX_STORED_DISCOVERIES);
    }
    this._save();
  }

  getTotalCount() {
    return this.counts.comum + this.counts.raro + this.counts.epica;
  }

  hasClearableMemory(currentSessionVeil = 1) {
    const sessionVeil = Math.max(1, Math.floor(Number.isFinite(currentSessionVeil) ? currentSessionVeil : 1));
    return (
      this.getTotalCount() > 0 ||
      this.priorDiscoveries.length > 0 ||
      this.sessionDiscoveries.length > 0 ||
      this.furthestVeil > sessionVeil
    );
  }

  getSnapshot() {
    return {
      furthestVeil: this.furthestVeil,
      counts: { ...this.counts },
      totalCount: this.getTotalCount(),
      sessionDiscoveries: this.sessionDiscoveries.map((d) => ({ ...d })),
      priorDiscoveries: this.priorDiscoveries.map((d) => ({ ...d })),
      persistent: this._persistent,
    };
  }

  /**
   * Limpa toda a memória do diário sem alterar a sessão 3D em curso.
   * furthestVeil volta ao véu atual da deriva (ou I se não avançou).
   */
  clear(currentSessionVeil = 1) {
    const sessionVeil = Math.max(1, Math.floor(Number.isFinite(currentSessionVeil) ? currentSessionVeil : 1));
    this.furthestVeil = sessionVeil;
    this.counts = emptyCounts();
    this.priorDiscoveries = [];
    this.sessionDiscoveries = [];
    this._safeRemove();
  }
}
