// CAMBERLINE car rendering — a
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
  // 1 — contact shadow, offset
  ctx.restore();
  ctx.save();
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(car.x + 5, car.y + 7, L * 0.52, W * 0.56, car.heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // 2 — wheels: front pair steers
  ctx.fillStyle = '#0c0e12';
  const wheelW = 16;
  const wheelL = 24;
  const wy = W / 2 - 2;
  drawWheel(ctx, L * 0.32, -wy, wheelL, wheelW, car.steer * 0.42);
  drawWheel(ctx, L * 0.32, wy, wheelL, wheelW, car.steer * 0.42);
  drawWheel(ctx, -L * 0.32, -wy, wheelL, wheelW, 0);
  drawWheel(ctx, -L * 0.32, wy, wheelL, wheelW, 0);
  // 3 — extrusion step: the true
  // liv.dark, so the nose cutouts
  // filling every car into the same
  ctx.save();
  ctx.translate(0, 3);
  ctx.fillStyle = liv.dark;
  if (spec.kind === 'dart') drawDartBody(ctx, L, W);
  else if (spec.kind === 'gt') drawGTBody(ctx, L, W);
  else drawRallyBody(ctx, L, W);
  ctx.restore();
  // 4 — upper chassis: sculpted
  const bodyGrad = ctx.createLinearGradient(-L / 2, -W / 2, L / 2, W / 2);
  bodyGrad.addColorStop(0, liv.light);
  bodyGrad.addColorStop(0.5, liv.body);
  bodyGrad.addColorStop(1, liv.dark);
  ctx.fillStyle = bodyGrad;
  if (spec.kind === 'dart') drawDartBody(ctx, L, W, false, liv.body);
  else if (spec.kind === 'gt') drawGTBody(ctx, L, W);
  else drawRallyBody(ctx, L, W);
  // Louvers scoped inside each body
  ctx.fillStyle = 'rgba(18,22,31,0.85)';
  for (const side of [-1, 1]) {
    if (spec.kind === 'dart') {
      for (let i = 0; i < 3; i += 1) ctx.fillRect(-L * 0.36 + i * L * 0.1, side * (W * 0.27) - 2, 8, 4);
    } else {
      for (let i = 0; i < 3; i += 1) ctx.fillRect(-L * 0.02 + i * 11, side * (W / 2 - 9) - 2, 8, 4);
    }
  }
  // Nose + wing highlight stripe
  ctx.fillStyle = liv.light;
  ctx.globalAlpha = 0.85;
  roundRect(ctx, -L * 0.28, -3, L * 0.52, 6, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Twin racing stripes on the GT,
  if (spec.kind === 'gt') {
    ctx.fillStyle = liv.light;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-L * 0.3, -W * 0.3, L * 0.62, 5);
    ctx.fillRect(-L * 0.3, W * 0.3 - 5, L * 0.62, 5);
    ctx.globalAlpha = 1;
  }
  // Cockpit / visor + rollbar, with
  ctx.fillStyle = '#12161f';
  if (spec.kind === 'dart') {
    roundRect(ctx, -L * 0.08, -9, L * 0.24, 18, 8);
    ctx.fill();
    ctx.fillStyle = '#7ec8f2';
    roundRect(ctx, L * 0.02, -7, L * 0.1, 14, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(L * 0.1, -6); ctx.lineTo(L * 0.12, -6);
    ctx.lineTo(L * 0.04, 6); ctx.lineTo(L * 0.02, 6);
    ctx.closePath(); ctx.fill();
    // Bright helmet dot in the narrow
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(-L * 0.02, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#12161f';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (spec.kind === 'gt') {
    // Wide-body coupe: curved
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
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(L * 0.14, -W * 0.2); ctx.lineTo(L * 0.18, -W * 0.2);
    ctx.lineTo(L * 0.02, W * 0.2); ctx.lineTo(-L * 0.02, W * 0.2);
    ctx.closePath(); ctx.fill();
  } else {
    // Rally hatch: roof scoop +
    roundRect(ctx, -L * 0.12, -W * 0.3, L * 0.34, W * 0.6, 8);
    ctx.fill();
    ctx.fillStyle = '#7ec8f2';
    roundRect(ctx, L * 0.02, -W * 0.24, L * 0.14, W * 0.48, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(L * 0.13, -W * 0.18); ctx.lineTo(L * 0.16, -W * 0.18);
    ctx.lineTo(L * 0.05, W * 0.18); ctx.lineTo(L * 0.02, W * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = liv.light;
    roundRect(ctx, -L * 0.05, -W * 0.16, L * 0.18, W * 0.32, 4);
    ctx.fill();
  }
  // Rear wing per class: tall
  ctx.fillStyle = '#12161f';
  if (spec.kind === 'dart') {
    ctx.fillRect(-L / 2 - 4, -W / 2 - 8, 10, W + 16);
    ctx.fillStyle = liv.body;
    ctx.fillRect(-L / 2 - 4, -W / 2 - 8, 10, 6);
    ctx.fillRect(-L / 2 - 4, W / 2 + 2, 10, 6);
    ctx.fillStyle = liv.light;
    ctx.fillRect(-L / 2 - 4, -W / 2 - 8, 10, 3);
    ctx.fillRect(-L / 2 - 4, W / 2 + 5, 10, 3);
  } else if (spec.kind === 'gt') {
    ctx.fillRect(-L / 2 - 2, -W / 2 - 3, 9, W + 6);
    ctx.fillStyle = liv.body;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 3, 9, 5);
    ctx.fillRect(-L / 2 - 2, W / 2 - 2, 9, 5);
    ctx.fillStyle = liv.light;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 3, 9, 3);
    ctx.fillRect(-L / 2 - 2, W / 2, 9, 3);
    // Twin pylons tie the broad wing
    ctx.fillStyle = '#12161f';
    ctx.fillRect(-L / 2 + 7, -W * 0.18 - 2, 8, 5);
    ctx.fillRect(-L / 2 + 7, W * 0.18 - 3, 8, 5);
  } else {
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 8, W - 4);
    ctx.fillStyle = liv.body;
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 8, 4);
    ctx.fillRect(-L / 2 - 2, W / 2 - 6, 8, 4);
    ctx.fillStyle = liv.light;
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 8, 3);
    ctx.fillRect(-L / 2 - 2, W / 2 - 5, 8, 3);
  }
  // Crisp dark outline so the car
  ctx.strokeStyle = '#12161f';
  ctx.lineWidth = 1.5;
  if (spec.kind === 'dart') drawDartBody(ctx, L, W, true);
  else if (spec.kind === 'gt') drawGTBody(ctx, L, W, true);
  else drawRallyBody(ctx, L, W, true);
  // Sunlit rim on the upper-left
  // the front-top quadrant so only
  ctx.save();
  ctx.beginPath();
  ctx.rect(-L * 0.15, -W * 0.62, L * 0.65, W * 0.45);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 1.5;
  if (spec.kind === 'dart') drawDartBody(ctx, L, W, true);
  else if (spec.kind === 'gt') drawGTBody(ctx, L, W, true);
  else drawRallyBody(ctx, L, W, true);
  ctx.restore();
  // Number badge last.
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
  // Brake lights: crimson halo glow
  if (car.braking) {
    const glow = ctx.createRadialGradient(-L / 2 - 4, 0, 2, -L / 2 - 4, 0, 34);
    glow.addColorStop(0, 'rgba(255,46,31,0.55)');
    glow.addColorStop(1, 'rgba(255,46,31,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-L / 2 - 38, -34, 34, 68);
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

function drawDartBody(ctx, L, W, strokeOnly, accent) {
  // Open-wheel formula: needle
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * 0.34, -W * 0.14);
  ctx.lineTo(L * 0.1, -W * 0.22);
  ctx.lineTo(-L * 0.18, -W * 0.36);
  ctx.lineTo(-L * 0.42, -W * 0.36);
  ctx.lineTo(-L / 2, -W * 0.3);
  ctx.lineTo(-L / 2, W * 0.3);
  ctx.lineTo(-L * 0.42, W * 0.36);
  ctx.lineTo(-L * 0.18, W * 0.36);
  ctx.lineTo(L * 0.1, W * 0.22);
  ctx.lineTo(L * 0.34, W * 0.14);
  ctx.closePath();
  if (strokeOnly) ctx.stroke();
  else ctx.fill();
  if (!strokeOnly) {
    // Exposed wishbones: dark struts
    ctx.strokeStyle = '#12161f';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.3, side * W * 0.14);
      ctx.lineTo(L * 0.34, side * (W / 2 - 2));
      ctx.moveTo(-L * 0.3, side * W * 0.3);
      ctx.lineTo(-L * 0.34, side * (W / 2 - 2));
      ctx.stroke();
    }
    // Detached front wing ahead of
    ctx.fillStyle = '#12161f';
    ctx.fillRect(L / 2, -2, 4, 4);
    ctx.fillRect(L / 2 + 2, -W * 0.49, 6, W * 0.98);
    if (accent) {
      ctx.fillStyle = accent;
      ctx.fillRect(L / 2 + 2, -W * 0.49, 6, 5);
      ctx.fillRect(L / 2 + 2, W * 0.49 - 5, 6, 5);
    }
  }
}

function drawGTBody(ctx, L, W, strokeOnly) {
  // Wide-body coupe: flared arches,
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * 0.32, -W * 0.4);
  ctx.lineTo(L * 0.05, -W * 0.5);
  ctx.lineTo(-L * 0.22, -W * 0.5);
  ctx.lineTo(-L * 0.44, -W * 0.42);
  ctx.lineTo(-L / 2, -W * 0.34);
  ctx.lineTo(-L / 2, W * 0.34);
  ctx.lineTo(-L * 0.44, W * 0.42);
  ctx.lineTo(-L * 0.22, W * 0.5);
  ctx.lineTo(L * 0.05, W * 0.5);
  ctx.lineTo(L * 0.32, W * 0.4);
  ctx.closePath();
  if (strokeOnly) ctx.stroke();
  else ctx.fill();
  if (!strokeOnly) {
    // Recessed dark hood aero vent
    ctx.fillStyle = 'rgba(18,22,31,0.8)';
    ctx.beginPath();
    ctx.moveTo(L * 0.3, -W * 0.14);
    ctx.lineTo(L * 0.16, -W * 0.18);
    ctx.lineTo(L * 0.16, W * 0.18);
    ctx.lineTo(L * 0.3, W * 0.14);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRallyBody(ctx, L, W, strokeOnly) {
  // Boxy rally hatch: square nose,
  ctx.beginPath();
  ctx.moveTo(L / 2, -W * 0.32);
  ctx.lineTo(L / 2, W * 0.32);
  ctx.lineTo(L * 0.42, W * 0.48);
  ctx.lineTo(-L * 0.42, W * 0.48);
  ctx.lineTo(-L / 2, W * 0.4);
  ctx.lineTo(-L / 2, -W * 0.4);
  ctx.lineTo(-L * 0.42, -W * 0.48);
  ctx.lineTo(L * 0.42, -W * 0.48);
  ctx.closePath();
  if (strokeOnly) ctx.stroke();
  else ctx.fill();
  if (!strokeOnly) {
    ctx.fillStyle = '#12161f';
    roundRect(ctx, -L * 0.05, -W * 0.2, L * 0.22, W * 0.4, 5);
    ctx.fill();
    // Bumper lamps ahead of the badge, grille bar between
    ctx.fillStyle = '#12161f';
    ctx.fillRect(L * 0.44, -W * 0.24, 5, W * 0.48);
    ctx.fillStyle = '#f5f7fa';
    ctx.beginPath(); ctx.arc(L * 0.45, -W * 0.24, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(L * 0.45, W * 0.24, 4.2, 0, Math.PI * 2); ctx.fill();
    // Mud flaps hanging behind the
    ctx.fillStyle = '#12161f';
    ctx.fillRect(-L * 0.32 - 17, -W / 2 + 2, 5, 8);
    ctx.fillRect(-L * 0.32 - 17, W / 2 - 10, 5, 8);
  }
}
