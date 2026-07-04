export class GameState {
  constructor(bus) {
    this.bus = bus;
    this.light = 0;
    this.veil = 1;
    this.driftDistance = 0;
    this.counts = { comum: 0, raro: 0, epica: 0 };
    this.collectedLog = [];
  }

  addDrift(delta) {
    this.driftDistance += delta;
    const nextVeil = 1 + Math.floor(this.driftDistance / 900);
    if (nextVeil !== this.veil) {
      this.veil = nextVeil;
      this.bus.emit('veil-changed', this.veil);
    }
  }

  collectRelic(relic) {
    this.counts[relic.rarity] += 1;
    this.light += relic.lightValue;
    this.collectedLog.push({ name: relic.name, rarity: relic.rarity });
    if (this.collectedLog.length > 500) this.collectedLog.splice(0, this.collectedLog.length - 500);
    this.bus.emit('relic-collected', relic);
  }
}
