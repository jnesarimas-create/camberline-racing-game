// CAMBERLINE effects — persistent
import { createRandom } from './random.js';

const MAX_SKIDS = 420;
const MAX_PARTICLES = 320;

export function createEffects(seed) {
  return {
    rng: createRandom(seed),
    skids: [], // {x1,y1,x2,y2,alpha}
    smoke: [], // {x,y,vx,vy,r,life,max}
    sparks: [], // {x,y,vx,vy,life}
    dust: [], // {x,y,vx,vy,r,life,max}
    pops: [], // {x,y,life}
  };
}

/** Lay a skid ribbon segment under a drifting car (two rear wheels). */
export function addSkid(fx, car) {
  const back = -car.spec.length / 2 + 8;
  const bx = car.x + Math.cos(car.heading) * back;
  const by = car.y + Math.sin(car.heading) * back;
  const px = Math.cos(car.heading + Math.PI / 2);
  const py = Math.sin(car.heading + Math.PI / 2);
  const half = car.spec.width / 2 - 6;
  for (const side of [-1, 1]) {
    const wx = bx + px * half * side;
    const wy = by + py * half * side;
    const prev = fx.skids.length > 0 ? fx.skids[fx.skids.length - 1] : null;
    fx.skids.push({ x1: wx, y1: wy, x2: wx - car.vx * 0.016, y2: wy - car.vy * 0.016, alpha: 0.5 });
    if (prev) prev.alpha = Math.min(prev.alpha, 0.5);
  }
  if (fx.skids.length > MAX_SKIDS) fx.skids.splice(0, fx.skids.length - MAX_SKIDS);
}

export function addSmoke(fx, car, n) {
  for (let i = 0; i < n; i += 1) {
    // Drift smoke: large bright
    const back = -car.spec.length / 2 + 6 - (i % 5) * 14;
    const lat = ((i * 37) % 44) - 22;
    const bx = car.x + Math.cos(car.heading) * back
      + Math.cos(car.heading + Math.PI / 2) * lat + (fx.rng() - 0.5) * 10;
    const by = car.y + Math.sin(car.heading) * back
      + Math.sin(car.heading + Math.PI / 2) * lat + (fx.rng() - 0.5) * 10;
    fx.smoke.push({
      x: bx, y: by,
      vx: -car.vx * 0.12 + (fx.rng() - 0.5) * 22,
      vy: -car.vy * 0.12 - 8 - fx.rng() * 10,
      r: 9 + fx.rng() * 11, life: 0, max: 0.5 + fx.rng() * 0.4,
    });
  }
  if (fx.smoke.length > MAX_PARTICLES) fx.smoke.splice(0, fx.smoke.length - MAX_PARTICLES);
}

export function addSparks(fx, x, y, heading) {
  for (let i = 0; i < 18; i += 1) {
    const a = heading + Math.PI + (fx.rng() - 0.5) * 1.1;
    const sp = 180 + fx.rng() * 320;
    fx.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0 });
  }
}

export function addDust(fx, car, n) {
  for (let i = 0; i < n; i += 1) {
    // Trailing dust plume: puffs (r
    const back = -car.spec.length / 2 - 6 - i * 13;
    const lat = ((i * 53) % 30) - 15;
    const bx = car.x + Math.cos(car.heading) * back
      + Math.cos(car.heading + Math.PI / 2) * lat + (fx.rng() - 0.5) * 8;
    const by = car.y + Math.sin(car.heading) * back
      + Math.sin(car.heading + Math.PI / 2) * lat + (fx.rng() - 0.5) * 8;
    fx.dust.push({
      x: bx, y: by,
      vx: -car.vx * 0.15 + (fx.rng() - 0.5) * 30,
      vy: -car.vy * 0.15 + (fx.rng() - 0.5) * 30,
      r: 10 + fx.rng() * 10, life: 0, max: 0.9 + fx.rng() * 0.5,
    });
  }
  if (fx.dust.length > MAX_PARTICLES) fx.dust.splice(0, fx.dust.length - MAX_PARTICLES);
}

export function addExhaustPop(fx, car) {
  const back = -car.spec.length / 2 - 4;
  fx.pops.push({
    x: car.x + Math.cos(car.heading) * back,
    y: car.y + Math.sin(car.heading) * back,
    heading: car.heading,
    life: 0,
  });
}

export function stepEffects(fx, dt) {
  for (const p of fx.smoke) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 14 * dt;
  }
  fx.smoke = fx.smoke.filter((p) => p.life < p.max);
  for (const p of fx.dust) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 18 * dt;
  }
  fx.dust = fx.dust.filter((p) => p.life < p.max);
  for (const p of fx.sparks) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
  }
  fx.sparks = fx.sparks.filter((p) => p.life < 0.45);
  for (const p of fx.pops) p.life += dt;
  fx.pops = fx.pops.filter((p) => p.life < 0.16);
}

export function drawSkids(ctx, fx) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of fx.skids) {
    ctx.strokeStyle = `rgba(10,12,18,${(s.alpha * 0.85).toFixed(2)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Smoke + dust sit UNDER the cars (they trail behind, never bury them). */
export function drawSmokeDust(ctx, fx) {
  for (const p of fx.dust) {
    const a = 0.6 * (1 - p.life / p.max);
    ctx.fillStyle = `rgba(214,178,120,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Layered cream-white puffs: a
  for (const p of fx.smoke) {
    const a = 0.72 * (1 - p.life / p.max);
    ctx.fillStyle = `rgba(226,232,240,${(a * 0.45).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(252,253,255,${(a * 0.98).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.66, 0, Math.PI * 2); ctx.fill();
  }
}

/** Sparks + exhaust pops sit OVER the cars (they flash at the body). */
export function drawSparksPops(ctx, fx) {
  // Scrape sparks as velocity-aligne
  ctx.save();
  ctx.lineCap = 'round';
  for (const p of fx.sparks) {
    const a = 1 - p.life / 0.45;
    const tx = p.x - p.vx * 0.11;
    const ty = p.y - p.vy * 0.11;
    ctx.strokeStyle = `rgba(255,158,44,${(a * 0.95).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Exhaust backfire: a fiery
  for (const p of fx.pops) {
    const a = 1 - p.life / 0.16;
    const bx = Math.cos(p.heading + Math.PI);
    const by = Math.sin(p.heading + Math.PI);
    const len = 16 + (1 - a) * 6;
    const tx = p.x + bx * len;
    const ty = p.y + by * len;
    const px = -by, py = bx;
    ctx.save();
    ctx.shadowColor = '#ff8c28';
    ctx.shadowBlur = 10;
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 11);
    g.addColorStop(0, `rgba(255,220,120,${a.toFixed(2)})`);
    g.addColorStop(0.55, `rgba(255,140,40,${(a * 0.95).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x + px * 7, p.y + py * 7);
    ctx.lineTo(tx, ty);
    ctx.lineTo(p.x - px * 7, p.y - py * 7);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x + bx * 4, p.y + by * 4, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
