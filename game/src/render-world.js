// World rendering: biome, tarmac,
import { PALETTE, ROAD_HALF, VIEW } from './config.js';
import { pointAt } from './tracks.js';
import { kmh } from './race.js';
import { tileCanvas } from './surfaces.js';
import { createRandom } from './random.js';

const KERB_CURV = 0.0012;

function limestoneRock(ctx, x, y, h, ax, ay, a0, a1) {
  const rng = createRandom(Math.floor(x * 7 + y * 13));
  const lobes = 6 + Math.floor(rng() * 2);
  const pts = [];
  for (let i = 0; i < lobes; i += 1) {
    const a = (i / lobes) * Math.PI * 2 + rng() * 0.5;
    const rr = 22 + rng() * 14;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * (h / 22)]);
  }
  ctx.fillStyle = '#4a3d2c';
  ctx.beginPath();
  pts.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8895f';
  ctx.beginPath();
  ctx.moveTo(x - 14, y - h * 0.5);
  ctx.lineTo(x + 2, y - h * 0.85);
  ctx.lineTo(x + 14, y - h * 0.4);
  ctx.lineTo(x, y - h * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b5a44';
  ctx.beginPath();
  ctx.moveTo(x - 18, y + h * 0.3);
  ctx.lineTo(x + 16, y + h * 0.2);
  ctx.lineTo(x + 10, y + h * 0.7);
  ctx.lineTo(x - 12, y + h * 0.6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + ax, y + ay, 34, a0, a1); ctx.stroke();
}

/** Camera centre: player position plus a look-ahead up the road. */
export function cameraFor(player, lookAhead = 190) {
  return {
    x: player.x + Math.cos(player.heading) * lookAhead,
    y: player.y + Math.sin(player.heading) * lookAhead,
  };
}

function cornerGroups(track) {
  const spline = track.spline;
  const step = spline.length / 720;
  const groups = [];
  let start = -1;
  for (let i = 0; i <= 720; i += 1) {
    const c = Math.abs(sampleAt(spline, i * step).curvature);
    if (c > KERB_CURV && start < 0) start = i * step;
    if ((c <= KERB_CURV || i === 720) && start >= 0) {
      groups.push({ s0: start, s1: i * step });
      start = -1;
    }
  }
  return groups;
}

function sampleAt(spline, s) {
  const p = pointAt({ spline }, s);
  return p;
}

function edgePoints(track, s0, s1, offset, step = 14) {
  // Inversion guard: if the offset
  const out = [];
  let prev = null;
  for (let s = s0; s <= s1; s += step) {
    const p = pointAt(track, s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    let pt = { x: p.x + nx * offset, y: p.y + ny * offset };
    if (prev) {
      const tx = Math.cos(p.angle);
      const ty = Math.sin(p.angle);
      if ((pt.x - prev.x) * tx + (pt.y - prev.y) * ty < 0) {
        pt = { x: prev.x + tx * step, y: prev.y + ty * step };
      }
    }
    out.push(pt);
    prev = pt;
  }
  return out;
}

function strokePoly(ctx, pts, color, width, dash) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.restore();
}

function drawBiome(ctx, track, cam) {
  const w = VIEW.width;
  const h = VIEW.height;
  const x0 = cam.x - w / 2 - 40;
  const y0 = cam.y - h / 2 - 40;
  ctx.fillStyle = track.ground;
  ctx.fillRect(x0, y0, w + 80, h + 80);
  if (track.id === 'capo') {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = Math.floor(x0 / 110) * 110; x < x0 + w + 80; x += 220) {
      ctx.fillRect(x, y0, 110, h + 80);
    }
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ctx.createPattern(tileCanvas('turf'), 'repeat');
    ctx.fillRect(x0, y0, w + 80, h + 80);
    ctx.restore();
  }
  if (track.id === 'glacier') {
    ctx.fillStyle = '#d6e4f0';
    const b = track.bounds;
    const ridges = [
      [0.18, 0.22, 260, 46], [0.62, 0.16, 300, 52], [0.82, 0.55, 240, 44],
      [0.12, 0.72, 280, 48], [0.45, 0.85, 320, 54], [0.72, 0.34, 220, 40],
    ];
    for (const [fx, fy, rx, ry] of ridges) {
      ctx.beginPath();
      ctx.ellipse(b.x0 + fx * (b.x1 - b.x0), b.y0 + fy * (b.y1 - b.y0), rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fa3b5';
    for (const [fx, fy] of [[0.3, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(b.x0 + fx * (b.x1 - b.x0), b.y0 + fy * (b.y1 - b.y0), 52, 30, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = ctx.createPattern(tileCanvas('snow'), 'repeat');
    ctx.fillRect(x0, y0, w + 80, h + 80);
    ctx.restore();
  }
  // Water alongside the track —
  if (track.id !== 'glacier') {
    const step = 12;
    const x1 = x0 + w + 800;
    const edgeAt = (y) => {
      let maxX = -Infinity;
      for (const p of track.spline.pts) {
        if (p.y >= y - 20 && p.y < y + 20 && p.x > maxX) maxX = p.x;
      }
      if (maxX < 2000) return null;
      return maxX + 40 + Math.sin(y / 170) * 26;
    };
    const runs = [];
    let run = [];
    for (let y = Math.floor(y0 / step) * step; y < y0 + h + 80; y += step) {
      const e = edgeAt(y);
      if (e !== null && e < x1) run.push([y, e]);
      else if (run.length > 1) { runs.push(run); run = []; }
    }
    if (run.length > 1) runs.push(run);
    for (const shore of runs) {
      const yTop = shore[0][0];
      const yBot = shore[shore.length - 1][0] + step;
      ctx.fillStyle = track.sea;
      ctx.beginPath();
      ctx.moveTo(x1, yTop);
      for (const [y, e] of shore) ctx.lineTo(e, y);
      ctx.lineTo(x1, yBot);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = track.seaDeep;
      ctx.beginPath();
      ctx.moveTo(x1, yTop);
      for (const [y, e] of shore) ctx.lineTo(e + 60 + Math.sin(y / 90) * 12, y);
      ctx.lineTo(x1, yBot);
      ctx.closePath(); ctx.fill();
      // Cliff shadow: deep-teal band
      if (track.id === 'capo') {
        ctx.strokeStyle = 'rgba(7,36,52,0.34)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        shore.forEach(([y, e], i) => { const sx = e + 14; if (i === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y); });
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const off of [95, 135, 175]) {
        ctx.beginPath();
        shore.forEach(([y, e], i) => {
          const sx = e + off + Math.sin(y / 110) * 14;
          if (i === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
        });
        ctx.stroke();
      }
      ctx.strokeStyle = track.foam;
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      shore.forEach(([y, e], i) => {
        const fx = e + 4 + Math.sin(y / 60) * 8;
        if (i === 0) ctx.moveTo(fx, y); else ctx.lineTo(fx, y);
      });
      ctx.stroke();
      if (track.id === 'capo') {
        ctx.fillStyle = track.wall;
        ctx.beginPath();
        ctx.moveTo(shore[0][1] - 14, shore[0][0]);
        for (const [y, e] of shore) ctx.lineTo(e - 14, y);
        for (let i = shore.length - 1; i >= 0; i -= 1) ctx.lineTo(shore[i][1], shore[i][0]);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#f3dfc0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        shore.forEach(([y, e], i) => { const bx = e - 14; if (i === 0) ctx.moveTo(bx, y); else ctx.lineTo(bx, y); });
        ctx.stroke();
        for (const ry of [880, 1040, 1200, 1360, 1520]) {
          const e = edgeAt(ry);
          if (e === null) continue;
          limestoneRock(ctx, e + 30 + Math.sin(ry / 90) * 8, ry, 18, 8, 4, -0.4, 1.2);
        }
      }
    }
    if (track.id === 'capo') {
      const yBot = y0 + h + 80;
      const edgeS = (x) => 1580 + Math.sin(x / 170) * 26;
      const xs = [];
      for (let x = Math.floor(Math.max(x0, 500) / step) * step; x < Math.min(x1, 2400); x += step) {
        if (edgeS(x) < yBot - 4) xs.push(x);
      }
      if (xs.length > 1) {
        const xL = xs[0];
        const xR = xs[xs.length - 1];
        ctx.fillStyle = track.sea;
        ctx.beginPath();
        ctx.moveTo(xL, yBot);
        for (const x of xs) ctx.lineTo(x, edgeS(x));
        ctx.lineTo(xR, yBot);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = track.seaDeep;
        ctx.beginPath();
        ctx.moveTo(xL, yBot);
        for (const x of xs) ctx.lineTo(x, edgeS(x) + 60 + Math.sin(x / 90) * 12);
        ctx.lineTo(xR, yBot);
        ctx.closePath(); ctx.fill();
        // Cliff shadow along the southern
        ctx.strokeStyle = 'rgba(7,36,52,0.34)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        xs.forEach((x, i) => { const sy = edgeS(x) + 14; if (i === 0) ctx.moveTo(x, sy); else ctx.lineTo(x, sy); });
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        for (const off of [95, 135, 175]) {
          ctx.beginPath();
          xs.forEach((x, i) => {
            const sy = edgeS(x) + off + Math.sin(x / 110) * 14;
            if (i === 0) ctx.moveTo(x, sy); else ctx.lineTo(x, sy);
          });
          ctx.stroke();
        }
        ctx.strokeStyle = track.foam;
        ctx.lineWidth = 9;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        xs.forEach((x, i) => {
          const fy = edgeS(x) + 4;
          if (i === 0) ctx.moveTo(x, fy); else ctx.lineTo(x, fy);
        });
        ctx.stroke();
        ctx.fillStyle = track.wall;
        ctx.beginPath();
        ctx.moveTo(xL, edgeS(xL) - 14);
        for (const x of xs) ctx.lineTo(x, edgeS(x) - 14);
        for (let i = xs.length - 1; i >= 0; i -= 1) ctx.lineTo(xs[i], edgeS(xs[i]));
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#f3dfc0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        xs.forEach((x, i) => { const by = edgeS(x) - 14; if (i === 0) ctx.moveTo(x, by); else ctx.lineTo(x, by); });
        ctx.stroke();
        for (const rx of [650, 950, 1250, 1550, 1850, 2150]) {
          limestoneRock(ctx, rx, edgeS(rx) + 34 + Math.sin(rx / 90) * 8, 17, 6, 6, 0.2, 1.6);
        }
      }
    }
    if (track.id === 'harbor') {
      ctx.fillStyle = '#ffb84d';
      ctx.fillRect(x0, 1774, w + 80, 14);
      ctx.fillStyle = track.sea;
      ctx.fillRect(x0, 1788, w + 80, Math.max(0, y0 + h + 80 - 1788));
      ctx.fillStyle = track.seaDeep;
      ctx.fillRect(x0, 1848, w + 80, Math.max(0, y0 + h + 80 - 1848));
      ctx.fillStyle = track.foam;
      for (let x = Math.floor(x0 / 90) * 90; x < x0 + w + 80; x += 90) {
        ctx.beginPath();
        ctx.arc(x + Math.sin(x / 70) * 10, 1818 + Math.sin(x / 50) * 8, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      // Wave-crest arcs FIRST, then the
      ctx.strokeStyle = 'rgba(245,247,250,0.5)';
      ctx.lineWidth = 3;
      for (let x = Math.floor(x0 / 70) * 70; x < x0 + w + 80; x += 70) {
        ctx.beginPath();
        ctx.arc(x, 1840 + Math.sin(x / 40) * 6, 12, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      for (const [bx, by, bw, bc] of [[900, 1820, 120, '#c2220d'], [1265, 1830, 150, '#1e88ff'], [300, 1820, 120, '#f5f2eb'], [2000, 1825, 140, '#ffc41c']]) {
        if (bx < x0 - 200 || bx > x0 + w + 200 || by < y0 - 100 || by > y0 + h + 100) continue;
        ctx.strokeStyle = 'rgba(150,210,255,0.32)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i += 1) {
          const sw = bw * (0.5 - i * 0.08);
          const sx = bx + bw / 2 - sw / 2 + (i - 1) * 8;
          ctx.beginPath(); ctx.moveTo(sx, by + 28 + i * 6); ctx.lineTo(sx + sw, by + 28 + i * 6); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,210,120,0.22)';
        ctx.beginPath(); ctx.moveTo(bx + bw * 0.25, by + 32); ctx.lineTo(bx + bw * 0.65, by + 32); ctx.stroke();
        ctx.fillStyle = bc;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + bw, by);
        ctx.lineTo(bx + bw - 18, by + 22);
        ctx.lineTo(bx + 18, by + 22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#12161f';
        ctx.fillRect(bx + bw * 0.3, by - 18, bw * 0.4, 18);
        // Mooring pilings strictly
        ctx.fillStyle = '#6b4a2a';
        ctx.fillRect(bx - 12, by - 14, 8, 44);
        ctx.fillRect(bx + bw + 4, by - 14, 8, 44);
        ctx.strokeStyle = '#4a3520';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx - 8, by - 12); ctx.lineTo(bx + 2, by - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + bw + 8, by - 12); ctx.lineTo(bx + bw - 2, by - 2); ctx.stroke();
      }
    }
  }
  if (track.id === 'harbor') {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    for (let x = Math.floor(x0 / 130) * 130; x < x0 + w + 80; x += 130) {
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, Math.min(y0 + h + 80, 1774)); ctx.stroke();
    }
    for (let y = Math.floor(y0 / 130) * 130; y < Math.min(y0 + h + 80, 1774); y += 130) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w + 80, y); ctx.stroke();
    }
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(x0, y0 + h + 40, w + 80, 10);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = ctx.createPattern(tileCanvas('concrete'), 'repeat');
    ctx.fillRect(x0, y0, w + 80, Math.max(0, Math.min(y0 + h + 80, 1774) - y0));
    ctx.restore();
  }
  for (const prop of track.props) {
    if (prop.x < x0 - 120 || prop.x > x0 + w + 200 || prop.y < y0 - 120 || prop.y > y0 + h + 200) continue;
    if (prop.kind === 'light') {
      const g = ctx.createRadialGradient(prop.x, prop.y, 4, prop.x, prop.y, prop.r * 2.4);
      g.addColorStop(0, 'rgba(255,184,77,0.55)');
      g.addColorStop(1, 'rgba(255,184,77,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, prop.r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Filled 7-point star (alternating outer/inner radius), apex up. */
function coniferStar(ctx, cx, cy, rOut, rIn, rot, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 14; i += 1) {
    const a = rot + (i / 14) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? rOut : rIn;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawProps(ctx, track, cam) {
  const x0 = cam.x - VIEW.width / 2 - 60;
  const y0 = cam.y - VIEW.height / 2 - 60;
  const x1 = x0 + VIEW.width + 120;
  const y1 = y0 + VIEW.height + 120;
  for (const prop of track.props) {
    if (prop.x < x0 || prop.x > x1 || prop.y < y0 || prop.y > y1) continue;
    if (prop.kind === 'wall') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.a);
      ctx.fillStyle = track.wall;
      ctx.fillRect(-prop.r, -12, prop.r * 2, 24);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-prop.r, 6, prop.r * 2, 6);
      ctx.restore();
    } else if (prop.kind === 'tree' || prop.kind === 'pine') {
      if (prop.kind === 'tree') {
        ctx.fillStyle = 'rgba(8,10,16,0.25)';
        ctx.beginPath(); ctx.ellipse(prop.x + 8, prop.y + prop.r * 0.7, prop.r * 0.7, prop.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f5c2e';
        ctx.beginPath(); ctx.arc(prop.x - prop.r * 0.3, prop.y + prop.r * 0.15, prop.r * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2f7a48';
        ctx.beginPath(); ctx.arc(prop.x + prop.r * 0.3, prop.y + prop.r * 0.1, prop.r * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a9a5e';
        ctx.beginPath(); ctx.arc(prop.x, prop.y - prop.r * 0.35, prop.r * 0.42, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(70,100,140,0.30)';
        ctx.beginPath(); ctx.ellipse(prop.x + 10, prop.y + prop.r * 0.75, prop.r * 0.65, prop.r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
        coniferStar(ctx, prop.x, prop.y, prop.r * 0.72, prop.r * 0.44, 0, '#1d4d33');
        coniferStar(ctx, prop.x, prop.y - prop.r * 0.08, prop.r * 0.58, prop.r * 0.34, Math.PI / 7, '#2f7a48');
        ctx.fillStyle = 'rgba(245,247,250,0.8)';
        for (let i = 0; i < 7; i += 2) {
          const a = -Math.PI / 2 + (i / 7) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(prop.x + Math.cos(a) * prop.r * 0.45, prop.y - prop.r * 0.08 + Math.sin(a) * prop.r * 0.45, prop.r * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (prop.kind === 'rock') {
      ctx.fillStyle = '#8fa3b5';
      ctx.beginPath(); ctx.ellipse(prop.x, prop.y, prop.r, prop.r * 0.62, prop.a, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(prop.x - prop.r * 0.3, prop.y - prop.r * 0.2, prop.r * 0.5, prop.r * 0.28, prop.a, 0, Math.PI * 2); ctx.fill();
    } else if (prop.kind === 'crate') {
      const cols = ['#c2220d', '#1e88ff', '#ffc41c', '#2fbf5a', '#e0267d'];
      const c = cols[Math.abs(Math.floor(prop.x + prop.y)) % cols.length];
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.a);
      ctx.fillStyle = c;
      ctx.fillRect(-26, -14, 52, 28);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-26, -14, 52, 28);
      ctx.beginPath(); ctx.moveTo(-9, -14); ctx.lineTo(-9, 14); ctx.moveTo(9, -14); ctx.lineTo(9, 14); ctx.stroke();
      ctx.restore();
    } else if (prop.kind === 'stand') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.3)';
      ctx.beginPath(); ctx.roundRect(-prop.r + 10, -18, prop.r * 2, 78, 8); ctx.fill();
      const seatCols = ['#ff3b1f', '#1e88ff', '#ffc41c', '#f5f2eb'];
      for (let tier = 0; tier < 3; tier += 1) {
        const ty = 30 - tier * 20;
        const inset = tier * 26;
        ctx.fillStyle = tier === 0 ? '#8f887a' : '#b8b0a0';
        ctx.fillRect(-prop.r + inset, ty - 16, (prop.r - inset) * 2, 18);
        for (let i = 0; i < 18; i += 1) {
          ctx.fillStyle = seatCols[(i + tier) % seatCols.length];
          ctx.beginPath();
          ctx.arc(-prop.r + inset + 20 + (i * ((prop.r - inset) * 2 - 40)) / 17, ty - 7, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#12161f';
      ctx.beginPath();
      ctx.moveTo(-prop.r - 8, -34);
      ctx.lineTo(prop.r + 8, -34);
      ctx.lineTo(prop.r - 30, -58);
      ctx.lineTo(-prop.r + 30, -58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff3b1f';
      ctx.fillRect(-prop.r, -34, prop.r * 2, 6);
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillStyle = '#3a4152';
        ctx.fillRect(i * (prop.r * 0.42) - 4, 48, 8, 22);
      }
      ctx.restore();
    } else if (prop.kind === 'containers') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.35)';
      ctx.fillRect(-58, -24, 132, 82);
      const cols = ['#c2220d', '#1e88ff', '#d99a16', '#0f7d7a'];
      const boxes = [[-56, -28, 0], [2, -28, 1], [-56, 4, 2], [2, 4, 3]];
      for (const [bx, by, ci] of boxes) {
        ctx.fillStyle = cols[ci];
        ctx.fillRect(bx, by, 56, 28);
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, 56, 28);
        ctx.beginPath();
        for (let k = 1; k < 4; k += 1) { ctx.moveTo(bx + k * 14, by); ctx.lineTo(bx + k * 14, by + 28); }
        ctx.stroke();
      }
      ctx.restore();
    } else if (prop.kind === 'crane') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-13, -250, 26, 262);
      ctx.fillStyle = '#ffc41c';
      ctx.fillRect(-11, -250, 22, 262);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      for (let y = -240; y < 0; y += 26) {
        ctx.beginPath(); ctx.moveTo(-11, y); ctx.lineTo(11, y + 14); ctx.stroke();
      }
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-20, -250, 40, 12);
      ctx.fillStyle = '#ffc41c';
      ctx.fillRect(-410, -264, 820, 14);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-410, -268, 820, 4);
      ctx.strokeStyle = 'rgba(18,22,31,0.5)';
      ctx.lineWidth = 2;
      for (let x = -400; x < 400; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, -264); ctx.lineTo(x + 20, -250); ctx.stroke();
      }
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-17, -158, 34, 22);
      ctx.fillStyle = '#ffc41c';
      ctx.fillRect(-17, -158, 34, 6);
      ctx.strokeStyle = '#12161f';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -136); ctx.lineTo(0, -84); ctx.stroke();
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-6, -84, 12, 10);
      ctx.fillStyle = '#2fbf5a';
      ctx.beginPath(); ctx.roundRect(-45, -205, 90, 34, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GO!', 0, -187);
      ctx.fillStyle = '#3a4152';
      ctx.fillRect(-prop.r, -8, prop.r * 2, 6);
      ctx.fillRect(-prop.r, 8, prop.r * 2, 6);
      ctx.fillStyle = '#ffc41c';
      for (let x = -prop.r; x < prop.r; x += 28) {
        ctx.save();
        ctx.translate(x + 7, -5);
        ctx.rotate(0.6);
        ctx.fillRect(-4, -8, 8, 16);
        ctx.restore();
      }
      ctx.fillStyle = '#b8b0a0';
      ctx.fillRect(-prop.r, 22, prop.r * 2, 14);
      ctx.fillStyle = '#8f887a';
      ctx.fillRect(-prop.r, 22, prop.r * 2, 4);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(prop.r - 92, -66, 72, 62);
      ctx.fillStyle = '#9dbfd9';
      ctx.fillRect(prop.r - 84, -58, 56, 20);
      ctx.fillStyle = '#ffc41c';
      ctx.fillRect(prop.r - 92, -72, 72, 6);
      ctx.fillStyle = 'rgba(245,247,250,0.5)';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText('PIER 04', -150, 62);
      ctx.fillStyle = '#ffb84d';
      for (let x = -prop.r; x < prop.r; x += 52) {
        ctx.save();
        ctx.translate(x + 10, 84);
        ctx.rotate(0.6);
        ctx.fillRect(-5, -10, 10, 20);
        ctx.restore();
      }
      ctx.restore();
    } else if (prop.kind === 'pitlane') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#48515f';
      ctx.fillRect(-prop.r, -16, prop.r * 2, 36);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-prop.r, -16, prop.r * 2, 4);
      ctx.strokeStyle = 'rgba(255,243,196,0.75)';
      ctx.lineWidth = 3;
      for (let x = -prop.r + 43; x < prop.r; x += 43) {
        ctx.beginPath(); ctx.moveTo(x, -12); ctx.lineTo(x, 12); ctx.stroke();
      }
      for (let i = 0; i < 12; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#ff3b1f' : '#f5f7fa';
        ctx.fillRect(-prop.r + i * 22, 14, 22, 6);
      }
      ctx.fillStyle = '#232936';
      ctx.beginPath();
      ctx.moveTo(-prop.r, -8); ctx.lineTo(-prop.r, 32);
      ctx.lineTo(-prop.r - 80, 48); ctx.lineTo(-prop.r - 88, 0);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(prop.r, -8); ctx.lineTo(prop.r, 32);
      ctx.lineTo(prop.r + 80, 48); ctx.lineTo(prop.r + 88, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (prop.kind === 'distboard') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-12, 2, 4, 14);
      ctx.fillRect(8, 2, 4, 14);
      ctx.fillStyle = '#f5f7fa';
      ctx.fillRect(-17, -16, 34, 22);
      ctx.strokeStyle = '#12161f';
      ctx.lineWidth = 2;
      ctx.strokeRect(-17, -16, 34, 22);
      ctx.fillStyle = '#ff3b1f';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.label, 0, -4);
      ctx.restore();
    } else if (prop.kind === 'plaza') {
      // Spectator plaza flush against
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#6b7280';
      ctx.fillRect(-prop.r, -40, prop.r * 2, 54);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let x = -prop.r + 28; x < prop.r; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x, 14); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-prop.r, -12); ctx.lineTo(prop.r, -12); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(-prop.r, -40, prop.r * 2, 10);
      for (const cx of [-70, 60]) {
        for (let i = 0; i < 4; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? '#ff3b1f' : '#f5f7fa';
          ctx.fillRect(cx - 23 + i * 12, -34, 12, 18);
        }
        ctx.strokeStyle = '#12161f';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 23, -34, 46, 18);
        ctx.fillStyle = '#3a4152';
        ctx.fillRect(cx - 23, -16, 3, 12);
        ctx.fillRect(cx + 20, -16, 3, 12);
      }
      {
        const rng = createRandom(5);
        const cols = ['#ff3b1f', '#1e88ff', '#ffc41c', '#f5f2eb', '#a6ea22'];
        for (let i = 0; i < 24; i += 1) {
          ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
          ctx.beginPath();
          ctx.arc(-120 + rng() * 240, -6 + rng() * 16, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#8f959e';
      ctx.fillRect(-prop.r, -2, prop.r * 2, 16);
      ctx.strokeStyle = '#5a616e';
      ctx.lineWidth = 2;
      ctx.strokeRect(-prop.r, -2, prop.r * 2, 16);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let x = -prop.r + 28; x < prop.r; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, -2); ctx.lineTo(x, 14); ctx.stroke();
      }
      ctx.restore();
    } else if (prop.kind === 'cypress') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.25)';
      ctx.beginPath(); ctx.ellipse(4, 6, prop.r * 0.6, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(-3, 0, 6, 10);
      ctx.fillStyle = '#1d4d2e';
      ctx.beginPath(); ctx.ellipse(0, -prop.r * 0.8, prop.r * 0.42, prop.r * 0.95, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f6a42';
      ctx.beginPath(); ctx.ellipse(-prop.r * 0.1, -prop.r * 0.9, prop.r * 0.28, prop.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (prop.kind === 'olive') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.22)';
      ctx.beginPath(); ctx.ellipse(5, 8, prop.r * 0.7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c7a4e';
      ctx.beginPath(); ctx.arc(-prop.r * 0.3, 0, prop.r * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a9a6a';
      ctx.beginPath(); ctx.arc(prop.r * 0.3, -prop.r * 0.1, prop.r * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8fae7d';
      ctx.beginPath(); ctx.arc(0, -prop.r * 0.35, prop.r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(-3, prop.r * 0.3, 6, prop.r * 0.4);
      ctx.restore();
    } else if (prop.kind === 'floodlight') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      const g = ctx.createLinearGradient(0, -prop.r, 0, prop.r * 0.4);
      g.addColorStop(0, 'rgba(255,184,77,0.4)');
      g.addColorStop(1, 'rgba(255,184,77,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-14, -prop.r + 10);
      ctx.lineTo(14, -prop.r + 10);
      ctx.lineTo(prop.r * 0.7, prop.r * 0.4);
      ctx.lineTo(-prop.r * 0.7, prop.r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a3040';
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.lineTo(3, -prop.r);
      ctx.lineTo(-3, -prop.r);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-22, -prop.r - 12, 44, 14);
      ctx.fillStyle = '#ffb84d';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.arc(i * 14, -prop.r - 5, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(8,10,16,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (prop.kind === 'chalet') {
      // Overhead alpine lodge: cedar roof, snow eave, porch deck
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.25)';
      ctx.beginPath(); ctx.ellipse(6, 8, prop.r * 0.95, 10, 0, 0, Math.PI * 2); ctx.fill();
      const cw = prop.r * 0.95, ch = prop.r * 0.55;
      ctx.fillStyle = '#7a4c2a';
      ctx.fillRect(-cw, -ch, cw * 2, ch);
      ctx.fillStyle = '#59351c';
      ctx.fillRect(-cw, 0, cw * 2, ch);
      // Snow patches along the upper eave
      ctx.fillStyle = '#f5f7fa';
      ctx.beginPath(); ctx.ellipse(-cw * 0.55, -ch + 6, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-cw * 0.05, -ch + 5, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cw * 0.5, -ch + 6, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(-cw, -ch, cw * 2, 4);
      ctx.fillRect(-cw, ch - 4, cw * 2, 4);
      ctx.strokeStyle = '#2a3040';
      ctx.lineWidth = 2;
      ctx.strokeRect(-cw, -ch, cw * 2, ch * 2);
      ctx.strokeStyle = '#3b2414';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-cw, 0); ctx.lineTo(cw, 0); ctx.stroke();
      ctx.fillStyle = '#8fa3b5';
      ctx.fillRect(prop.r * 0.55, -ch + 6, 12, 18);
      ctx.strokeStyle = '#2a3040';
      ctx.lineWidth = 2;
      ctx.strokeRect(prop.r * 0.55, -ch + 6, 12, 18);
      // Timber porch deck, warm porch-light wash
      ctx.fillStyle = '#b98a5a';
      ctx.fillRect(-cw, ch, cw * 2, 12);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1;
      for (let x = -cw + 12; x < cw; x += 12) { ctx.beginPath(); ctx.moveTo(x, ch); ctx.lineTo(x, ch + 12); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,184,77,0.4)';
      ctx.fillRect(-cw * 0.3, ch, cw * 0.6, 12);
      // Checkered timing pennant on a
      ctx.strokeStyle = '#2a3040';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cw - 4, 0); ctx.lineTo(cw - 4, -26); ctx.stroke();
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#0c0e12' : '#f5f7fa';
          ctx.fillRect(cw - 4 + c * 8, -26 + r * 7, 8, 7);
        }
      }
      ctx.restore();
    } else if (prop.kind === 'crag') {
      // Polygonal granite ridge: slate base, NW/SE facets, snow crest
      ctx.save();
      ctx.translate(prop.x, prop.y);
      const r = prop.r;
      const base = [[-0.85, 0.15], [-0.55, -0.62], [-0.05, -0.88], [0.45, -0.55], [0.88, -0.12], [0.72, 0.42], [0.25, 0.78], [-0.35, 0.62]];
      const poly = (pts, dx, dy, s) => {
        ctx.beginPath();
        ctx.moveTo((pts[0][0] * s + dx) * r, (pts[0][1] * s + dy) * r);
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo((pts[i][0] * s + dx) * r, (pts[i][1] * s + dy) * r);
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(70,100,140,0.28)';
      poly(base, 0.1, 0.14, 1); ctx.fill();
      ctx.fillStyle = '#516278';
      poly(base, 0, 0, 1); ctx.fill();
      const A = [-0.66, -0.35], B = [0.55, 0.55];
      ctx.fillStyle = '#8fa3b5';
      poly([A, [-0.55, -0.62], [-0.05, -0.88], [0.45, -0.55], [0.88, -0.12], [0.72, 0.42], B], 0, 0, 0.94); ctx.fill();
      ctx.fillStyle = '#5b6d82';
      poly([A, B, [0.25, 0.78], [-0.35, 0.62], [-0.85, 0.15]], 0, 0, 0.94); ctx.fill();
      ctx.fillStyle = '#f5f7fa';
      poly([[-0.3, -0.2], [-0.12, -0.08], [-0.28, 0.04], [-0.44, -0.06]], 0, 0, 1); ctx.fill();
      poly([[0.01, 0.02], [0.16, 0.14], [0, 0.26], [-0.14, 0.16]], 0, 0, 1); ctx.fill();
      poly([[0.31, 0.26], [0.44, 0.37], [0.3, 0.48], [0.18, 0.38]], 0, 0, 1); ctx.fill();
      ctx.restore();
    } else if (prop.kind === 'fence') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.a);
      ctx.strokeStyle = '#c2220d';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(-prop.r, 0); ctx.lineTo(prop.r, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(194,34,13,0.5)';
      ctx.lineWidth = 4;
      for (let x = -prop.r; x <= prop.r; x += 18) {
        ctx.beginPath(); ctx.moveTo(x, -8); ctx.lineTo(x, 8); ctx.stroke();
      }
      ctx.fillStyle = '#2a3040';
      for (let x = -prop.r; x <= prop.r; x += 44) ctx.fillRect(x - 3, -16, 6, 32);
      ctx.restore();
    } else if (prop.kind === 'garage') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      const n = 6;
      const gw = (prop.r * 2) / n;
      ctx.fillStyle = 'rgba(8,10,16,0.3)';
      ctx.fillRect(-prop.r + 6, -prop.r * 0.28, prop.r * 2, prop.r * 0.62);
      ctx.fillStyle = '#3a4152';
      ctx.fillRect(-prop.r, -prop.r * 0.34, prop.r * 2, prop.r * 0.68);
      // Digits sit in dark slate;
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-prop.r, -prop.r * 0.34, prop.r * 2, prop.r * 0.18);
      ctx.strokeStyle = 'rgba(245,247,250,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < n; i += 1) {
        const gx = -prop.r + i * gw + gw / 2;
        ctx.beginPath(); ctx.moveTo(gx - 5, -prop.r * 0.33); ctx.lineTo(gx + 5, -prop.r * 0.33); ctx.stroke();
      }
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-127, -120, 24, 76);
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(-127, -120, 24, 18);
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-124, -117, 18, 12);
      for (let c = 0; c < 3; c += 1) {
        ctx.fillStyle = c % 2 === 0 ? '#0c0e12' : '#f5f7fa';
        ctx.fillRect(-127 + c * 8, -102, 8, 6);
      }
      ctx.strokeStyle = '#2a3040';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-115, -120); ctx.lineTo(-115, -138); ctx.stroke();
      ctx.fillStyle = '#ff3b1f';
      ctx.beginPath(); ctx.arc(-115, -140, 4, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < n; i += 1) {
        const gx = -prop.r + i * gw;
        ctx.fillStyle = i % 2 === 0 ? '#8a94a6' : '#6b7688';
        ctx.fillRect(gx + 4, -prop.r * 0.15, gw - 8, prop.r * 0.43);
        ctx.fillStyle = i % 2 === 0 ? '#ff3b1f' : '#f5f2eb';
        ctx.fillRect(gx + 4, -prop.r * 0.15, gw - 8, 8);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        for (let k = 1; k < 4; k += 1) {
          ctx.beginPath(); ctx.moveTo(gx + 4, -prop.r * 0.15 + k * prop.r * 0.12); ctx.lineTo(gx + gw - 4, -prop.r * 0.15 + k * prop.r * 0.12); ctx.stroke();
        }
        ctx.fillStyle = '#f5f2eb';
        ctx.font = `bold ${Math.max(10, prop.r * 0.15)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}`, gx + gw / 2, -prop.r * 0.24);
      }
      ctx.fillStyle = '#ff3b1f';
      ctx.fillRect(-prop.r, prop.r * 0.3, prop.r * 2, 5);
      ctx.restore();
    } else if (prop.kind === 'villa') {
      // Overhead 2.5D coastal villa:
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.25)';
      ctx.beginPath(); ctx.ellipse(6, 8, prop.r * 1.15, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9e2d2';
      ctx.beginPath(); ctx.roundRect(-prop.r * 1.15, -prop.r * 0.85, prop.r * 2.3, prop.r * 1.9, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1;
      for (let x = -prop.r * 0.55; x < prop.r * 1.15; x += prop.r * 0.55) { ctx.beginPath(); ctx.moveTo(x, -prop.r * 0.85); ctx.lineTo(x, prop.r * 1.05); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-prop.r * 1.15, 0); ctx.lineTo(prop.r * 1.15, 0); ctx.stroke();
      const cx = -prop.r * 0.24, cy = -prop.r * 0.18, hw = prop.r * 0.68, hh = prop.r * 0.52, rw = prop.r * 0.34;
      const facet = (col, pts) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath(); ctx.fill();
      };
      facet('#c25e3a', [[cx - hw, cy - hh], [cx + hw, cy - hh], [cx + rw, cy], [cx - rw, cy]]);
      facet('#8f3f24', [[cx - hw, cy + hh], [cx + hw, cy + hh], [cx + rw, cy], [cx - rw, cy]]);
      facet('#b05232', [[cx - hw, cy - hh], [cx - hw, cy + hh], [cx - rw, cy]]);
      facet('#a84e2e', [[cx + hw, cy - hh], [cx + hw, cy + hh], [cx + rw, cy]]);
      ctx.strokeStyle = '#f3e2c8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - rw, cy); ctx.lineTo(cx + rw, cy); ctx.stroke();
      ctx.strokeStyle = '#2a3040';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);
      ctx.fillStyle = '#19b8c9';
      ctx.beginPath(); ctx.roundRect(prop.r * 0.46, prop.r * 0.26, prop.r * 0.56, prop.r * 0.42, 5); ctx.fill();
      ctx.strokeStyle = '#f5f2eb';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(prop.r * 0.46, prop.r * 0.26, prop.r * 0.56, prop.r * 0.42, 5); ctx.stroke();
      ctx.restore();
    } else if (prop.kind === 'yacht') {
      // Spectator yacht moored in the
      // foredeck, navy cabin glass,
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(-0.45);
      const YL = prop.r * 2, YW = prop.r * 0.62;
      ctx.fillStyle = 'rgba(8,10,16,0.18)';
      ctx.beginPath(); ctx.ellipse(3, 5, YL / 2, YW / 2 + 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(245,247,250,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-YL / 2, 0);
      ctx.quadraticCurveTo(-YL / 2 - 18, -YW * 0.7, -YL / 2 - 34, -YW);
      ctx.moveTo(-YL / 2, 0);
      ctx.quadraticCurveTo(-YL / 2 - 18, YW * 0.7, -YL / 2 - 34, YW);
      ctx.stroke();
      ctx.fillStyle = '#f5f2eb';
      ctx.beginPath();
      ctx.moveTo(YL / 2, 0);
      ctx.quadraticCurveTo(YL * 0.2, -YW / 2, -YL * 0.3, -YW * 0.42);
      ctx.lineTo(-YL / 2, -YW * 0.28);
      ctx.lineTo(-YL / 2, YW * 0.28);
      ctx.lineTo(-YL * 0.3, YW * 0.42);
      ctx.quadraticCurveTo(YL * 0.2, YW / 2, YL / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2a3040';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#b98a5a';
      ctx.beginPath();
      ctx.moveTo(YL / 2, 0);
      ctx.quadraticCurveTo(YL * 0.28, -YW * 0.3, YL * 0.05, -YW * 0.32);
      ctx.lineTo(YL * 0.05, YW * 0.32);
      ctx.quadraticCurveTo(YL * 0.28, YW * 0.3, YL / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1d3a5f';
      ctx.beginPath(); ctx.roundRect(-YL * 0.12, -YW * 0.22, YL * 0.3, YW * 0.44, 4); ctx.fill();
      ctx.strokeStyle = '#ff3b1f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-YL * 0.42, -YW * 0.36);
      ctx.lineTo(YL * 0.3, -YW * 0.2);
      ctx.moveTo(-YL * 0.42, YW * 0.36);
      ctx.lineTo(YL * 0.3, YW * 0.2);
      ctx.stroke();
      ctx.restore();
    } else if (prop.kind === 'gpsign') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.35)';
      ctx.fillRect(-38 + 3, -13 + 4, 76, 26);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-32, 13, 5, 14);
      ctx.fillRect(27, 13, 5, 14);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-38, -13, 76, 26);
      ctx.strokeStyle = '#ff3b1f';
      ctx.lineWidth = 3;
      ctx.strokeRect(-38, -13, 76, 26);
      ctx.strokeStyle = '#f5f2eb';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-43, -5); ctx.lineTo(-48, 0); ctx.lineTo(-43, 5); ctx.stroke();
      ctx.strokeStyle = '#ff3b1f';
      ctx.beginPath(); ctx.moveTo(43, -5); ctx.lineTo(48, 0); ctx.lineTo(43, 5); ctx.stroke();
      ctx.fillStyle = '#f5f2eb';
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CAMBERLINE GP', 0, 1);
      ctx.restore();
    } else if (prop.kind === 'apexsign') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-3, 12, 6, 10);
      ctx.fillStyle = '#ffc41c';
      ctx.fillRect(-22, -14, 44, 28);
      ctx.strokeStyle = '#12161f';
      ctx.lineWidth = 2;
      ctx.strokeRect(-22, -14, 44, 28);
      ctx.strokeStyle = '#12161f';
      ctx.lineWidth = 3;
      for (let k = -1; k <= 1; k += 1) {
        const cx = k * 12;
        ctx.beginPath();
        ctx.moveTo(cx + 5, -8);
        ctx.lineTo(cx - 5, 0);
        ctx.lineTo(cx + 5, 8);
        ctx.stroke();
      }
      ctx.restore();
    } else if (prop.kind === 'marshal') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(8,10,16,0.3)';
      ctx.beginPath(); ctx.ellipse(6, 26, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = '#12161f';
        ctx.beginPath(); ctx.ellipse(-14, 18 - i * 9, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f5f2eb';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(-14, 18 - i * 9, 9, 4, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#ff3b1f';
      ctx.fillRect(12, -26, 8, 52);
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(12, -14, 8, 10);
      ctx.fillRect(12, 6, 8, 10);
      ctx.fillStyle = '#ffc41c';
      ctx.beginPath(); ctx.arc(16, -30, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (prop.kind === 'slalom') {
      // Compact alpine timing banner:
      // grounded by a soft shadow under
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(70,100,140,0.30)';
      ctx.beginPath(); ctx.ellipse(-30, 12, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(30, 12, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(-32, -16, 4, 26);
      ctx.fillRect(28, -16, 4, 26);
      for (let i = 0; i < 8; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#ff3b1f' : '#f5f2eb';
        ctx.fillRect(-28 + i * 7, -16, 7, 12);
      }
      ctx.strokeStyle = '#12161f';
      ctx.lineWidth = 2;
      ctx.strokeRect(-28, -16, 56, 12);
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-1, -28, 2, 12);
      for (let i = 0; i < 4; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          ctx.fillStyle = (i + j) % 2 === 0 ? '#12161f' : '#f5f2eb';
          ctx.fillRect(1 + i * 4, -28 + j * 4, 4, 4);
        }
      }
      ctx.restore();
    }
  }
}

function drawTarmac(ctx, track) {
  const pts = track.spline.pts;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.tarmac;
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.tarmacLine;
  ctx.lineWidth = ROAD_HALF * 1.15;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = ctx.createPattern(tileCanvas('asphalt'), 'repeat');
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  for (const side of [-1, 1]) {
    const edge = edgePoints(track, 0, track.spline.length, side * (ROAD_HALF - 5), 18);
    strokePoly(ctx, edge, PALETTE.edge, 4);
  }
  ctx.restore();
}

function drawKerbsAndChevrons(ctx, track, cam) {
  const groups = cornerGroups(track);
  const drawnChev = []; // s-values already painted, for
  for (const g of groups) {
    for (const side of [-1, 1]) {
      const edge = edgePoints(track, g.s0, g.s1, side * (ROAD_HALF + 2), 12);
      const shadow = edge.map((pt) => ({ x: pt.x + 5, y: pt.y + 6 }));
      strokePoly(ctx, shadow, 'rgba(0,0,0,0.20)', 13);
      strokePoly(ctx, edge, PALETTE.kerbRed, 13, [30, 30]);
      ctx.save();
      ctx.strokeStyle = PALETTE.kerbWhite;
      ctx.lineWidth = 13;
      ctx.lineJoin = 'round';
      ctx.setLineDash([30, 30]);
      ctx.lineDashOffset = 30;
      ctx.beginPath();
      if (edge.length > 1) {
        ctx.moveTo(edge[0].x, edge[0].y);
        for (let i = 1; i < edge.length; i += 1) ctx.lineTo(edge[i].x, edge[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
    const mid = (g.s0 + g.s1) / 2;
    const p = pointAt(track, mid);
    const dir = -Math.sign(p.curvature) || 1;
    if (Math.abs(p.curvature) > 0.0025 && track.id !== 'harbor') {
      const band = edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 32), 12);
      strokePoly(ctx, band, '#c9a86a', 54);
      ctx.save();
      for (let i = 0; i < band.length; i += 2) {
        const b = band[i];
        ctx.fillStyle = i % 4 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.13)';
        ctx.beginPath();
        ctx.arc(b.x + ((i * 37) % 23) - 11, b.y + ((i * 53) % 19) - 9, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      strokePoly(ctx, edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 18), 12), 'rgba(0,0,0,0.12)', 3, [10, 14]);
      strokePoly(ctx, edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 46), 12), 'rgba(0,0,0,0.12)', 3, [10, 14]);
      const barrier = edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 60), 12);
      strokePoly(ctx, barrier, PALETTE.kerbRed, 9, [26, 26]);
      ctx.save();
      ctx.strokeStyle = PALETTE.kerbWhite;
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.setLineDash([26, 26]);
      ctx.lineDashOffset = 26;
      ctx.beginPath();
      if (barrier.length > 1) {
        ctx.moveTo(barrier[0].x, barrier[0].y);
        for (let i = 1; i < barrier.length; i += 1) ctx.lineTo(barrier[i].x, barrier[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Glacier only: cool blue-grey
    // kerb — the 2.5D road-cut depth
    // of heavy hairpins: the berm
    if (track.id === 'glacier') {
      for (const side of [-1, 1]) {
        if (Math.abs(p.curvature) > 0.0025 && side === dir) continue;
        strokePoly(ctx, edgePoints(track, g.s0, g.s1, side * (ROAD_HALF + 16), 12), 'rgba(96,122,150,0.32)', 11);
      }
    }
    let peak = 0;
    for (let s = g.s0; s <= g.s1; s += 14) peak = Math.max(peak, Math.abs(pointAt(track, s).curvature));
    if (peak <= 0.0028) continue;
    {
      const approach = [];
      for (let s = g.s0 - 320; s <= g.s0; s += 14) approach.push(pointAt(track, s));
      strokePoly(ctx, approach, 'rgba(10,12,18,0.15)', ROAD_HALF * 1.15);
    }
    const len = track.spline.length;
    const chev = [PALETTE.chevRed, PALETTE.chevAmber, PALETTE.chevGreen];
    // Dedupe per SET: skip the group
    const anchor = (((g.s0 - 120) % len) + len) % len;
    let setClash = false;
    for (const prev of drawnChev) {
      const dd = Math.abs(anchor - prev);
      if (Math.min(dd, len - dd) < 300) { setClash = true; break; }
    }
    if (setClash) continue;
    for (let i = 0; i < 3; i += 1) {
      const s = g.s0 - 120 - i * 78;
      const d = ((s % len) + len) % len;
      if (d < 1000 || d > len - 1000) continue;
      if (Math.abs(pointAt(track, d).curvature) > 0.0012) continue;
      drawnChev.push(d);
      const q = pointAt(track, s);
      const qx = Math.cos(q.angle + Math.PI / 2);
      const qy = Math.sin(q.angle + Math.PI / 2);
      const fx = Math.cos(q.angle);
      const fy = Math.sin(q.angle);
      // Suppress any chevron whose
      // top-right minimap card (x >=
      // rest, so only the stray sliver
      if (cam) {
        const toS = (wx, wy) => [wx - (cam.x - VIEW.width / 2), wy - (cam.y - VIEW.height / 2)];
        const vs = [
          toS(q.x - qx * (ROAD_HALF - 12), q.y - qy * (ROAD_HALF - 12)),
          toS(q.x + fx * 26, q.y + fy * 26),
          toS(q.x + qx * (ROAD_HALF - 12), q.y + qy * (ROAD_HALF - 12)),
        ];
        const bx0 = Math.min(vs[0][0], vs[1][0], vs[2][0]);
        const bx1 = Math.max(vs[0][0], vs[1][0], vs[2][0]);
        const by0 = Math.min(vs[0][1], vs[1][1], vs[2][1]);
        const by1 = Math.max(vs[0][1], vs[1][1], vs[2][1]);
        if (bx1 >= 1250 && bx0 <= 1280 && by1 >= -10 && by0 <= 40) continue;
      }
      ctx.strokeStyle = chev[i];
      ctx.lineWidth = 13;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(q.x - qx * (ROAD_HALF - 12), q.y - qy * (ROAD_HALF - 12));
      ctx.lineTo(q.x + fx * 26, q.y + fy * 26);
      ctx.lineTo(q.x + qx * (ROAD_HALF - 12), q.y + qy * (ROAD_HALF - 12));
      ctx.stroke();
    }
  }
}

function drawFinishStripeAndGantryShadow(ctx, track, race) {
  const p = pointAt(track, 0);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const fx = Math.cos(p.angle);
  const fy = Math.sin(p.angle);
  const sq = 18;
  const cols = Math.floor((ROAD_HALF * 2) / sq);
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cx = p.x + nx * (-ROAD_HALF + c * sq + sq / 2) + fx * (r * sq);
      const cy = p.y + ny * (-ROAD_HALF + c * sq + sq / 2) + fy * (r * sq);
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0c0e12' : '#f5f7fa';
      ctx.fillRect(cx - sq / 2, cy - sq / 2, sq, sq);
    }
  }
  // Photo-finish laser timing beam
  if (race && race.state === 'finished') {
    ctx.save();
    ctx.strokeStyle = '#fff3c4';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * -ROAD_HALF + fx * 18, p.y + ny * -ROAD_HALF + fy * 18);
    ctx.lineTo(p.x + nx * ROAD_HALF + fx * 18, p.y + ny * ROAD_HALF + fy * 18);
    ctx.stroke();
    ctx.restore();
    // Crossing flash at the beam
    const fp = pointAt(track, 18);
    const fnx = Math.cos(fp.angle + Math.PI / 2);
    const fny = Math.sin(fp.angle + Math.PI / 2);
    const fcx = fp.x + fnx * -38;
    const fcy = fp.y + fny * -38;
    const fg = ctx.createRadialGradient(fcx, fcy, 2, fcx, fcy, 44);
    fg.addColorStop(0, 'rgba(255,248,220,0.95)');
    fg.addColorStop(0.25, 'rgba(255,214,77,0.5)');
    fg.addColorStop(0.55, 'rgba(255,201,60,0.14)');
    fg.addColorStop(1, 'rgba(255,201,60,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(fcx, fcy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(fcx, fcy, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#12161f';
      ctx.fillRect(p.x + nx * side * (ROAD_HALF + 4) - 5 + fx * 18, p.y + ny * side * (ROAD_HALF + 4) - 5 + fy * 18, 10, 10);
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(p.x + nx * side * (ROAD_HALF + 4) + fx * 18, p.y + ny * side * (ROAD_HALF + 4) + fy * 18, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const bx = p.x + fx * 52;
  const by = p.y + fy * 52;
  ctx.save();
  ctx.translate(bx + 8, by + 12);
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = 'rgba(8,10,16,0.35)';
  ctx.beginPath();
  ctx.roundRect(-ROAD_HALF - 6, -17, (ROAD_HALF + 6) * 2, 34, 6);
  ctx.fill();
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#12161f';
    ctx.fillRect(p.x + nx * side * (ROAD_HALF + 10) - 7 + fx * 52, p.y + ny * side * (ROAD_HALF + 10) - 7 + fy * 52, 14, 14);
  }
}

export function drawOverheadGantry(ctx, track, lights, go, gridLaunch = false) {
  const p = pointAt(track, 0);
  const fx = Math.cos(p.angle);
  const fy = Math.sin(p.angle);
  const bx = p.x + fx * 52;
  const by = p.y + fy * 52;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = '#2a3040';
  ctx.strokeStyle = '#f5f7fa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  // 34 px truss so the CAMBERLINE
  ctx.roundRect(-ROAD_HALF - 6, -17, (ROAD_HALF + 6) * 2, 34, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#12161f';
  ctx.fillRect(-ROAD_HALF - 6, -17, (ROAD_HALF + 6) * 2, 7);
  ctx.fillStyle = '#f5f7fa';
  ctx.font = '700 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C A M B E R L I N E', 0, -13.5);
  for (let i = 0; i < 5; i += 1) {
    const lx = -72 + i * 36;
    const haloR = gridLaunch && go ? 24 : 15;
    const halo = ctx.createRadialGradient(lx, 5, 2, lx, 5, haloR);
    halo.addColorStop(0, go ? 'rgba(47,191,90,0.65)' : 'rgba(255,46,31,0.4)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, 5, haloR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, 5, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = go ? '#2fbf5a' : (i < lights ? '#ff2e1f' : '#3a4152');
    ctx.fill();
    ctx.strokeStyle = '#f5f7fa';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrid(ctx, track, race) {
  const len = track.spline.length;
  const alpha = race && race.gridLaunch ? 0.78 : (race && (race.state === 'racing' || race.state === 'finished') ? 0.08 : 0.78);
  for (let i = 0; i < 6; i += 1) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const s = len - 46 - row * 170;
    const p = pointAt(track, s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    ctx.save();
    ctx.translate(p.x + nx * side * 52, p.y + ny * side * 52);
    ctx.rotate(p.angle);
    ctx.strokeStyle = `rgba(245,247,250,${alpha})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(-52, -24, 104, 48);
    ctx.fillStyle = `rgba(245,247,250,${alpha})`;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P${i + 1}`, 0, 1);
    ctx.restore();
  }
}

/** Draw the whole world in world space; the caller sets the camera transform. */
// Pit-spur blend dashes, drawn
function drawPitOverlay(ctx, track) {
  // FIA pit-merge cutout (Capo):
  if (track.id === 'capo') {
    for (const [x0, x1] of [[1396, 1466], [1734, 1804]]) {
      ctx.fillStyle = '#232936';
      ctx.fillRect(x0, 1312, x1 - x0, 28);
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = ctx.createPattern(tileCanvas('asphalt'), 'repeat');
      ctx.fillRect(x0, 1312, x1 - x0, 28);
      ctx.restore();
    }
  }
  for (const prop of track.props) {
    if (prop.kind !== 'pitlane') continue;
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.strokeStyle = 'rgba(255,243,196,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(-prop.r - 6, 24); ctx.lineTo(-prop.r - 76, 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(prop.r + 6, 24); ctx.lineTo(prop.r + 76, 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-prop.r + 8, 6); ctx.lineTo(prop.r - 8, 6); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

export function drawWorld(ctx, track, race, cam) {
  drawBiome(ctx, track, cam);
  drawProps(ctx, track, cam);
  drawTarmac(ctx, track);
  drawPitOverlay(ctx, track);
  drawKerbsAndChevrons(ctx, track, cam);
  drawGrid(ctx, track, race);
  drawFinishStripeAndGantryShadow(ctx, track, race);
  // Photo-finish confetti along the
  if (race.state === 'finished') {
    const rng = createRandom(99);
    const confCols = ['#ff3b1f', '#1e88ff', '#ffc41c', '#a6ea22', '#e0267d', '#f5f2eb'];
    for (let i = 0; i < 40; i += 1) {
      ctx.fillStyle = confCols[Math.floor(rng() * confCols.length)];
      ctx.save();
      ctx.translate(1100 + rng() * 600, 1290 + rng() * 25);
      ctx.rotate(rng() * Math.PI);
      ctx.fillRect(-3, -2, 6, 4);
      ctx.restore();
    }
  }
}

// Speed streaks along the OUTER
export function drawSpeedStreaks(ctx, speedKmh, heading = 0, cars = [], cam = null) {
  if (speedKmh < 180) return;
  ctx.save();
  // Twin wingtip vortices behind
  // symmetric tapered gold vortex
  if (cam) {
    const fast = [...cars].filter((c) => kmh(c.speed) > 190 && !c.slipping)
      .sort((x, y) => y.speed - x.speed);
    for (let k = 0; k < fast.length; k += 1) {
      const car = fast[k];
      const sx = car.x - (cam.x - VIEW.width / 2);
      const sy = car.y - (cam.y - VIEW.height / 2);
      if (sx < 90 || sx > 1190 || sy < 90 || sy > 630) continue;
      const hx = Math.cos(car.heading), hy = Math.sin(car.heading);
      const rx = sx - hx * (car.spec.length / 2);
      const ry = sy - hy * (car.spec.length / 2);
      const wakeLen = Math.min(62, 44 + (kmh(car.speed) - 190) * 0.12);
      const px = -hy, py = hx;
      const half = car.spec.width * 0.38;
      for (const side of [-1, 1]) {
        const ox = rx + px * half * side;
        const oy = ry + py * half * side;
        const tx = ox - hx * wakeLen;
        const ty = oy - hy * wakeLen;
        const grad = ctx.createLinearGradient(ox, oy, tx, ty);
        grad.addColorStop(0, 'rgba(245,247,250,0.34)');
        grad.addColorStop(1, 'rgba(245,247,250,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      if (k < 2) {
        for (const side of [-1, 1]) {
          // Gold vortex highlight rides
          // line (half * side), so the pair
          const gx0 = rx + px * half * side;
          const gy0 = ry + py * half * side;
          const gx1 = gx0 - hx * wakeLen * 0.55;
          const gy1 = gy0 - hy * wakeLen * 0.55;
          const ggrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
          ggrad.addColorStop(0, 'rgba(255,214,92,0.48)');
          ggrad.addColorStop(1, 'rgba(255,214,92,0)');
          ctx.strokeStyle = ggrad;
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(gx0, gy0);
          ctx.lineTo(gx1, gy1);
          ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}
