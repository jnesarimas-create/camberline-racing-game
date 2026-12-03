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
  // Inversion guard: if the offset curve folds back on itself (the offset
  // step runs backwards along the tangent — turn radius < |offset|), clamp
  // the point forward along the tangent instead of emitting a bowtie.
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
    // World-space ridges/outcrops locked to the track bounds (never
    // camera-relative x0 + fx*w).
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
    // Exposed alpine granite outcrops near the hairpins.
    ctx.fillStyle = '#8fa3b5';
    for (const [fx, fy] of [[0.3, 0.3], [0.7, 0.68], [0.55, 0.45]]) {
      ctx.beginPath();
      ctx.ellipse(b.x0 + fx * (b.x1 - b.x0), b.y0 + fy * (b.y1 - b.y0), 52, 30, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Water alongside the track — drawn BEFORE the tarmac so the road covers
  // it where they overlap. The shoreline is an organic wavy edge that
  // follows the track's own east outline (per-row max spline x + 40), so it
  // can never slice through the hairpin interior as a straight wall. Only
  // rows where the east leg actually reaches x > 2000 get sea.
  if (track.id !== 'glacier') {
    const rowH = 40;
    const x1 = x0 + w + 800;
    for (let y = Math.floor(y0 / rowH) * rowH; y < y0 + h + 80; y += rowH) {
      let maxX = -Infinity;
      for (const p of track.spline.pts) {
        if (p.y >= y && p.y < y + rowH && p.x > maxX) maxX = p.x;
      }
      if (maxX < 2000) continue;
      const edge = maxX + 40 + Math.sin(y / 170) * 26;
      if (edge >= x1) continue;
      ctx.fillStyle = track.sea;
      ctx.fillRect(edge, y, x1 - edge, rowH + 1);
      ctx.fillStyle = track.seaDeep;
      ctx.fillRect(edge + 60 + Math.sin(y / 90) * 12, y, x1 - edge - 60, rowH + 1);
      ctx.fillStyle = track.foam;
      ctx.beginPath();
      ctx.arc(edge + 4 + Math.sin(y / 60) * 8, y + rowH / 2, 7, 0, Math.PI * 2);
      ctx.fill();
      if (track.id === 'capo') {
        ctx.fillStyle = '#6b5a44';
        ctx.beginPath();
        ctx.ellipse(edge + 26 + Math.sin(y / 90) * 10, y + rowH / 2, 26, 16, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = track.wall;
        ctx.fillRect(edge - 14, y, 14, rowH + 1);
      }
    }
    // Harbor Pier: deep cobalt basin + yellow quay wall SOUTH of the bottom
    // straight, inside the grid-launch viewport (strictly outside the road:
    // the road's southern edge is y 1410, the basin starts at y 1440).
    if (track.id === 'harbor') {
      ctx.fillStyle = '#ffb84d';
      ctx.fillRect(x0, 1426, w + 80, 14);
      ctx.fillStyle = track.sea;
      ctx.fillRect(x0, 1440, w + 80, Math.max(0, y0 + h + 80 - 1440));
      ctx.fillStyle = track.seaDeep;
      ctx.fillRect(x0, 1500, w + 80, Math.max(0, y0 + h + 80 - 1500));
      ctx.fillStyle = track.foam;
      for (let x = Math.floor(x0 / 90) * 90; x < x0 + w + 80; x += 90) {
        ctx.beginPath();
        ctx.arc(x + Math.sin(x / 70) * 10, 1470 + Math.sin(x / 50) * 8, 6, 0, Math.PI * 2);
        ctx.fill();
      }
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
        // Lush clustered Mediterranean canopy: ground shadow + three
        // overlapping circles (dark / mid / light green).
        ctx.fillStyle = 'rgba(8,10,16,0.25)';
        ctx.beginPath(); ctx.ellipse(prop.x + 8, prop.y + prop.r * 0.7, prop.r * 0.7, prop.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f5c2e';
        ctx.beginPath(); ctx.arc(prop.x - prop.r * 0.3, prop.y + prop.r * 0.15, prop.r * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2f7a48';
        ctx.beginPath(); ctx.arc(prop.x + prop.r * 0.3, prop.y + prop.r * 0.1, prop.r * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a9a5e';
        ctx.beginPath(); ctx.arc(prop.x, prop.y - prop.r * 0.35, prop.r * 0.42, 0, Math.PI * 2); ctx.fill();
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
      // Multi-tier architectural grandstand: drop shadow, three stepped
      // seating tiers, angled roof canopy, red fascia, support posts.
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
        ctx.fillRect(i * 120 - 4, 48, 8, 22);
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
  const drawnChev = []; // s-values already painted, for overlap dedupe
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
    // Gravel runoff: a curved band hugging the OUTER kerb of sharp corners
    // (offset ROAD_HALF+6..+88) with rake lines and a dashed red/white tire
    // barrier on its outer edge. No free-floating ellipses — the band
    // follows the kerb polyline by construction. Outside = opposite the
    // curvature sign (inside = the side the corner bends toward).
    const mid = (g.s0 + g.s1) / 2;
    const p = pointAt(track, mid);
    const dir = -Math.sign(p.curvature) || 1;
    if (Math.abs(p.curvature) > 0.0025) {
      const band = edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 47), 12);
      strokePoly(ctx, band, '#c9a86a', 84);
      strokePoly(ctx, edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 30), 12), 'rgba(0,0,0,0.12)', 3, [10, 14]);
      strokePoly(ctx, edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 64), 12), 'rgba(0,0,0,0.12)', 3, [10, 14]);
      const barrier = edgePoints(track, g.s0, g.s1, dir * (ROAD_HALF + 90), 12);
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
    // Braking chevrons on the approach, heavy hairpins only (|peak| > 0.0028),
    // never within 600 units of the start/finish line, one set per hairpin
    // (skip if within 300 of an already-painted chevron). Drivers hit Green
    // first, then Amber, then Red closest to the corner.
    let peak = 0;
    for (let s = g.s0; s <= g.s1; s += 14) peak = Math.max(peak, Math.abs(pointAt(track, s).curvature));
    if (peak <= 0.0028) continue;
    const len = track.spline.length;
    const chev = [PALETTE.chevRed, PALETTE.chevAmber, PALETTE.chevGreen];
    // Dedupe per SET (anchor = first chevron): skip the whole group if its
    // anchor sits within 300 of an already-painted set.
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
      if (d < 600 || d > len - 600) continue;
      drawnChev.push(d);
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

// Finish stripe + gantry shadow + posts: painted on the tarmac BEFORE the
// cars, so the road markings sit under the field.
function drawFinishStripeAndGantryShadow(ctx, track) {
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
  // Soft cast shadow of the overhead beam on the tarmac.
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
  // Gantry posts at both road edges.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#12161f';
    ctx.fillRect(p.x + nx * side * (ROAD_HALF + 10) - 7 + fx * 52, p.y + ny * side * (ROAD_HALF + 10) - 7 + fy * 52, 14, 14);
  }
}

// Overhead gantry truss + 5 lights + CAMBERLINE header: painted AFTER the
// cars (and after the smoke) so cars pass UNDER the beam — true 2.5D depth.
export function drawOverheadGantry(ctx, track, lights, go) {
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
  ctx.roundRect(-ROAD_HALF - 6, -13, (ROAD_HALF + 6) * 2, 26, 6);
  ctx.fill();
  ctx.stroke();
  // CAMBERLINE header strip along the top of the truss.
  ctx.fillStyle = '#12161f';
  ctx.fillRect(-ROAD_HALF - 6, -13, (ROAD_HALF + 6) * 2, 7);
  ctx.fillStyle = '#f5f7fa';
  ctx.font = '700 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C A M B E R L I N E', 0, -9);
  for (let i = 0; i < 5; i += 1) {
    const lx = -72 + i * 36;
    // Bright soft halo around each lens.
    const halo = ctx.createRadialGradient(lx, 0, 2, lx, 0, 18);
    halo.addColorStop(0, go ? 'rgba(47,191,90,0.5)' : 'rgba(255,46,31,0.4)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, 0, 11, 0, Math.PI * 2);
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
  // Grid boxes stay bold on the launch, then fade to 0.32 while racing so
  // the paint never fights the cars.
  const alpha = race && race.gridLaunch ? 0.78 : (race && (race.state === 'racing' || race.state === 'finished') ? 0.32 : 0.78);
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
export function drawWorld(ctx, track, race, cam) {
  drawBiome(ctx, track, cam);
  drawProps(ctx, track, cam);
  drawTarmac(ctx, track);
  drawKerbsAndChevrons(ctx, track);
  drawGrid(ctx, track, race);
  drawFinishStripeAndGantryShadow(ctx, track);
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
