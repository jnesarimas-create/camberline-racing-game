// CAMBERLINE world rendering — biome, tarmac, kerbs, braking chevrons,
// gravel traps, the checkered finish gantry and the start grid. The camera
// is a plain 1:1 follow (no rotation), so every scale rule in config.js
// holds exactly on screen.
import { PALETTE, ROAD_HALF, VIEW } from './config.js';
import { pointAt } from './tracks.js';

const KERB_CURV = 0.0012;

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
  const out = [];
  for (let s = s0; s <= s1; s += step) {
    const p = pointAt(track, s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    out.push({ x: p.x + nx * offset, y: p.y + ny * offset });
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
  // Capo Vento: mowed emerald stripes across the grass.
  if (track.id === 'capo') {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = Math.floor(x0 / 110) * 110; x < x0 + w + 80; x += 220) {
      ctx.fillRect(x, y0, 110, h + 80);
    }
  }
  // Glacier Crest: sculpted pale-blue snow-drift contour ridges.
  if (track.id === 'glacier') {
    ctx.fillStyle = '#d6e4f0';
    const ridges = [
      [0.18, 0.22, 260, 46], [0.62, 0.16, 300, 52], [0.82, 0.55, 240, 44],
      [0.12, 0.72, 280, 48], [0.45, 0.85, 320, 54], [0.72, 0.34, 220, 40],
    ];
    for (const [fx, fy, rx, ry] of ridges) {
      ctx.beginPath();
      ctx.ellipse(x0 + fx * (w + 80), y0 + fy * (h + 80), rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Exposed alpine granite outcrops near the hairpins.
    ctx.fillStyle = '#8fa3b5';
    for (const [fx, fy] of [[0.3, 0.3], [0.7, 0.68], [0.55, 0.45]]) {
      ctx.beginPath();
      ctx.ellipse(x0 + fx * (w + 80), y0 + fy * (h + 80), 52, 30, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Water alongside the track — east of the loop, drawn BEFORE the tarmac
  // so the road covers it where they overlap. Capo: turquoise sea with a
  // rocky headland + surf foam hugging the coast. Harbor: cobalt water.
  if (track.id !== 'glacier') {
    const seaX = track.id === 'capo' ? 1990 : 2050;
    ctx.fillStyle = track.sea;
    ctx.fillRect(seaX, y0, w + 800, h + 80);
    ctx.fillStyle = track.seaDeep;
    ctx.fillRect(seaX + 60, y0, w + 800, h + 80);
    // Surf foam / harbour chop along the coast.
    ctx.fillStyle = track.foam;
    for (let y = Math.floor(y0 / 46) * 46; y < y0 + h + 80; y += 46) {
      const wob = Math.sin(y / 60) * 14;
      ctx.beginPath();
      ctx.arc(seaX + 4 + wob, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (track.id === 'capo') {
      // Rocky headland + warm limestone sea wall along the coast.
      ctx.fillStyle = '#6b5a44';
      for (let y = Math.floor(y0 / 130) * 130; y < y0 + h + 80; y += 130) {
        ctx.beginPath();
        ctx.ellipse(seaX + 26 + Math.sin(y / 90) * 10, y, 26, 16, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = track.wall;
      ctx.fillRect(seaX - 26, y0, 14, h + 80);
    }
  }
  // Harbor Pier: weathered-concrete panel grid + yellow quay curbing.
  if (track.id === 'harbor') {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    for (let x = Math.floor(x0 / 130) * 130; x < x0 + w + 80; x += 130) {
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h + 80); ctx.stroke();
    }
    for (let y = Math.floor(y0 / 130) * 130; y < y0 + h + 80; y += 130) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w + 80, y); ctx.stroke();
    }
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(x0, y0 + h + 40, w + 80, 10);
  }
  // Dusk light pools / snow drifts: soft radial glows from props.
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
        // Mediterranean cypress: tall narrow dark-green column.
        ctx.fillStyle = '#1f5c2e';
        ctx.beginPath(); ctx.ellipse(prop.x, prop.y, prop.r * 0.26, prop.r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2f7a48';
        ctx.beginPath(); ctx.ellipse(prop.x, prop.y - prop.r * 0.3, prop.r * 0.16, prop.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#235e3f';
        ctx.beginPath(); ctx.arc(prop.x, prop.y, prop.r * 0.62, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1d4d33';
        ctx.beginPath(); ctx.arc(prop.x - prop.r * 0.3, prop.y + prop.r * 0.2, prop.r * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2f7a48';
        ctx.beginPath(); ctx.arc(prop.x + prop.r * 0.25, prop.y - prop.r * 0.25, prop.r * 0.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (prop.kind === 'rock') {
      ctx.fillStyle = '#8fa3b5';
      ctx.beginPath(); ctx.ellipse(prop.x, prop.y, prop.r, prop.r * 0.62, prop.a, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(prop.x - prop.r * 0.3, prop.y - prop.r * 0.2, prop.r * 0.5, prop.r * 0.28, prop.a, 0, Math.PI * 2); ctx.fill();
    } else if (prop.kind === 'crate') {
      // Colourful shipping containers off the road.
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
      // Spectator grandstand along the start/finish straight.
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#d8d3c8';
      ctx.beginPath(); ctx.roundRect(-prop.r, -34, prop.r * 2, 68, 8); ctx.fill();
      ctx.fillStyle = '#12161f';
      ctx.beginPath(); ctx.roundRect(-prop.r, -34, prop.r * 2, 14, 8); ctx.fill();
      const seatCols = ['#ff3b1f', '#1e88ff', '#ffc41c', '#f5f2eb'];
      for (let row = 0; row < 2; row += 1) {
        for (let i = 0; i < 22; i += 1) {
          ctx.fillStyle = seatCols[(i + row) % seatCols.length];
          ctx.beginPath();
          ctx.arc(-prop.r + 16 + i * 30, -8 + row * 22, 7, 0, Math.PI * 2);
          ctx.fill();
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
  // Rubbered racing line — a subtler darker band down the middle.
  ctx.strokeStyle = PALETTE.tarmacLine;
  ctx.lineWidth = ROAD_HALF * 1.15;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
  // Crisp white boundary lines.
  for (const side of [-1, 1]) {
    const edge = edgePoints(track, 0, track.spline.length, side * (ROAD_HALF - 5), 18);
    strokePoly(ctx, edge, PALETTE.edge, 4);
  }
  ctx.restore();
}

function drawKerbsAndChevrons(ctx, track) {
  const groups = cornerGroups(track);
  for (const g of groups) {
    // Kerbs on both edges of the corner, alternating vermilion / ivory.
    for (const side of [-1, 1]) {
      const edge = edgePoints(track, g.s0, g.s1, side * (ROAD_HALF + 2), 12);
      // Alternating vermilion / ivory blocks: red dashes, then white dashes
      // offset by exactly one dash length so they fill the gaps.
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
    // Gravel trap OUTSIDE sharp corners only — the runoff side is opposite
    // the curvature sign (inside = the side the corner bends toward).
    const mid = (g.s0 + g.s1) / 2;
    const p = pointAt(track, mid);
    const dir = -Math.sign(p.curvature) || 1;
    if (Math.abs(p.curvature) > 0.0025) {
      const nx = Math.cos(p.angle + Math.PI / 2) * dir;
      const ny = Math.sin(p.angle + Math.PI / 2) * dir;
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.ellipse(p.x + nx * (ROAD_HALF + 62), p.y + ny * (ROAD_HALF + 62), 64, 36, p.angle, 0, Math.PI * 2);
      ctx.fill();
    // (Tire wall removed: on a double-hairpin the outside-edge polyline
    // of the second hairpin crossed the first hairpin's road and read as
    // a stray triangle. The gravel trap alone marks the runoff.)
    }
    // Braking chevrons on the approach, heavy hairpins only (|peak| > 0.0028),
    // never within 420 units of the start/finish line. Drivers hit Green
    // first, then Amber, then Red closest to the corner.
    let peak = 0;
    for (let s = g.s0; s <= g.s1; s += 14) peak = Math.max(peak, Math.abs(pointAt(track, s).curvature));
    if (peak <= 0.0028) continue;
    const len = track.spline.length;
    const chev = [PALETTE.chevRed, PALETTE.chevAmber, PALETTE.chevGreen];
    for (let i = 0; i < 3; i += 1) {
      const s = g.s0 - 120 - i * 78;
      const d = ((s % len) + len) % len;
      if (d < 420 || d > len - 420) continue;
      const q = pointAt(track, s);
      const qx = Math.cos(q.angle + Math.PI / 2);
      const qy = Math.sin(q.angle + Math.PI / 2);
      const fx = Math.cos(q.angle);
      const fy = Math.sin(q.angle);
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

function drawGantry(ctx, track, lights, go) {
  const p = pointAt(track, 0);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const fx = Math.cos(p.angle);
  const fy = Math.sin(p.angle);
  // Checkered finish stripe across the road.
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
  // Overhead beam: spans ACROSS the road between the two steel towers
  // (rotated 90° from the track direction), with a soft cast shadow on
  // the tarmac and the 5 lights along the spanning truss.
  const bx = p.x + fx * 52;
  const by = p.y + fy * 52;
  ctx.save();
  ctx.translate(bx + 8, by + 12);
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = 'rgba(8,10,16,0.35)';
  ctx.beginPath();
  ctx.roundRect(-ROAD_HALF - 6, -13, (ROAD_HALF + 6) * 2, 26, 6);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = '#2a3040';
  ctx.strokeStyle = '#f5f7fa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-ROAD_HALF - 6, -13, (ROAD_HALF + 6) * 2, 26, 6);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    const lx = -72 + i * 36;
    ctx.beginPath();
    ctx.arc(lx, 0, 11, 0, Math.PI * 2);
    ctx.fillStyle = go ? '#2fbf5a' : (i < lights ? '#ff2e1f' : '#3a4152');
    ctx.fill();
    ctx.strokeStyle = '#f5f7fa';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  // Gantry posts at both road edges.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#12161f';
    ctx.fillRect(p.x + nx * side * (ROAD_HALF + 10) - 7 + fx * 52, p.y + ny * side * (ROAD_HALF + 10) - 7 + fy * 52, 14, 14);
  }
}

function drawGrid(ctx, track, race) {
  const len = track.spline.length;
  // Grid boxes stay bold on the launch, then fade to 0.32 while racing so
  // the paint never fights the cars.
  const alpha = race && race.gridLaunch ? 0.78 : (race && (race.state === 'racing' || race.state === 'finished') ? 0.32 : 0.78);
  for (let i = 0; i < 6; i += 1) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const s = len - 46 - row * 150;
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
export function drawWorld(ctx, track, race, cam) {
  drawBiome(ctx, track, cam);
  drawProps(ctx, track, cam);
  drawTarmac(ctx, track);
  drawKerbsAndChevrons(ctx, track);
  drawGrid(ctx, track, race);
  drawGantry(ctx, track, race.lights, race.go);
}

/** Speed streaks along the outer viewport frame only, angled along the
 *  direction of travel — never stray ticks on mid-field grass. */
export function drawSpeedStreaks(ctx, speedKmh, heading = 0) {
  if (speedKmh < 180) return;
  const a = Math.min(0.5, (speedKmh - 180) / 160);
  ctx.save();
  ctx.strokeStyle = `rgba(245,247,250,${a.toFixed(2)})`;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  const dx = Math.cos(heading);
  const dy = Math.sin(heading);
  for (let i = 0; i < 14; i += 1) {
    const ang = (i / 14) * Math.PI * 2 + 0.35;
    const r0 = 560 + (i % 3) * 18;
    const px = cx + Math.cos(ang) * r0;
    const py = cy + Math.sin(ang) * r0 * 0.72;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dx * 44, py + dy * 44);
    ctx.stroke();
  }
  ctx.restore();
}
