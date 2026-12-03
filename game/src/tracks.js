// CAMBERLINE tracks — closed Catmull-Rom spline circuits, sampled once into
// a dense polyline with curvature, plus the per-track biome that frames them.
// A car's progress is a single number s (distance along the spline), so the
// race, the AI and the screenshot staging all speak the same language.
import { ROAD_HALF } from './config.js';
import { createRandom } from './random.js';

export const SAMPLES = 720;

/**
 * Centripetal Catmull-Rom: the parameter step between control points is the
 * square root of their distance, so the curve never overshoots or cusps
 * when legs have uneven lengths (a long straight next to a short arc leg).
 * Uniform CR bulged at exactly those junctions — the hairpins kinked.
 */
function catmull(p0, p1, p2, p3, t) {
  const t0 = 0;
  const t1 = t0 + Math.sqrt(Math.hypot(p1.x - p0.x, p1.y - p0.y));
  const t2 = t1 + Math.sqrt(Math.hypot(p2.x - p1.x, p2.y - p1.y));
  const t3 = t2 + Math.sqrt(Math.hypot(p3.x - p2.x, p3.y - p2.y));
  const tt = t1 + (t2 - t1) * t;
  const lerp = (a, b, ta, tb, tx) => {
    const f = tb === ta ? 0 : (tx - ta) / (tb - ta);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  const a1 = lerp(p0, p1, t0, t1, tt);
  const a2 = lerp(p1, p2, t1, t2, tt);
  const a3 = lerp(p2, p3, t2, t3, tt);
  const b1 = lerp(a1, a2, t0, t2, tt);
  const b2 = lerp(a2, a3, t1, t3, tt);
  return lerp(b1, b2, t1, t2, tt);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function buildSpline(points) {
  const n = points.length;
  const pts = [];
  const per = Math.max(8, Math.floor(SAMPLES / n));
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < per; k += 1) pts.push(catmull(p0, p1, p2, p3, k / per));
  }
  // Cumulative distance, tangent angle and curvature per sample.
  const dist = new Float64Array(pts.length + 1);
  const angle = new Float64Array(pts.length);
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    dist[i + 1] = dist[i] + Math.hypot(b.x - a.x, b.y - a.y);
    angle[i] = Math.atan2(b.y - a.y, b.x - a.x);
  }
  const length = dist[pts.length];
  const curv = new Float64Array(pts.length);
  for (let i = 0; i < pts.length; i += 1) {
    const d = wrapAngle(angle[(i + 1) % pts.length] - angle[(i - 1 + pts.length) % pts.length]);
    curv[i] = d / Math.max(1, (dist[i + 1] - dist[i]) * 2);
  }
  return { pts, dist, angle, curv, length };
}

function sampleAt(spline, s) {
  const { pts, dist, angle, curv, length } = spline;
  let w = ((s % length) + length) % length;
  let lo = 0;
  let hi = pts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dist[mid + 1] < w) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, pts.length - 1);
  const segLen = Math.max(0.001, dist[i + 1] - dist[i]);
  const f = Math.min(1, Math.max(0, (w - dist[i]) / segLen));
  const a = pts[i];
  const b = pts[(i + 1) % pts.length];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    angle: angle[i],
    curvature: curv[i],
    index: i,
    s: w,
  };
}

/** Nearest spline distance to (x, y), searching a window around guessS. */
function nearestS(spline, x, y, guessS) {
  const { pts, length } = spline;
  const step = length / pts.length;
  const centre = Math.floor((((guessS % length) + length) % length) / step);
  const span = 90;
  let best = -1;
  let bestD = Infinity;
  for (let k = -span; k <= span; k += 1) {
    const i = (centre + k + pts.length * 4) % pts.length;
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // Refine: walk a few steps either way while distance still falls.
  for (let dir = -1; dir <= 1; dir += 2) {
    let i = best;
    for (let k = 0; k < 12; k += 1) {
      const j = (i + dir + pts.length) % pts.length;
      const dx = pts[j].x - x;
      const dy = pts[j].y - y;
      if (dx * dx + dy * dy < bestD) { bestD = dx * dx + dy * dy; i = j; }
      else break;
    }
    if (i !== best) best = i;
  }
  const p = pts[best];
  const a = sampleAt(spline, best * step);
  const nx = x - p.x;
  const ny = y - p.y;
  const lateral = nx * Math.cos(a.angle + Math.PI / 2) + ny * Math.sin(a.angle + Math.PI / 2);
  return { s: best * step, lateral, dist: Math.sqrt(bestD) };
}

/** Scatter props (pines, walls, light pools) seeded outside the tarmac. */
function scatterProps(track, seed, count, kinds) {
  const rng = createRandom(seed);
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = track.bounds.x0 + rng() * (track.bounds.x1 - track.bounds.x0);
    const y = track.bounds.y0 + rng() * (track.bounds.y1 - track.bounds.y0);
    const near = nearestS(track.spline, x, y, 0);
    if (near.dist < ROAD_HALF + 70) continue;
    out.push({ x, y, kind: kinds[Math.floor(rng() * kinds.length)], r: 14 + rng() * 34, a: rng() * Math.PI * 2 });
  }
  return out;
}

function makeTrack(def) {
  const spline = buildSpline(def.points);
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const p of def.points) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  const track = { ...def, spline, bounds: { x0: x0 - 320, y0: y0 - 320, x1: x1 + 320, y1: y1 + 320 } };
  track.props = scatterProps(track, def.seed, def.propCount, def.propKinds);
  if (def.landmarks) track.props.push(...def.landmarks);
  return track;
}

export const TRACKS = {
  capo: makeTrack({
    id: 'capo',
    name: 'Capo Vento',
    blurb: 'Mediterranean coastal loop — sea hairpin, limestone walls.',
    seed: 11,
    propCount: 26,
    propKinds: ['tree'],
    ground: '#3d8d46',
    groundDark: '#2f7038',
    sea: '#128aa4',
    seaDeep: '#0b627a',
    foam: '#eaf6f4',
    wall: '#dfc092',
    points: [
      { x: 1100, y: 1330 }, { x: 1600, y: 1330 }, { x: 1950, y: 1300 },
      { x: 2130, y: 1180 }, { x: 2180, y: 980 }, { x: 2100, y: 800 },
      { x: 1960, y: 720 }, { x: 1780, y: 640 }, { x: 1560, y: 520 },
      { x: 1380, y: 420 }, { x: 1200, y: 380 }, { x: 980, y: 360 },
      { x: 760, y: 420 }, { x: 600, y: 540 }, { x: 480, y: 720 },
      { x: 420, y: 900 }, { x: 400, y: 1080 }, { x: 460, y: 1240 },
      { x: 640, y: 1320 }, { x: 1100, y: 1330 },
    ],
    landmarks: [{ x: 1200, y: 1570, kind: 'stand', r: 330, a: 0 }],
  }),
  glacier: makeTrack({
    id: 'glacier',
    name: 'Glacier Crest',
    blurb: 'Alpine switchbacks — heavy braking hairpins, pine walls.',
    seed: 23,
    propCount: 46,
    propKinds: ['pine', 'rock'],
    ground: '#e8f0f7',
    groundDark: '#c9d8e6',
    sea: '#b8d2e8',
    seaDeep: '#9dbfd9',
    foam: '#ffffff',
    wall: '#8fa3b5',
    points: [
      { x: 1100, y: 1340 }, { x: 1600, y: 1330 }, { x: 1900, y: 1240 },
      { x: 2050, y: 1050 }, { x: 2000, y: 860 }, { x: 1780, y: 720 },
      { x: 1500, y: 560 }, { x: 1240, y: 410 }, { x: 980, y: 400 },
      { x: 700, y: 490 }, { x: 1180, y: 840 }, { x: 700, y: 1090 },
      { x: 1000, y: 1300 }, { x: 1100, y: 1340 },
    ],
  }),
  harbor: makeTrack({
    id: 'harbor',
    name: 'Harbor Pier',
    blurb: 'Golden-dusk dockside — long straight, stadium chicane.',
    seed: 37,
    propCount: 30,
    propKinds: ['light', 'crate'],
    ground: '#687382',
    groundDark: '#5a6572',
    sea: '#0e2d4f',
    seaDeep: '#0a1f38',
    foam: '#3d6a94',
    wall: '#ffb84d',
    points: [
      { x: 1000, y: 1300 }, { x: 1500, y: 1300 }, { x: 1950, y: 1290 },
      { x: 2140, y: 1150 }, { x: 2160, y: 900 }, { x: 2080, y: 720 },
      { x: 1900, y: 560 }, { x: 1600, y: 500 }, { x: 1400, y: 480 },
      { x: 1300, y: 620 }, { x: 1150, y: 480 }, { x: 900, y: 470 },
      { x: 650, y: 520 }, { x: 450, y: 700 }, { x: 380, y: 950 },
      { x: 400, y: 1150 }, { x: 550, y: 1280 }, { x: 1000, y: 1300 },
    ],
  }),
};

export const TRACK_ORDER = ['capo', 'glacier', 'harbor'];

/** Spline point at distance s along the track. */
export function pointAt(track, s) {
  return sampleAt(track.spline, s);
}

/** Distance from the start line (s = 0) to the sharpest corner in [s0, s1]. */
export function sharpestCorner(track, s0, s1) {
  const step = track.spline.length / SAMPLES;
  let bestS = s0;
  let bestC = 0;
  for (let s = s0; s <= s1; s += step) {
    const c = Math.abs(sampleAt(track.spline, s).curvature);
    if (c > bestC) { bestC = c; bestS = s; }
  }
  return { s: bestS, curvature: bestC };
}

/** Signed lateral offset + nearest s for a world point. */
export function trackPosition(track, x, y, guessS) {
  return nearestS(track.spline, x, y, guessS);
}

/** Curvature a given distance ahead of s (for braking points / AI). */
export function curvatureAhead(track, s, ahead) {
  return sampleAt(track.spline, s + ahead).curvature;
}

/** Minimap polyline: the spline downsampled to ~48 points. */
export function minimapPoints(track) {
  const out = [];
  const n = 48;
  for (let i = 0; i < n; i += 1) {
    const p = sampleAt(track.spline, (i / n) * track.spline.length);
    out.push({ x: p.x, y: p.y });
  }
  return out;
}
