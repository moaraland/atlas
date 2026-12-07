import { getLightStageConfig } from '../core/VeilsAndLight.js';
import { exitPointerLockSafe } from '../core/InputManager.js';

export class StarChart {
  constructor(root, bus) {
    this.bus = bus;
    this.visible = false;
    this.lightStage = 0;
    this.range = getLightStageConfig(0).starChartRange;
    this.hushed = false;

    this.wrap = document.createElement('div');
    this.wrap.className = 'starchart-wrap';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'starchart-canvas';
    this.wrap.appendChild(this.canvas);

    this.label = document.createElement('div');
    this.label.className = 'starchart-label';
    this.label.textContent = 'CARTA ESTELAR · TAB para fechar';
    this.wrap.appendChild(this.label);

    root.appendChild(this.wrap);
    this.ctx = this.canvas.getContext('2d');

    this._resize();
    window.addEventListener('resize', () => this._resize());

    bus.on('action-map', () => this.toggle());
    bus.on('ui-panel-opened', (panel) => {
      if (panel !== 'starchart' && this.visible) this.close();
    });
    bus.on('action-escape', () => {
      if (this.visible) this.close();
    });
    bus.on('light-stage-changed', ({ stage }) => this.setLightStage(stage));
    bus.on('hush-changed', (hushed) => {
      this.hushed = Boolean(hushed);
    });
    bus.on(
      'starchart-data',
      ({ relics, shockwaves, blackHoles = [], magnetars = [], monuments = [], playerPos, forward }) => {
        if (this.visible) {
          this._render(relics, shockwaves, blackHoles, magnetars, monuments, playerPos, forward);
        }
      },
    );
  }

  setLightStage(stage) {
    const cfg = getLightStageConfig(stage);
    this.lightStage = cfg.stage;
    this.range = cfg.starChartRange;
  }

  _resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  toggle() {
    if (this.visible) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    this.visible = true;
    this.bus.emit('ui-panel-opened', 'starchart');
    exitPointerLockSafe();
    this.wrap.classList.add('visible');
  }

  close() {
    if (!this.visible) return;
    this.visible = false;
    this.wrap.classList.remove('visible');
  }

  _render(relics, shockwaves, blackHoles, magnetars, monuments, playerPos, forward) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    const maxR = Math.min(w, h) * 0.38;
    const scale = maxR / this.range;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.atan2(forward.x, forward.z));

    this._drawBackground(ctx, w, h);
    this._drawConstellationGrid(ctx, scale);

    // Monumentos navegáveis (Camada A) desenhados ao fundo com traço delicado para não competir com relíquias
    for (const mon of monuments) {
      const mx = (mon.position.x - playerPos.x) * scale;
      const mz = (mon.position.z - playerPos.z) * scale;
      if (Math.hypot(mx, mz) > maxR * 1.05) continue;
      this._drawMonument(ctx, mx, mz, mon, scale);
    }

    const objects = [];

    for (const relic of relics) {
      if (relic.collected) continue;
      const rx = (relic.position.x - playerPos.x) * scale;
      const rz = (relic.position.z - playerPos.z) * scale;
      const dist = Math.hypot(rx, rz);
      if (dist > maxR) continue;
      objects.push({ x: rx, y: (relic.position.y - playerPos.y) * scale, z: rz, type: 'relic', data: relic });
    }

    for (const sw of shockwaves) {
      const sx = (sw.position.x - playerPos.x) * scale;
      const sz = (sw.position.z - playerPos.z) * scale;
      const dist = Math.hypot(sx, sz);
      if (dist > maxR) continue;
      objects.push({ x: sx, y: (sw.position.y - playerPos.y) * scale, z: sz, type: 'shockwave', data: sw });
    }

    for (const bh of blackHoles) {
      const bx = (bh.position.x - playerPos.x) * scale;
      const bz = (bh.position.z - playerPos.z) * scale;
      const dist = Math.hypot(bx, bz);
      if (dist > maxR) continue;
      objects.push({ x: bx, z: bz, type: 'blackhole', data: bh });
    }

    for (const m of magnetars) {
      const mx = (m.position.x - playerPos.x) * scale;
      const mz = (m.position.z - playerPos.z) * scale;
      const dist = Math.hypot(mx, mz);
      if (dist > maxR) continue;
      objects.push({ x: mx, z: mz, type: 'magnetar', data: m });
    }

    this._drawConstellationLines(ctx, objects);

    for (const obj of objects) {
      if (obj.type === 'relic') this._drawRelic(ctx, obj);
      else if (obj.type === 'shockwave') this._drawShockwave(ctx, obj);
      else if (obj.type === 'blackhole') this._drawBlackHole(ctx, obj);
      else if (obj.type === 'magnetar') this._drawMagnetar(ctx, obj);
    }

    this._drawPlayer(ctx);

    ctx.restore();
  }

  _drawBackground(ctx, w, h) {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.7);
    grad.addColorStop(0, 'rgba(10, 14, 30, 0.92)');
    grad.addColorStop(1, 'rgba(3, 4, 10, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(-w, -h, w * 2, h * 2);
  }

  _drawConstellationGrid(ctx, scale) {
    const gridSize = 600 * scale;
    const count = 10;
    ctx.strokeStyle = 'rgba(169, 191, 224, 0.04)';
    ctx.lineWidth = 0.5;
    for (let i = -count; i <= count; i++) {
      ctx.beginPath();
      ctx.moveTo(i * gridSize, -count * gridSize);
      ctx.lineTo(i * gridSize, count * gridSize);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-count * gridSize, i * gridSize);
      ctx.lineTo(count * gridSize, i * gridSize);
      ctx.stroke();
    }
  }

  _drawConstellationLines(ctx, objects) {
    const relics = objects.filter((o) => o.type === 'relic');
    for (let i = 0; i < relics.length; i++) {
      for (let j = i + 1; j < relics.length; j++) {
        const dx = relics[i].x - relics[j].x;
        const dz = relics[i].z - relics[j].z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 120 && dist > 0) {
          ctx.beginPath();
          ctx.moveTo(relics[i].x, relics[i].z);
          ctx.lineTo(relics[j].x, relics[j].z);
          ctx.strokeStyle = `rgba(200, 220, 255, ${0.1 * (1 - dist / 120)})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    }
  }

  _drawRelic(ctx, obj) {
    const color = obj.data.config.color;
    const rarity = obj.data.rarity;
    const size = Math.max(2, 4 - Math.abs(obj.y) * 0.003);
    const alpha = 0.5 + 0.5 * (1 - Math.min(1, Math.abs(obj.y) / 300));

    // Halo translúcido corrigido com globalAlpha sobre a cor hex da raridade
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, size + 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.16;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(obj.x, obj.z, size, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Destaque sutil ativado no Estágio 3+ (docs/02-arte.md seção 6.3)
    if (this.lightStage >= 3) {
      if (rarity === 'raro') {
        ctx.beginPath();
        ctx.arc(obj.x, obj.z, size + 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(95, 224, 201, ${this.hushed ? 0.2 : 0.3})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else if (rarity === 'epica') {
        const nowSec = performance.now() * 0.001;
        const breath = this.hushed ? 0.33 : 0.5 + 0.5 * Math.sin(nowSec * 0.35 * Math.PI * 2);
        const ringR = this.hushed ? size + 6.5 : size + 6 + breath * 1.5;
        const ringAlpha = this.hushed ? 0.3 : 0.38 + breath * 0.2;
        const tickAlpha = this.hushed ? 0.25 : ringAlpha;

        ctx.beginPath();
        ctx.arc(obj.x, obj.z, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(201, 139, 255, ${ringAlpha})`;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 4 micro-traços cardinais (2.5 px fora do anel, estilo astrolábio)
        ctx.strokeStyle = `rgba(201, 139, 255, ${tickAlpha})`;
        ctx.lineWidth = 0.8;
        const tickOuter = ringR + 2.5;
        ctx.beginPath();
        ctx.moveTo(obj.x + ringR, obj.z);
        ctx.lineTo(obj.x + tickOuter, obj.z);
        ctx.moveTo(obj.x - ringR, obj.z);
        ctx.lineTo(obj.x - tickOuter, obj.z);
        ctx.moveTo(obj.x, obj.z + ringR);
        ctx.lineTo(obj.x, obj.z + tickOuter);
        ctx.moveTo(obj.x, obj.z - ringR);
        ctx.lineTo(obj.x, obj.z - tickOuter);
        ctx.stroke();
      }
    }

    if (Math.abs(obj.y) > 20) {
      ctx.beginPath();
      const arrowLen = Math.min(8, 4 + Math.abs(obj.y) * 0.02);
      const dir = obj.y > 0 ? -1 : 1;
      ctx.moveTo(obj.x, obj.z);
      ctx.lineTo(obj.x, obj.z + dir * arrowLen);
      ctx.strokeStyle = 'rgba(169, 191, 224, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  _drawShockwave(ctx, obj) {
    const pulse = this.hushed ? 1.0 : 1 + 0.3 * Math.sin(performance.now() * 0.003 + obj.x * 0.01);
    const r = Math.max(3, 5 * pulse - Math.abs(obj.y) * 0.004);
    const outerAlpha = this.hushed ? 0.45 : this.lightStage >= 3 ? 0.65 : 0.6;

    ctx.beginPath();
    ctx.arc(obj.x, obj.z, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(192, 79, 224, ${outerAlpha})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(obj.x, obj.z, r * 0.6, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(192, 79, 224, ${this.hushed ? 0.16 : 0.2})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  _drawBlackHole(ctx, obj) {
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, 9, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 233, 201, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 233, 201, 0.08)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    if (this.lightStage >= 3) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(obj.x, obj.z, 15, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 233, 201, ${this.hushed ? 0.15 : 0.24})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawMagnetar(ctx, obj) {
    const pulse = this.hushed
      ? 0.8
      : 0.7 + 0.3 * Math.sin(performance.now() * 0.005 + obj.x * 0.01);
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, 4 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(159, 184, 255, ${(this.hushed ? 0.45 : 0.6) * pulse})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(159, 184, 255, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(obj.x, obj.z, 9, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(159, 184, 255, 0.08)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    if (this.lightStage >= 3) {
      ctx.beginPath();
      ctx.moveTo(obj.x - 11, obj.z);
      ctx.lineTo(obj.x + 11, obj.z);
      ctx.moveTo(obj.x, obj.z - 11);
      ctx.lineTo(obj.x, obj.z + 11);
      ctx.strokeStyle = `rgba(159, 184, 255, ${this.hushed ? 0.2 : 0.32})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  _drawMonument(ctx, x, z, mon, scale) {
    const color = mon.chartColor || '#8fa7c9';
    ctx.save();
    if (mon.category === 'nebula-monument') {
      const r = Math.max(11, Math.min(24, (mon.radius || 180) * scale * 0.55));
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = this.hushed ? 0.05 : 0.08;
      ctx.fill();

      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = this.hushed ? 0.14 : 0.22;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else {
      const r = Math.max(4.5, Math.min(13, (mon.radius || 60) * scale * 0.65));
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = this.hushed ? 0.08 : 0.12;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = this.hushed ? 0.2 : 0.3;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      if (mon.hasRings) {
        ctx.beginPath();
        ctx.ellipse(x, z, r * 1.9, r * 0.62, -0.35, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.globalAlpha = this.hushed ? 0.14 : 0.22;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else if (mon.moonCount > 0) {
        ctx.setLineDash([1.5, 3]);
        ctx.beginPath();
        ctx.arc(x, z, r * 1.65, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.globalAlpha = this.hushed ? 0.12 : 0.18;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawPlayer(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#cfeaff';
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(207, 234, 255, 0.15)';
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(4, -6);
    ctx.lineTo(-4, -6);
    ctx.closePath();
    ctx.fillStyle = '#cfeaff';
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
