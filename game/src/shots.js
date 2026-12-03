// Screenshot scenes (?shot=cover|a
import { STEP, VIEW, LIVERIES, ROAD_HALF } from './config.js';
import { TRACKS, sharpestCorner, pointAt } from './tracks.js';
import { createField, placeCar } from './cars.js';
import { createRace } from './race.js';
import { createEffects, addSkid, addSmoke, addSparks, addDust, addExhaustPop } from './effects.js';
import { createRandom } from './random.js';

function baseState(trackId, playerClass) {
  const track = TRACKS[trackId];
  const cars = createField(track, playerClass);
  const race = createRace(track);
  const fx = createEffects(1);
  return { track, cars, race, fx, screen: 'play', trackIndex: 0, classIndex: 0 };
}

/** Seed skid ribbons along a car's recent path (a drift through a corner). */
function seedSkids(fx, track, car, backUnits) {
  const step = 9;
  for (let d = backUnits; d > 0; d -= step) {
    const s = car.s - d;
    const p = pointAt(track, s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    const lat = car.lateral + Math.sin(d / 40) * 6;
    const ghost = { ...car, x: p.x + nx * lat, y: p.y + ny * lat, heading: p.angle, vx: Math.cos(p.angle) * car.speed, vy: Math.sin(p.angle) * car.speed };
    addSkid(fx, ghost);
  }
}

function seedSmokeAt(fx, car, n) {
  addSmoke(fx, car, n);
  // Let the puffs age a little so
  for (const p of fx.smoke) {
    p.life = 0.12 + (p.r % 10) / 50;
    p.r += 2;
  }
}

function stageCover() {
  const st = baseState('capo', 'dart');
  const { track, cars, race, fx } = st;
  // Hero corner: EAST seaside
  const player = cars[0];
  const rng = createRandom(7);
  placeCar(track, player, 1000, -30, 594);
  player.lap = 2;
  player.slipping = true;
  player.steer = 0.55;
  seedSkids(fx, track, player, 170);
  seedSmokeAt(fx, player, 12);
  // Scrape sparks right at the
  const kp = pointAt(track, 948);
  const knx = Math.cos(kp.angle + Math.PI / 2);
  const kny = Math.sin(kp.angle + Math.PI / 2);
  addSparks(fx, kp.x + knx * -55, kp.y + kny * -55, kp.angle);
  // VEX (cobalt GT) ahead on the
  const vex = cars[1];
  placeCar(track, vex, 1135, 38, 588);
  vex.slipping = false;
  seedSmokeAt(fx, vex, 8);
  const orlo = cars[2];
  placeCar(track, orlo, 830, 48, 566);
  orlo.slipping = true;
  seedSmokeAt(fx, orlo, 3);
  const mira = cars[3];
  placeCar(track, mira, 600, -56, 552);
  const kato = cars[4];
  placeCar(track, kato, 3800, 40, 540);
  const sol = cars[5];
  placeCar(track, sol, 3550, -45, 530);
  race.state = 'racing';
  race.time = 62.4;
  race.lapStart = 33.1;
  race.bestLap = 27.84;
  race.playerPos = 2;
  race.go = true;
  race.lights = 5;
  // Camera framed on the seaside
  st.camera = { x: 1640, y: 1420 };
  return st;
}

function stageApex() {
  const st = baseState('glacier', 'gt');
  const { track, cars, race, fx } = st;
  // Frame hairpin B by EXPLICIT s
  const tipS = 5787;
  const player = cars[0];
  player.livery = LIVERIES.cobalt; // the apex shot drives the Cobalt
  // Player: cobalt GT on the
  const p = pointAt(track, tipS);
  const inside = Math.sign(p.curvature) || 1;
  placeCar(track, player, tipS - 26, inside * -58, 382);
  player.lap = 1;
  player.braking = true;
  player.steer = 0.7 * inside;
  seedSkids(fx, track, player, 120);
  addSmoke(fx, player, 3);
  addExhaustPop(fx, player);
  // ORLO (lime) on the OUTSIDE of
  const orlo = cars[2];
  placeCar(track, orlo, tipS + 220, -inside * (ROAD_HALF + 38), 300);
  orlo.offTrack = true;
  addDust(fx, orlo, 9);
  // MIRA (gold) braking hard on the
  const mira = cars[3];
  placeCar(track, mira, 5715, inside * 10, 410);
  mira.braking = true;
  addExhaustPop(fx, mira);
  race.state = 'racing';
  race.time = 24.8;
  race.lapStart = 10.2; // mid-lap: LAP reads 0:14.60,
  race.bestLap = 27.84; // valid reference time from the
  race.playerPos = 3;
  race.go = true;
  race.lights = 5;
  // Camera panned SOUTH so 138 KM/H
  st.camera = { x: player.x - 426, y: player.y + 222 };
  return st;
}

function stageGrid() {
  const st = baseState('harbor', 'dart');
  const { track, cars, race, fx } = st;
  const len = track.spline.length;
  // Launch: 0.8 s after green, cars
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const roll = 8 + i * 4;
    placeCar(track, car, len - 46 - row * 170 - 20 + roll, (i % 2 === 0 ? -52 : 52), 226 + (5 - i) * 6);
    seedSmokeAt(fx, car, 4);
  });
  race.state = 'racing';
  race.time = 0.8;
  race.lapStart = 0;
  race.playerPos = 1;
  race.go = true;
  race.lights = 5;
  race.gridLaunch = true; // grid boxes stay bold for the
  const player = cars[0];
  // Pan west (player.x + 165) so
  st.camera = { x: player.x + 165, y: player.y - 65 };
  return st;
}

function stageFinish() {
  const st = baseState('capo', 'dart');
  const { track, cars, race, fx } = st;
  const len = track.spline.length;
  const player = cars[0];
  // Photo finish, side-by-side: red
  placeCar(track, player, 76, -38, 604);
  player.lap = 3;
  player.finished = true;
  player.finishTime = 83.52;
  const vex = cars[1];
  placeCar(track, vex, 52, 38, 598);
  vex.lap = 3;
  vex.finished = true;
  vex.finishTime = 83.61;
  const orlo = cars[2];
  placeCar(track, orlo, 4100, -40, 570);
  orlo.lap = 3;
  const mira = cars[3];
  placeCar(track, mira, 4000, 40, 548);
  mira.lap = 3;
  placeCar(track, cars[4], 3900, -50, 540);
  cars[4].lap = 3;
  placeCar(track, cars[5], 3845, 26, 532);
  cars[5].lap = 3;
  race.state = 'finished';
  race.time = 83.61;
  race.lapStart = 83.61 - 27.84;
  race.bestLap = 27.84;
  race.finishGap = 0.09;
  race.playerPos = 1;
  race.go = true;
  race.lights = 5;
  race.results = [
    { pos: 1, name: 'YOU', classId: 'dart', livery: cars[0].livery, time: 83.52, bestLap: 27.84 },
    { pos: 2, name: 'VEX', classId: 'gt', livery: cars[1].livery, time: 83.61, bestLap: 27.84 },
    { pos: 3, name: 'ORLO', classId: cars[2].spec.id, livery: cars[2].livery, time: 84.9, bestLap: 28.1 },
    { pos: 4, name: 'MIRA', classId: cars[3].spec.id, livery: cars[3].livery, time: 85.7, bestLap: 28.4 },
    { pos: 5, name: 'KATO', classId: cars[4].spec.id, livery: cars[4].livery, time: 86.3, bestLap: 28.6 },
    { pos: 6, name: 'SOL', classId: cars[5].spec.id, livery: cars[5].livery, time: 87.1, bestLap: 29.0 },
  ];
  // Camera panned so 1ST PLACE
  st.camera = { x: player.x - 74, y: player.y - 180 };
  return st;
}

/**
 * Stage the named scene and return the full render state. Unknown names
 * stage the cover.
 */
export function stageShot(name) {
  if (name === 'apex') return stageApex();
  if (name === 'grid') return stageGrid();
  if (name === 'finish') return stageFinish();
  return stageCover();
}

export { STEP, VIEW };
