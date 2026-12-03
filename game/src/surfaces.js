// Surface tiles: cached 128x128
import { createRandom } from './random.js';

const tiles = new Map();
function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function patch(g, rng, alpha) {
  const x = rng() * 128, y = rng() * 128;
  const r = 18 + rng() * 16;
  // Toroidal wrap: draw at all 9
  // ever form on a 128x128 tile
  for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) {
    const rg = g.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, r);
    rg.addColorStop(0, `rgba(0,0,0,${alpha})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    dot(g, x + dx, y + dy, 36);
  }
}

function makeTile(kind) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const rng = createRandom(kind === 'asphalt' ? 101 : kind === 'turf' ? 202 : kind === 'concrete' ? 303 : 404);
  if (kind === 'asphalt') {
    // Dense dark + light speckles over
    for (let i = 0; i < 900; i += 1) {
      g.fillStyle = rng() < 0.62 ? `rgba(0,0,0,${(0.08 + rng() * 0.12).toFixed(2)})` : `rgba(255,255,255,${(0.04 + rng() * 0.07).toFixed(2)})`;
      dot(g, rng() * 128, rng() * 128, 0.6 + rng() * 1.4);
    }
    for (let i = 0; i < 4; i += 1) patch(g, rng, '0.10');
  } else if (kind === 'turf') {
    // Fine grass blades: short
    const cols = ['#2f7a48', '#4a9a5e', '#1f5c2e'];
    for (let i = 0; i < 700; i += 1) {
      const x = rng() * 128, y = rng() * 128, len = 2 + rng() * 3;
      g.strokeStyle = cols[Math.floor(rng() * 3)];
      g.globalAlpha = 0.12 + rng() * 0.18;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 2, y - len); g.stroke();
    }
    g.globalAlpha = 1;
  } else if (kind === 'concrete') {
    // Expansion joints every 64 px +
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    g.lineWidth = 1;
    for (let x = 0; x <= 128; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    for (let y = 0; y <= 128; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
    for (let i = 0; i < 5; i += 1) patch(g, rng, '0.09');
    for (let i = 0; i < 260; i += 1) {
      g.fillStyle = `rgba(0,0,0,${(0.05 + rng() * 0.08).toFixed(2)})`;
      dot(g, rng() * 128, rng() * 128, 0.6 + rng());
    }
  } else {
    // Alpine snowfield: dappled
    // all 9 toroidal offsets so the
    for (let i = 0; i < 16; i += 1) {
      const x = rng() * 128;
      const y = rng() * 128;
      const r = 10 + rng() * 26;
      for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, 'rgba(120,150,190,0.11)');
        grad.addColorStop(1, 'rgba(120,150,190,0)');
        g.fillStyle = grad;
        dot(g, x + dx, y + dy, r);
      }
    }
    // Frost glints: wrapped at all 9
    // so no half-glint can ever clip
    for (let i = 0; i < 120; i += 1) {
      const gx = rng() * 128, gy = rng() * 128, gr = 0.7 + rng() * 0.9;
      g.fillStyle = `rgba(255,255,255,${(0.25 + rng() * 0.4).toFixed(2)})`;
      for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) dot(g, gx + dx, gy + dy, gr);
    }
  }
  return c;
}

/** Cached offscreen tile canvas for a surface kind. */
export function tileCanvas(kind) {
  if (!tiles.has(kind)) tiles.set(kind, makeTile(kind));
  return tiles.get(kind);
}
