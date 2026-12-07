import { getVeilForDistance, getLightStage } from './VeilsAndLight.js';

export class GameState {
  constructor(bus) {
    this.bus = bus;
    this.light = 0;
    this.lightStage = 0;
    this.veil = 1;
    this.driftDistance = 0;
    this.counts = { comum: 0, raro: 0, epica: 0 };
    this.collectedLog = [];
  }

  addDrift(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    this.driftDistance += delta;
    const nextVeil = getVeilForDistance(this.driftDistance);
    if (nextVeil > this.veil) {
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

    const nextStage = getLightStage(this.light);
    if (nextStage > this.lightStage) {
      const prevStage = this.lightStage;
      this.lightStage = nextStage;
      this.bus.emit('light-stage-changed', {
        stage: nextStage,
        prevStage,
        light: this.light,
      });
    }
  }
}
