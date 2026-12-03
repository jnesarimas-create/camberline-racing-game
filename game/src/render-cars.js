// CAMBERLINE car rendering — a 4-layer extruded 2.5D body: contact shadow,
// steerable wheels, lower skirt, upper chassis with nose/wing highlights,
// cockpit and visor. Every class has its own silhouette so the 6-car field
// reads at a glance even at 256x160.
import { PALETTE } from './config.js';

/** Draw one car at its world position, rotated to its heading. */
export function drawExtrudedCar(ctx, car) {
  const spec = car.spec;
  const L = spec.length;
  const W = spec.width;
  const liv = car.livery;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // 1 — contact shadow, offset down-right in world space (unrotated).
  ctx.restore();
  ctx.save();
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(car.x + 5, car.y + 7, L * 0.52, W * 0.56, car.heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // 2 — wheels: front pair steers with the car.
  ctx.fillStyle = '#0c0e12';
  const wheelW = 16;
  const wheelL = 24;
  const wy = W / 2 - 2;
  drawWheel(ctx, L * 0.32, -wy, wheelL, wheelW, car.steer * 0.42);
  drawWheel(ctx, L * 0.32, wy, wheelL, wheelW, car.steer * 0.42);
  drawWheel(ctx, -L * 0.32, -wy, wheelL, wheelW, 0);
  drawWheel(ctx, -L * 0.32, wy, wheelL, wheelW, 0);
  // 3 — lower skirt (extrusion step): darker, offset down 3 px.
  ctx.fillStyle = liv.dark;
  roundRect(ctx, -L / 2, -W / 2 + 3, L, W, 10);
  ctx.fill();
  // 4 — upper chassis: the silhouette, per class.
  ctx.fillStyle = liv.body;
  if (spec.kind === 'dart') drawDartBody(ctx, L, W);
  else if (spec.kind === 'gt') drawGTBody(ctx, L, W);
  else drawRallyBody(ctx, L, W);
  // Nose + wing highlight stripe down the centre — clamped strictly
  // inside the body (nose is at +L/2; the old stripe poked 0.20*L past it).
  ctx.fillStyle = liv.light;
  ctx.globalAlpha = 0.85;
  roundRect(ctx, -L * 0.28, -3, L * 0.52, 6, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Twin racing stripes on the GT, hood lamps on the rally hatch.
  if (spec.kind === 'gt') {
    ctx.fillStyle = liv.light;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-L * 0.3, -W * 0.3, L * 0.62, 5);
    ctx.fillRect(-L * 0.3, W * 0.3 - 5, L * 0.62, 5);
    ctx.globalAlpha = 1;
  } else if (spec.kind === 'rally') {
    ctx.fillStyle = '#f5f7fa';
    ctx.beginPath(); ctx.arc(L * 0.34, -W * 0.22, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(L * 0.34, W * 0.22, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Cockpit / visor + rollbar.
  ctx.fillStyle = '#12161f';
  if (spec.kind === 'dart') {
    roundRect(ctx, -L * 0.08, -9, L * 0.24, 18, 8);
    ctx.fill();
    ctx.fillStyle = '#7ec8f2';
    roundRect(ctx, L * 0.02, -7, L * 0.1, 14, 6);
    ctx.fill();
  } else if (spec.kind === 'gt') {
    // Wide-body coupe: curved wrap-around windshield.
    roundRect(ctx, -L * 0.12, -W * 0.3, L * 0.34, W * 0.6, 8);
    ctx.fill();
    ctx.fillStyle = '#7ec8f2';
    ctx.beginPath();
    ctx.moveTo(L * 0.16, -W * 0.26);
    ctx.quadraticCurveTo(L * 0.22, 0, L * 0.16, W * 0.26);
    ctx.lineTo(-L * 0.02, W * 0.24);
    ctx.lineTo(-L * 0.02, -W * 0.24);
    ctx.closePath();
    ctx.fill();
  } else {
    // Rally hatch: roof scoop + compact windshield + hatchback spoiler lip.
    roundRect(ctx, -L * 0.12, -W * 0.3, L * 0.34, W * 0.6, 8);
    ctx.fill();
    ctx.fillStyle = '#7ec8f2';
    roundRect(ctx, L * 0.02, -W * 0.24, L * 0.14, W * 0.48, 6);
    ctx.fill();
    ctx.fillStyle = liv.light;
    roundRect(ctx, -L * 0.05, -W * 0.16, L * 0.18, W * 0.32, 4);
    ctx.fill();
  }
  // Rear wing per class: tall open-wheel wing, broad GT wing, rally lip.
  ctx.fillStyle = '#12161f';
  if (spec.kind === 'dart') {
    ctx.fillRect(-L / 2 - 4, -W / 2 - 8, 10, W + 16);
    ctx.fillStyle = liv.body;
    ctx.fillRect(-L / 2 - 4, -W / 2 - 8, 10, 6);
    ctx.fillRect(-L / 2 - 4, W / 2 + 2, 10, 6);
  } else if (spec.kind === 'gt') {
    ctx.fillRect(-L / 2 - 2, -W / 2 - 3, 9, W + 6);
    ctx.fillStyle = liv.body;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 3, 9, 5);
    ctx.fillRect(-L / 2 - 2, W / 2 - 2, 9, 5);
  } else {
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 8, W - 4);
    ctx.fillStyle = liv.body;
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 8, 4);
    ctx.fillRect(-L / 2 - 2, W / 2 - 6, 8, 4);
  }
  // Number badge: white disc + dark digit, counter-rotated so the number
  // always reads upright in world space (never black-on-black).
  ctx.save();
  ctx.translate(L * 0.3, 0);
  ctx.rotate(-car.heading);
  ctx.fillStyle = '#f5f7fa';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#12161f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#12161f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.index + 1), 0, 0.5);
  ctx.restore();
  // Crisp dark outline so the car never dissolves into the tarmac.
  ctx.strokeStyle = '#12161f';
  ctx.lineWidth = 1.5;
  if (spec.kind === 'dart') drawDartBody(ctx, L, W, true);
  else if (spec.kind === 'gt') drawGTBody(ctx, L, W, true);
  else drawRallyBody(ctx, L, W, true);
  // Brake lights: glowing crimson bar across the rear.
  if (car.braking) {
    ctx.fillStyle = '#ff2e1f';
    ctx.shadowColor = '#ff2e1f';
    ctx.shadowBlur = 14;
    ctx.fillRect(-L / 2 - 4, -W / 2 + 4, 5, W - 8);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawWheel(ctx, x, y, len, wid, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer);
  ctx.fillStyle = '#0c0e12';
  roundRect(ctx, -len / 2, -wid / 2, len, wid, 4);
  ctx.fill();
  ctx.fillStyle = '#2a2f3a';
  roundRect(ctx, -len / 2 + 3, -wid / 2 + 3, len - 6, wid - 6, 3);
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawDartBody(ctx, L, W, strokeOnly) {
  // Open-wheel formula: long pointed nose, narrow sidepods, exposed
  // wheels, wide front wing and tall rear wing.
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * 0.28, -W * 0.3);
  ctx.lineTo(-L * 0.28, -W * 0.38);
  ctx.lineTo(-L / 2, -W * 0.4);
  ctx.lineTo(-L / 2, W * 0.4);
  ctx.lineTo(-L * 0.28, W * 0.38);
  ctx.lineTo(L * 0.28, W * 0.3);
  ctx.closePath();
  if (strokeOnly) ctx.stroke();
  else ctx.fill();
  // Front wing bar, nearly the full car width.
  if (!strokeOnly) {
    ctx.fillStyle = '#12161f';
    ctx.fillRect(L / 2 - 6, -W * 0.48, 7, W * 0.96);
  }
}

function drawGTBody(ctx, L, W, strokeOnly) {
  // Wide-body wedge coupe: pointed nose, broad haunches.
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * 0.3, -W * 0.42);
  ctx.lineTo(-L * 0.1, -W * 0.5);
  ctx.lineTo(-L * 0.42, -W * 0.44);
  ctx.lineTo(-L / 2, -W * 0.36);
  ctx.lineTo(-L / 2, W * 0.36);
  ctx.lineTo(-L * 0.42, W * 0.44);
  ctx.lineTo(-L * 0.1, W * 0.5);
  ctx.lineTo(L * 0.3, W * 0.42);
  ctx.closePath();
  if (strokeOnly) ctx.stroke();
  else ctx.fill();
}

function drawRallyBody(ctx, L, W, strokeOnly) {
  // Boxy rally hatch with a roof scoop.
  roundRect(ctx, -L / 2, -W / 2, L, W, 12);
  if (strokeOnly) ctx.stroke();
  else ctx.fill();
  if (!strokeOnly) {
    ctx.fillStyle = '#12161f';
    roundRect(ctx, -L * 0.05, -W * 0.2, L * 0.22, W * 0.4, 5);
    ctx.fill();
  }
}
