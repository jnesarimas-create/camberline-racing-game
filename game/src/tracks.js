// Tracks: closed Catmull-Rom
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
function minDistToSpline(track, x, y) {
  let best = Infinity;
  for (const p of track.spline.pts) {
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function scatterProps(track, seed, count, kinds) {
  const rng = createRandom(seed);
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = track.bounds.x0 + rng() * (track.bounds.x1 - track.bounds.x0);
    const y = track.bounds.y0 + rng() * (track.bounds.y1 - track.bounds.y0);
    if (minDistToSpline(track, x, y) < ROAD_HALF + 70) continue;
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
  // Per-track keep-filter for
  if (def.propKeep) track.props = track.props.filter(def.propKeep);
  if (def.landmarks) {
    track.props = track.props.filter((p) => !def.landmarks.some((l) => Math.hypot(p.x - l.x, p.y - l.y) < 100));
  }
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
    propKeep: (p) => p.y < 1510 && p.x < 2140,
    ground: '#3d8d46',
    groundDark: '#2f7038',
    sea: '#108ca8',
    seaDeep: '#0a647d',
    foam: '#eaf6f4',
    wall: '#dfc092',
    points: [
      { x: 1100, y: 1430 }, { x: 1600, y: 1430 }, { x: 1900, y: 1430 },
      { x: 2040, y: 1392 }, { x: 2142, y: 1290 }, { x: 2180, y: 1150 },
      { x: 2142, y: 1010 }, { x: 2040, y: 908 }, { x: 1900, y: 810 },
      { x: 1600, y: 760 }, { x: 1300, y: 860 }, { x: 1000, y: 760 },
      { x: 680, y: 810 },
      { x: 540, y: 908 }, { x: 438, y: 1010 }, { x: 400, y: 1150 },
      { x: 438, y: 1290 }, { x: 540, y: 1392 }, { x: 680, y: 1430 },
    ],
    landmarks: [
      // Grandstand west, clear of the
      { x: 840, y: 1140, kind: 'stand', r: 140, a: 0 },
      { x: 1600, y: 1240, kind: 'garage', r: 130, a: 0 },
      { x: 1600, y: 1300, kind: 'pitlane', r: 130, a: 0 },
      { x: 840, y: 1068, kind: 'plaza', r: 140, a: 0 },
      { x: 1020, y: 1010, kind: 'cypress', r: 24, a: 0 },
      { x: 1075, y: 995, kind: 'cypress', r: 26, a: 0 },
      { x: 1130, y: 1015, kind: 'cypress', r: 28, a: 0 },
      { x: 1700, y: 1010, kind: 'olive', r: 24, a: 0 },
      { x: 1760, y: 1000, kind: 'olive', r: 22, a: 0 },
      { x: 1040, y: 1210, kind: 'tree', r: 22, a: 0 },
      { x: 1105, y: 1185, kind: 'tree', r: 26, a: 0 },
      { x: 1055, y: 1285, kind: 'tree', r: 20, a: 0 },
      // Braking boards (100, 50) on
      { x: 1834, y: 1290, kind: 'distboard', r: 17, a: 0, label: '100' },
      { x: 1898, y: 1290, kind: 'distboard', r: 17, a: 0, label: '50' },
      // Upper-right infield diorama:
      { x: 1820, y: 1145, kind: 'villa', r: 42, a: 0 },
      // Spectator yacht moored in the
      { x: 1680, y: 1700, kind: 'yacht', r: 46, a: 0 },
      { x: 1770, y: 1105, kind: 'cypress', r: 22, a: 0 },
      { x: 1885, y: 1105, kind: 'olive', r: 22, a: 0 },
      { x: 1905, y: 1185, kind: 'cypress', r: 20, a: 0 },
      { x: 1905, y: 1215, kind: 'gpsign', r: 30, a: 0 },
    ],
  }),
  glacier: makeTrack({
    id: 'glacier',
    name: 'Glacier Crest',
    blurb: 'Alpine switchbacks — heavy braking hairpins, pine walls.',
    seed: 23,
    propCount: 14,
    propKinds: ['rock'],
    propKeep: (p) => !(p.x > 1700 && p.x < 2050 && p.y > 1500 && p.y < 1750),
    ground: '#e8f0f7',
    groundDark: '#c9d8e6',
    sea: '#b8d2e8',
    seaDeep: '#9dbfd9',
    foam: '#ffffff',
    wall: '#8fa3b5',
    points: [
      { x: 1100, y: 1980 }, { x: 1600, y: 1980 }, { x: 1950, y: 1960 },
      { x: 2120, y: 1750 }, { x: 2160, y: 1400 }, { x: 2140, y: 1100 },
      { x: 2050, y: 900 }, { x: 1938, y: 721 },
      { x: 1910, y: 580 }, { x: 1862, y: 440 }, { x: 1760, y: 338 },
      { x: 1620, y: 300 },
      { x: 1400, y: 300 }, { x: 1000, y: 300 }, { x: 700, y: 300 },
      { x: 560, y: 338 }, { x: 458, y: 440 }, { x: 420, y: 580 },
      { x: 458, y: 720 }, { x: 560, y: 822 }, { x: 700, y: 860 },
      { x: 1000, y: 860 }, { x: 1450, y: 860 },
      { x: 1590, y: 898 }, { x: 1692, y: 1000 }, { x: 1730, y: 1140 },
      { x: 1692, y: 1280 }, { x: 1590, y: 1382 }, { x: 1450, y: 1420 },
      { x: 1000, y: 1420 }, { x: 700, y: 1420 },
      { x: 560, y: 1458 }, { x: 458, y: 1560 }, { x: 420, y: 1700 },
      { x: 458, y: 1840 }, { x: 560, y: 1942 }, { x: 700, y: 1980 },
    ],
    // Alpine landmarks around hairpin
    landmarks: [
      // Top-left cluster, shifted
      { x: 985, y: 1080, kind: 'pine', r: 26 },
      { x: 1017, y: 1098, kind: 'pine', r: 22 },
      { x: 955, y: 1102, kind: 'pine', r: 24 },
      { x: 1003, y: 1118, kind: 'pine', r: 20 },
      { x: 963, y: 1120, kind: 'pine', r: 23 },
      { x: 1100, y: 1255, kind: 'pine', r: 25 },
      { x: 1135, y: 1267, kind: 'pine', r: 21 },
      { x: 1068, y: 1269, kind: 'pine', r: 24 },
      { x: 1120, y: 1273, kind: 'pine', r: 20 },
      { x: 1082, y: 1271, kind: 'pine', r: 22 },
      { x: 1900, y: 1300, kind: 'pine', r: 24 },
      { x: 1930, y: 1315, kind: 'pine', r: 21 },
      { x: 1872, y: 1318, kind: 'pine', r: 23 },
      { x: 1915, y: 1330, kind: 'pine', r: 20 },
      { x: 1880, y: 1328, kind: 'pine', r: 22 },
      { x: 1750, y: 750, kind: 'pine', r: 25 },
      { x: 1780, y: 762, kind: 'pine', r: 21 },
      { x: 1722, y: 765, kind: 'pine', r: 23 },
      { x: 1766, y: 775, kind: 'pine', r: 20 },
      { x: 1730, y: 772, kind: 'pine', r: 22 },
      { x: 980, y: 1080, kind: 'pine', r: 24 },
      { x: 1080, y: 1050, kind: 'pine', r: 20 },
      { x: 1180, y: 1100, kind: 'pine', r: 26 },
      { x: 1280, y: 1060, kind: 'pine', r: 22 },
      { x: 1020, y: 1200, kind: 'pine', r: 25 },
      { x: 1150, y: 1230, kind: 'pine', r: 21 },
      { x: 1360, y: 1235, kind: 'pine', r: 24 },
      { x: 1350, y: 1130, kind: 'pine', r: 20 },
      { x: 1100, y: 1160, kind: 'pine', r: 23 },
      { x: 1950, y: 1080, kind: 'pine', r: 22 },
      { x: 1970, y: 1150, kind: 'pine', r: 25 },
      { x: 1980, y: 1200, kind: 'pine', r: 21 },
      { x: 1970, y: 1300, kind: 'pine', r: 24 },
      { x: 2020, y: 1380, kind: 'pine', r: 20 },
      { x: 2004, y: 1394, kind: 'pine', r: 23 },
      { x: 2000, y: 1270, kind: 'pine', r: 22 },
      { x: 1960, y: 1120, kind: 'pine', r: 25 },
      { x: 1940, y: 1050, kind: 'pine', r: 20 },
      { x: 1250, y: 1200, kind: 'chalet', r: 55, a: 0 },
      { x: 1600, y: 650, kind: 'crag', r: 70, a: 0 },
      { x: 850, y: 1200, kind: 'crag', r: 60, a: 0 },
      // Slalom banner, open mid-left
      { x: 1000, y: 1248, kind: 'slalom', r: 40, a: 0 },
      // Red catch-fencing on a 260-unit
      { x: 1936, y: 1170, kind: 'apexsign', r: 26, a: 0 },
      { x: 1930, y: 1240, kind: 'apexsign', r: 26, a: 0 },
      { x: 2075, y: 1140, kind: 'fence', r: 60, a: 1.57 },
      { x: 1888, y: 1393, kind: 'fence', r: 100, a: 2.62 },
    ],
  }),
  harbor: makeTrack({
    id: 'harbor',
    name: 'Harbor Pier',
    blurb: 'Golden-dusk dockside — long straight, stadium chicane.',
    seed: 37,
    // propCount 0 — random crates
    propCount: 0,
    propKinds: ['crate'],
    ground: '#687382',
    groundDark: '#5a6572',
    sea: '#0e2d4f',
    seaDeep: '#0a1f38',
    foam: '#3d6a94',
    wall: '#ffb84d',
    points: [
      { x: 1000, y: 1650 }, { x: 1500, y: 1650 }, { x: 1980, y: 1650 },
      { x: 2120, y: 1612 }, { x: 2222, y: 1510 }, { x: 2260, y: 1370 },
      { x: 2260, y: 1000 }, { x: 2260, y: 760 },
      { x: 2222, y: 620 }, { x: 2120, y: 518 }, { x: 1980, y: 480 },
      { x: 1566, y: 480 },
      { x: 1459, y: 501 }, { x: 1368, y: 562 },
      { x: 1132, y: 798 }, { x: 1041, y: 859 }, { x: 934, y: 880 },
      { x: 600, y: 880 },
      { x: 460, y: 918 }, { x: 358, y: 1020 }, { x: 320, y: 1160 },
      { x: 320, y: 1370 },
      { x: 358, y: 1510 }, { x: 460, y: 1612 }, { x: 600, y: 1650 },
    ],
    landmarks: [
      // Container stacks clear of the
      { x: 835, y: 1400, kind: 'containers', r: 60, a: 0 },
      { x: 1320, y: 1350, kind: 'containers', r: 60, a: 0 },
      { x: 1150, y: 1450, kind: 'crane', r: 450, a: 0 },
      { x: 710, y: 1425, kind: 'floodlight', r: 120, a: 0 },
      { x: 1020, y: 1425, kind: 'floodlight', r: 120, a: 0 },
      { x: 1445, y: 1425, kind: 'floodlight', r: 120, a: 0 },
      { x: 1660, y: 1500, kind: 'marshal', r: 30, a: 0 },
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
