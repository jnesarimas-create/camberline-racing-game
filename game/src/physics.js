// CAMBERLINE physics — a real slip-angle tire model, not a spline follower:
// the player car has a velocity vector, steering rotates it toward the
// heading, grip bleeds lateral velocity away, and gravel + barriers cost
// speed. Braking early before a corner loads the front tires and pays back
// an exit-traction surge; braking late pushes wide.
import { ROAD_HALF } from './config.js';
import { curvatureAhead, pointAt, trackPosition } from './tracks.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** Slip angle: the angle between where the car points and where it travels. */
export function computeSlipAngle(car) {
  if (car.speed < 20) return 0;
  const velAngle = Math.atan2(car.vy, car.vx);
  return wrapAngle(velAngle - car.heading);
}

/**
 * Early-brake evaluation: returns 1 when the driver is braking on the
 * approach to a sharp corner (the rewarded behaviour), -1 when braking so
 * late the car will run wide, 0 otherwise. The race module turns a 1 into
 * an exit surge once the corner opens up.
 */
export function evaluateEarlyBrakeApex(track, car) {
  if (!car.braking) return 0;
  const ahead = curvatureAhead(track, car.s, 260);
  const near = curvatureAhead(track, car.s, 90);
  if (Math.abs(ahead) > 0.0016 && Math.abs(near) < 0.0012 && car.speed > 240) return 1;
  if (Math.abs(near) > 0.0022 && car.speed > 420) return -1;
  return 0;
}

/**
 * One fixed step of the player car. Input: {throttle 0..1, brake 0..1,
 * steer -1..1, handbrake bool}. Returns event flags for effects/audio.
 */
export function stepCarPhysics(track, car, input, dt) {
  const spec = car.spec;
  const slipBefore = computeSlipAngle(car);
  car.braking = input.brake > 0.2;
  // Steering: full lock at low speed, less as speed rises; drift widens it.
  const steerAuthority = spec.turn * (car.speed < 120 ? 1.15 : 1 - Math.min(0.45, car.speed / 1600));
  car.steer = input.steer;
  car.heading += input.steer * steerAuthority * dt * (car.speed > 8 ? 1 : 0.25) * (input.handbrake ? 1.45 : 1);
  // Longitudinal: throttle, brake, drag, off-track drag, surge.
  let accel = 0;
  if (input.throttle > 0) {
    accel += spec.accel * input.throttle * Math.max(0.12, 1 - car.speed / spec.topSpeed);
    if (car.surge > 0) accel *= 1.35;
  }
  if (input.brake > 0) accel -= spec.brake * input.brake;
  if (car.offTrack) accel -= 260;
  accel -= car.speed * 0.055 + car.speed * car.speed * 0.00012;
  let speed = car.speed + accel * dt;
  if (speed < 0) speed = 0;
  if (speed > spec.topSpeed * 1.12) speed = spec.topSpeed * 1.12;
  // Velocity: forward component follows the new speed, lateral component
  // is eaten by grip — less grip while handbraking or sliding.
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const vForward = car.vx * fx + car.vy * fy;
  const vLatX = car.vx - fx * vForward;
  const vLatY = car.vy - fy * vForward;
  const grip = input.handbrake ? 1.6 : spec.grip * 6.5;
  const keep = Math.exp(-grip * dt);
  car.vx = fx * speed + vLatX * keep;
  car.vy = fy * speed + vLatY * keep;
  car.speed = Math.hypot(car.vx, car.vy);
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  if (car.surge > 0) car.surge -= dt;
  // Track position: nearest spline point, lateral offset, off-track flag.
  const pos = trackPosition(track, car.x, car.y, car.s);
  car.s = pos.s;
  car.lateral = pos.lateral;
  car.offTrack = Math.abs(pos.lateral) > ROAD_HALF + 6;
  // Gravel trap: heavy drag + dust once well outside the road.
  if (Math.abs(pos.lateral) > ROAD_HALF + 46) {
    car.speed *= Math.exp(-1.1 * dt);
    car.vx *= Math.exp(-1.1 * dt);
    car.vy *= Math.exp(-1.1 * dt);
  }
  const slipAfter = computeSlipAngle(car);
  car.slipping = Math.abs(slipAfter) > 0.22 || (input.handbrake && car.speed > 160);
  // Barrier scrape: clamp inside a hard outer bound, bleed speed, spark.
  const hard = ROAD_HALF + 130;
  let scraped = false;
  if (Math.abs(pos.lateral) > hard) {
    const p = pointAt(track, car.s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    const over = Math.abs(pos.lateral) - hard;
    car.x -= nx * Math.sign(pos.lateral) * over;
    car.y -= ny * Math.sign(pos.lateral) * over;
    car.speed *= 0.94;
    car.vx *= 0.94;
    car.vy *= 0.94;
    scraped = true;
  }
  return {
    slipDelta: slipAfter - slipBefore,
    scraped,
    earlyBrake: evaluateEarlyBrakeApex(track, car),
  };
}
