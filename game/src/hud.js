// CAMBERLINE HUD — off-road corner telemetry only: lap + position top-left,
// vector minimap top-right, big speed + gear + RPM bottom-right, track name
// bottom-left. Nothing floats over the tarmac, nothing overlaps the cars.
import { PALETTE, VIEW, FONT, FONT_NUM, LAPS } from './config.js';
import { fmtTime, gearFor, kmh, currentLapTime } from './race.js';
import { minimapPoints } from './tracks.js';

function card(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = PALETTE.card;
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, track, cars, player) {
  const w = 140;
  const h = 110;
  const x = VIEW.width - w - 18;
  const y = 18;
  card(ctx, x, y, w, h);
  const pts = minimapPoints(track);
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  const sx = (w - 24) / Math.max(1, x1 - x0);
  const sy = (h - 24) / Math.max(1, y1 - y0);
  const s = Math.min(sx, sy);
  const ox = x + 12 + ((w - 24) - (x1 - x0) * s) / 2;
  const oy = y + 12 + ((h - 24) - (y1 - y0) * s) / 2;
  const map = (p) => ({ x: ox + (p.x - x0) * s, y: oy + (p.y - y0) * s });
  ctx.save();
  ctx.strokeStyle = '#f5f7fa';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const first = map(pts[0]);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pts.length; i += 1) {
    const q = map(pts[i]);
    ctx.lineTo(q.x, q.y);
  }
  ctx.closePath();
  ctx.stroke();
  // Start/finish tick.
  const sp = map(pts[0]);
  ctx.strokeStyle = '#ff3b1f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sp.x - 5, sp.y - 5);
  ctx.lineTo(sp.x + 5, sp.y + 5);
  ctx.stroke();
  // Car dots: player white-ringed, rivals in livery colour.
  for (const car of cars) {
    const q = map({ x: car.x, y: car.y });
    ctx.fillStyle = car.livery.body;
    ctx.beginPath();
    ctx.arc(q.x, q.y, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawHUD(ctx, race, cars, player, track) {
  const speed = kmh(player.speed);
  // Top-left: lap + position.
  card(ctx, 18, 18, 190, 96);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 40px ${FONT_NUM}`;
  ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 34, 60);
  ctx.font = `700 26px ${FONT_NUM}`;
  ctx.fillStyle = race.playerPos === 1 ? PALETTE.gold : PALETTE.text;
  ctx.fillText(`POS ${race.playerPos}/6`, 34, 96);
  // Top-right: minimap.
  drawMinimap(ctx, track, cars, player);
  // Bottom-right: speed + gear + RPM bar. Layout: gear in a gold circle on
  // the left, big speed number right-aligned, KM/H small beneath it, RPM as
  // a thin bar along the card bottom — nothing overlaps anything.
  card(ctx, VIEW.width - 238, VIEW.height - 118, 220, 100);
  const gear = gearFor(player.speed, player.spec.topSpeed);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(VIEW.width - 206, VIEW.height - 72, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12161f';
  ctx.font = `700 26px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(gear), VIEW.width - 206, VIEW.height - 63);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 52px ${FONT_NUM}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(speed), VIEW.width - 84, VIEW.height - 50);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 17px ${FONT_NUM}`;
  ctx.fillText('KM/H', VIEW.width - 30, VIEW.height - 50);
  // RPM bar along the card bottom.
  const f = Math.max(0, Math.min(1, player.speed / player.spec.topSpeed));
  ctx.fillStyle = 'rgba(245,247,250,0.22)';
  ctx.fillRect(VIEW.width - 220, VIEW.height - 34, 184, 7);
  ctx.fillStyle = f > 0.85 ? '#ff3b1f' : PALETTE.gold;
  ctx.fillRect(VIEW.width - 220, VIEW.height - 34, 184 * f, 7);
  // Bottom-left: track + lap time.
  card(ctx, 18, VIEW.height - 78, 300, 60);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(track.name.toUpperCase(), 34, VIEW.height - 50);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 18px ${FONT_NUM}`;
  ctx.fillText(`LAP ${fmtTime(currentLapTime(race))}  ·  BEST ${fmtTime(race.bestLap)}`, 34, VIEW.height - 26);
  // Countdown lights banner (screen space, above the road, not over cars).
  if (race.state === 'countdown') {
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.translate(cx, 84);
    ctx.fillStyle = PALETTE.card;
    ctx.beginPath();
    ctx.roundRect(-150, -30, 300, 60, 12);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-100 + i * 50, 0, 17, 0, Math.PI * 2);
      ctx.fillStyle = i < race.lights ? '#ff2e1f' : '#3a4152';
      ctx.fill();
      ctx.strokeStyle = '#f5f7fa';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
  if (race.state === 'countdown' && race.go) {
    ctx.fillStyle = '#2fbf5a';
    ctx.font = `700 54px ${FONT_NUM}`;
    ctx.textAlign = 'center';
    ctx.fillText('GO!', VIEW.width / 2, 150);
  }
}

/** Finish card anchored to the left margin — compact, and the finish camera
 *  shifts the straight right so the card never touches road or cars. */
export function drawFinishCard(ctx, race) {
  const results = race.results;
  const w = 300;
  const h = 78 + results.length * 30 + 52; // rows + button band below them
  const x = 18;
  const y = 140;
  card(ctx, x, y, w, h);
  const player = results.find((r) => r.name === 'YOU');
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 32px ${FONT_NUM}`;
  ctx.textAlign = 'left';
  ctx.fillText(player && player.pos === 1 ? '1ST PLACE' : `${player ? player.pos : 1}${['TH', 'ST', 'ND', 'RD'][Math.min(3, player ? player.pos : 1)]} PLACE`, x + 16, y + 42);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 19px ${FONT_NUM}`;
  ctx.fillText(`GAP -${race.finishGap.toFixed(2)}s   BEST ${fmtTime(race.bestLap)}`, x + 16, y + 70);
  results.forEach((r, i) => {
    const ry = y + 100 + i * 30;
    ctx.fillStyle = r.name === 'YOU' ? PALETTE.gold : PALETTE.muted;
    ctx.font = `700 18px ${FONT_NUM}`;
    ctx.fillText(`P${r.pos}`, x + 16, ry);
    ctx.fillStyle = r.livery.body;
    ctx.beginPath();
    ctx.arc(x + 62, ry - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText(r.name, x + 78, ry);
    ctx.textAlign = 'right';
    ctx.fillText(fmtTime(r.time), x + w - 16, ry);
    ctx.textAlign = 'left';
  });
  // RACE AGAIN / GARAGE buttons (clickable hit areas live in input.js).
  ctx.fillStyle = '#ff3b1f';
  ctx.beginPath();
  ctx.roundRect(x + 16, y + h - 48, 128, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('RACE AGAIN', x + 28, y + h - 25);
  ctx.fillStyle = 'rgba(245,247,250,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 156, y + h - 48, 128, 36, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('GARAGE', x + 184, y + h - 25);
}

/** Title screen: name, track picker, car picker, start prompt. */
export function drawTitle(ctx, trackIndex, classIndex, tracks, classes) {
  ctx.fillStyle = 'rgba(10,13,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 84px ${FONT_NUM}`;
  ctx.fillText('CAMBERLINE', VIEW.width / 2, 150);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('BRAKE EARLY · APEX LATE · WIN THE LINE', VIEW.width / 2, 190);
  // Track cards.
  tracks.forEach((t, i) => {
    const x = 190 + i * 310;
    const y = 250;
    const selected = i === trackIndex;
    ctx.fillStyle = selected ? 'rgba(255,59,31,0.92)' : 'rgba(245,247,250,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 280, 120, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(t.name.toUpperCase(), x + 140, y + 48);
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = selected ? '#ffe9e6' : PALETTE.muted;
    ctx.fillText(t.blurb, x + 140, y + 80, 250);
  });
  // Car cards.
  classes.forEach((c, i) => {
    const x = 190 + i * 310;
    const y = 410;
    const selected = i === classIndex;
    ctx.fillStyle = selected ? c.livery.body : 'rgba(245,247,250,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 280, 110, 12);
    ctx.fill();
    ctx.fillStyle = selected ? '#12161f' : '#ffffff';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(c.spec.name.toUpperCase(), x + 140, y + 44);
    ctx.font = `400 15px ${FONT}`;
    ctx.fillStyle = selected ? '#12161f' : PALETTE.muted;
    ctx.fillText(c.spec.blurb, x + 140, y + 74, 250);
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText('CLICK A TRACK AND A CAR — THEN PRESS SPACE OR CLICK START', VIEW.width / 2, 590);
  ctx.fillStyle = '#ff3b1f';
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - 110, 620, 220, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText('START RACE', VIEW.width / 2, 655);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('WASD / arrows to drive · SPACE handbrake · SHIFT boost · R restart · P pause', VIEW.width / 2, 700 - 8);
}
