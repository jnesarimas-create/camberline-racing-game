// CAMBERLINE cars — 3 classes with distinct silhouettes, handling and
// liveries, and the 6-car field (player + 5 AI rivals) each race runs.
import { CAR_CLASSES, LIVERIES, AI_NAMES } from './config.js';
import { pointAt } from './tracks.js';

export const CLASS_ORDER = ['dart', 'gt', 'rally'];

export function classSpec(id) {
  return CAR_CLASSES[id];
}

/** Livery palette for a car index: player is always Sunburst Vermilion. */
export function liveryFor(index, classId) {
  if (index === 0) return LIVERIES.vermilion;
  const pool = ['cobalt', 'lime', 'gold', 'magenta', 'ivory'];
  return LIVERIES[pool[(index - 1) % pool.length]];
}

/**
 * Build the 6-car field on the grid: staggered P1–P6 boxes behind the line,
 * player on pole. Each car carries its spline progress s so positions and
 * laps are exact, not estimated from x/y.
 */
export function createField(track, playerClass) {
  const cars = [];
  const classes = [playerClass, 'gt', 'dart', 'rally', 'gt', 'dart'];
  for (let i = 0; i < 6; i += 1) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const s = track.spline.length - 46 - row * 150;
    const p = pointAt(track, s);
    const lat = side * 52;
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    const spec = CAR_CLASSES[classes[i]];
    cars.push({
      index: i,
      isPlayer: i === 0,
      name: i === 0 ? 'YOU' : AI_NAMES[i - 1],
      classId: classes[i],
      spec,
      livery: liveryFor(i, classes[i]),
      x: p.x + nx * lat,
      y: p.y + ny * lat,
      heading: p.angle,
      speed: 0,
      vx: 0,
      vy: 0,
      steer: 0,
      s,
      lap: 1,
      lateral: lat,
      offTrack: false,
      slipping: false,
      braking: false,
      draft: false,
      surge: 0,
      finished: false,
      finishTime: 0,
      // AI personality: how early it brakes, its racing-line offset, pace.
      brakeBias: 0.86 + ((i * 37) % 10) / 100,
      lineOffset: -40 + ((i * 53) % 80),
      pace: 0.93 + ((i * 29) % 8) / 100,
    });
  }
  return cars;
}

/** Place one car at spline distance s with a lateral offset and speed. */
export function placeCar(track, car, s, lateral, speed) {
  const p = pointAt(track, s);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.heading = p.angle;
  car.s = s;
  car.lateral = lateral;
  car.speed = speed;
  car.vx = Math.cos(p.angle) * speed;
  car.vy = Math.sin(p.angle) * speed;
  car.steer = 0;
  car.slipping = false;
  car.braking = false;
  car.offTrack = false;
}
