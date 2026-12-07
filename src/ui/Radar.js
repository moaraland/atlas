import { getLightStageConfig } from '../core/VeilsAndLight.js';

const SIZE = 128;

export class Radar {
  constructor(root, bus) {
    this.wrap = document.createElement('div');
    this.wrap.className = 'radar-wrap';
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    this.wrap.appendChild(this.canvas);
    root.appendChild(this.wrap);
    this.ctx = this.canvas.getContext('2d');
    this.communeUntil = 0;
    this.stars = this._generateStars();

    const baseStage = getLightStageConfig(0);
    this.maxRange = baseStage.radarRange;
    this.communeRange = baseStage.communeRange;
    this.communeDurationMs = baseStage.communeDurationMs;

    bus?.on('action-commune', () => {
      this.communeUntil = performance.now() + this.communeDurationMs;
    });
    bus?.on('light-stage-changed', ({ stage }) => this.setLightStage(stage));
  }

  setLightStage(stage) {
    const cfg = getLightStageConfig(stage);
    this.maxRange = cfg.radarRange;
    this.communeRange = cfg.communeRange;
    this.communeDurationMs = cfg.communeDurationMs;
  }

  _generateStars() {
    const stars = [];
    for (let i = 0; i < 30; i++) {
      stars.push({
        x: Math.random() * SIZE,
        y: Math.random() * SIZE,
        r: 0.3 + Math.random() * 0.6,
        a: 0.1 + Math.random() * 0.3,
      });
    }
    return stars;
  }

  show() {
    this.wrap.classList.add('visible');
  }

  update(
    playerPosition,
    forward,
    relics,
    shockwaves = [],
    blackHoles = [],
    magnetars = [],
    monuments = [],
  ) {
    const ctx = this.ctx;
    const c = SIZE / 2;
    ctx.clearRect(0, 0, SIZE, SIZE);

    const communeLeft = this.communeUntil - performance.now();
    const communing = communeLeft > 0;
    const range = communing ? this.communeRange : this.maxRange;

    this._drawBackground(ctx, c);
    this._drawRing(ctx, c, communing, communeLeft);

    const headingAngle = Math.atan2(forward.x, forward.z);

    // Monumentos navegáveis próximos (desenhados primeiro e com baixíssima opacidade para manter relíquias 100% legíveis)
    const monumentSenseRange = range * 1.65;
    for (const mon of monuments) {
      const mx = mon.position.x - playerPosition.x;
      const mz = mon.position.z - playerPosition.z;
      const dist = Math.hypot(mx, mz);
      if (dist > monumentSenseRange) continue;
      let bearing = Math.atan2(mx, mz) - headingAngle;
      bearing = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      const radarR = Math.min(c - 7, (dist / monumentSenseRange) * (c - 7));
      const x = c + Math.sin(bearing) * radarR;
      const z = c - Math.cos(bearing) * radarR;
      ctx.save();
      ctx.beginPath();
      const glyphR = mon.category === 'nebula-monument' ? 4.5 : 3.5;
      ctx.arc(x, z, glyphR, 0, Math.PI * 2);
      ctx.strokeStyle = mon.chartColor || '#8fa7c9';
      ctx.globalAlpha = communing ? 0.28 : 0.18;
      ctx.lineWidth = 0.7;
      if (mon.category === 'nebula-monument') ctx.setLineDash([1.5, 2.5]);
      ctx.stroke();
      ctx.restore();
    }

    const items = [];
    for (const relic of relics) {
      if (relic.collected) continue;
      const rx = relic.position.x - playerPosition.x;
      const rz = relic.position.z - playerPosition.z;
      const dy = relic.position.y - playerPosition.y;
      const dist = Math.hypot(rx, rz);
      if (dist > range) continue;
      let bearing = Math.atan2(rx, rz) - headingAngle;
      bearing = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      const radarR = Math.min(c - 8, (dist / range) * (c - 8));
      items.push({
        x: c + Math.sin(bearing) * radarR,
        z: c - Math.cos(bearing) * radarR,
        dist, bearing, radarR, dy, type: 'relic', data: relic,
      });
    }

    for (const sw of shockwaves) {
      const sx = sw.position.x - playerPosition.x;
      const sz = sw.position.z - playerPosition.z;
      const dist = Math.hypot(sx, sz);
      if (dist > range) continue;
      let bearing = Math.atan2(sx, sz) - headingAngle;
      bearing = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      const radarR = Math.min(c - 8, (dist / range) * (c - 8));
      items.push({
        x: c + Math.sin(bearing) * radarR,
        z: c - Math.cos(bearing) * radarR,
        dist, type: 'shockwave', data: sw,
      });
    }

    for (const bh of blackHoles) {
      const bx = bh.position.x - playerPosition.x;
      const bz = bh.position.z - playerPosition.z;
      const dist = Math.hypot(bx, bz);
      if (dist > range) continue;
      let bearing = Math.atan2(bx, bz) - headingAngle;
      bearing = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      const radarR = Math.min(c - 8, (dist / range) * (c - 8));
      const x = c + Math.sin(bearing) * radarR;
      const z = c - Math.cos(bearing) * radarR;
      ctx.beginPath();
      ctx.arc(x, z, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, z, 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 233, 201, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    for (const m of magnetars) {
      const mx = m.position.x - playerPosition.x;
      const mz = m.position.z - playerPosition.z;
      const dist = Math.hypot(mx, mz);
      if (dist > range) continue;
      let bearing = Math.atan2(mx, mz) - headingAngle;
      bearing = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      const radarR = Math.min(c - 8, (dist / range) * (c - 8));
      const x = c + Math.sin(bearing) * radarR;
      const z = c - Math.cos(bearing) * radarR;
      const pulse = 0.7 + 0.3 * Math.sin(performance.now() * 0.005);
      ctx.beginPath();
      ctx.arc(x, z, 3 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(159, 184, 255, ${0.5 * pulse})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, z, 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(159, 184, 255, 0.3)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    this._drawConstellationLines(ctx, items);
    this._drawItems(ctx, items);
    this._drawNearestGuide(ctx, c, items, playerPosition, headingAngle);
  }

  _drawBackground(ctx, c) {
    for (const star of this.stars) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(143, 167, 201, ${star.a})`;
      ctx.fill();
    }
  }

  _drawRing(ctx, c, communing, communeLeft) {
    ctx.strokeStyle = 'rgba(169,191,224,0.18)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(c, c, c - 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(169,191,224,0.06)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(c, c, (c - 2) * 0.66, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c, c, (c - 2) * 0.33, 0, Math.PI * 2);
    ctx.stroke();

    if (communing) {
      const t = 1 - ((communeLeft % 1500) / 1500);
      ctx.beginPath();
      ctx.arc(c, c, 4 + t * (c - 8), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(95,224,201,${0.5 * (1 - t)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c, c, (c - 2) * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(95,224,201,${0.08 + 0.06 * (1 - t)})`;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(c, c, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(207,234,255,0.9)';
    ctx.fill();
  }

  _drawConstellationLines(ctx, items) {
    const relics = items.filter(i => i.type === 'relic');
    for (let i = 0; i < relics.length; i++) {
      for (let j = i + 1; j < relics.length; j++) {
        const dx = relics[i].x - relics[j].x;
        const dz = relics[i].z - relics[j].z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 35 && dist > 0) {
          ctx.beginPath();
          ctx.moveTo(relics[i].x, relics[i].z);
          ctx.lineTo(relics[j].x, relics[j].z);
          ctx.strokeStyle = `rgba(200, 220, 255, ${0.08 * (1 - dist / 35)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }

  _drawItems(ctx, items) {
    for (const item of items) {
      if (item.type === 'relic') {
        const color = item.data.config.color;
        ctx.beginPath();
        ctx.arc(item.x, item.z, 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.2;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(item.x, item.z, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.8;
        ctx.fill();
        ctx.globalAlpha = 1;

        if (item.dy !== undefined && Math.abs(item.dy) > 12) {
          ctx.beginPath();
          ctx.moveTo(item.x, item.z + (item.dy > 0 ? 4 : -4));
          ctx.lineTo(item.x, item.z + (item.dy > 0 ? 8 : -8));
          ctx.strokeStyle = 'rgba(169, 191, 224, 0.2)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(item.x, item.z, 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(192,79,224,0.7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(item.x, item.z, 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(192,79,224,0.3)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
  }

  _drawNearestGuide(ctx, c, items, playerPosition, headingAngle) {
    const relics = items.filter(i => i.type === 'relic');
    if (relics.length === 0) return;

    let nearest = null;
    let nearestDist = Infinity;
    for (const r of relics) {
      if (r.dist < nearestDist) {
        nearestDist = r.dist;
        nearest = r;
      }
    }
    if (!nearest) return;

    const arrowR = c - 4;
    const ax = c + Math.sin(nearest.bearing) * arrowR;
    const ay = c - Math.cos(nearest.bearing) * arrowR;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(nearest.bearing);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.5, 3.5);
    ctx.lineTo(-3.5, 3.5);
    ctx.closePath();
    ctx.fillStyle = nearest.data.config.color;
    ctx.globalAlpha = 0.85;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(2, 5);
    ctx.lineTo(-2, 5);
    ctx.closePath();
    ctx.fillStyle = nearest.data.config.color;
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();

    const trueDist = Math.round(
      Math.hypot(
        nearest.data.position.x - playerPosition.x,
        nearest.data.position.y - playerPosition.y,
        nearest.data.position.z - playerPosition.z,
      ),
    );
    ctx.font = '9px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(169,191,224,0.6)';
    ctx.fillText(`${trueDist}`, c, SIZE - 5);
  }
}
