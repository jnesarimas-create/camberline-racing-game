// CAMBERLINE AI — rivals drive the spline, not rails: each one brakes for
// corners at its own point, holds its own racing-line offset, and shifts
// lane to overtake. Slipstream keeps the 6-car field genuinely tight.
import { ROAD_HALF } from './config.js';
import { curvatureAhead, pointAt } from './tracks.js';

/** Corner speed limit from curvature: tighter corner, slower entry. */
function cornerSpeed(curvature, topSpeed) {
  const c = Math.abs(curvature);
  if (c < 0.0006) return topSpeed;
  return Math.max(180, Math.min(topSpeed, 620 / Math.sqrt(c * 900 + 1) * 0.62));
}

export function stepAI(track, car, cars, dt, raceTime) {
  const spec = car.spec;
  // Target speed: slowest corner in the next 420 units, at this car's pace.
  let target = spec.topSpeed * car.pace;
  for (let a = 60; a <= 420; a += 60) {
    const c = curvatureAhead(track, car.s, a);
    const cs = cornerSpeed(c, spec.topSpeed) * car.pace;
    const reach = Math.max(0, 1 - a / 520);
    target = Math.min(target, cs + (spec.topSpeed - cs) * (1 - reach));
  }
  // Slipstream: within 130 units behind a car, same lane, gain 6% top speed.
  car.draft = false;
  for (const other of cars) {
    if (other === car || other.finished) continue;
    const gap = (other.s - car.s + track.spline.length) % track.spline.length;
    if (gap > 8 && gap < 150 && Math.abs(other.lateral - car.lateral) < 60) {
      car.draft = true;
      target = Math.min(target * 1.07, spec.topSpeed * 1.06);
      break;
    }
  }
  // Overtaking lane: a slower car ahead within 170 units shifts our line.
  let wantLat = car.lineOffset + Math.sin(raceTime * 0.35 + car.index * 2.1) * 14;
  for (const other of cars) {
    if (other === car || other.finished) continue;
    const gap = (other.s - car.s + track.spline.length) % track.spline.length;
    if (gap > 4 && gap < 170 && Math.abs(other.lateral - car.lateral) < 70) {
      wantLat = other.lateral > 0 ? -58 : 58;
      break;
    }
  }
  // Longitudinal: brake early (this car's bias), accelerate out.
  const brakePoint = 200 * car.brakeBias + 60;
  const aheadC = curvatureAhead(track, car.s, brakePoint);
  const needSlow = cornerSpeed(aheadC, spec.topSpeed) * car.pace;
  const braking = car.speed > needSlow + 30;
  const accel = braking ? -spec.brake * 0.85 : spec.accel * Math.max(0.1, 1 - car.speed / target);
  car.speed = Math.max(0, Math.min(spec.topSpeed * 1.05, car.speed + accel * dt));
  car.braking = braking;
  // Lateral: ease toward the wanted line; heading follows the spline.
  car.lateral += (wantLat - car.lateral) * Math.min(1, dt * 1.4);
  car.lateral = Math.max(-ROAD_HALF + 26, Math.min(ROAD_HALF - 26, car.lateral));
  const p = pointAt(track, car.s + car.speed * dt);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * car.lateral;
  car.y = p.y + ny * car.lateral;
  car.heading = p.angle;
  car.s = p.s;
  car.vx = Math.cos(p.angle) * car.speed;
  car.vy = Math.sin(p.angle) * car.speed;
  car.offTrack = Math.abs(car.lateral) > ROAD_HALF + 6;
  car.slipping = braking && Math.abs(aheadC) > 0.0016 && car.speed > 300;
}

/** Order cars by (lap, s) — the live standings. */
export function standings(cars, trackLength) {
  return [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.s - a.s;
  });
}
