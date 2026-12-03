// CAMBERLINE screenshot scenes — ?shot=cover|apex|grid|finish (with
// &seed=N). Each one stages a real, reachable race state through the same
// physics/render code the live game uses, then paints it twice and sets
// window.__shotReady. Same seed -> same frame, every time.
import { STEP, VIEW, LIVERIES } from './config.js';
import { TRACKS, sharpestCorner, pointAt } from './tracks.js';
import { createField, placeCar } from './cars.js';
import { createRace } from './race.js';
import { createEffects, addSkid, addSmoke, addSparks, addDust } from './effects.js';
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
  // Let the puffs age a little so they read as billowing, not just spawned.
  for (const p of fx.smoke) {
    p.life = 0.12 + (p.r % 10) / 50;
    p.r += 6;
  }
}

function stageCover() {
  const st = baseState('capo', 'dart');
  const { track, cars, race, fx } = st;
  const len = track.spline.length;
  // Hero corner is the EAST seaside hairpin (s 800–1700): the sea sits
  // right alongside it in frame, with the finish gantry visible up-track
  // across the infield at the left edge.
  const corner = sharpestCorner(track, 800, 1700);
  const player = cars[0];
  const rng = createRandom(7);
  // Player: vermilion Dart drifting through the final corner, LAP 2/3, P2.
  // The pack is spread along the corner so the cars read as a battle, not
  // a pile: P1 on the exit, P3/P4 on the approach, each on its own line.
  placeCar(track, player, corner.s, -30, 594);
  player.lap = 2;
  player.slipping = true;
  player.steer = 0.55;
  seedSkids(fx, track, player, 170);
  seedSmokeAt(fx, player, 5);
  const vex = cars[1];
  placeCar(track, vex, corner.s + 230, 34, 588);
  vex.slipping = false;
  // Barrier scrape sparks on the rival's outside flank.
  const p = pointAt(track, corner.s + 230);
  addSparks(fx, p.x + Math.cos(p.angle + Math.PI / 2) * 96, p.y + Math.sin(p.angle + Math.PI / 2) * 96, p.angle);
  const mira = cars[2];
  placeCar(track, mira, corner.s - 170, 48, 566);
  mira.slipping = true;
  seedSmokeAt(fx, mira, 3);
  const kato = cars[3];
  placeCar(track, kato, corner.s - 260, -56, 552);
  race.state = 'racing';
  race.time = 62.4;
  race.lapStart = 33.1;
  race.bestLap = 27.84;
  race.playerPos = 2;
  race.go = true;
  race.lights = 5;
  // Camera framed on the seaside hairpin: sea on the right edge, finish
  // straight + gantry visible at the left edge, pack spread as a battle.
  st.camera = {
    x: player.x - 450,
    y: player.y + 170,
  };
  return st;
}

function stageApex() {
  const st = baseState('glacier', 'gt');
  const { track, cars, race, fx } = st;
  const len = track.spline.length;
  const corner = sharpestCorner(track, 0, len);
  const player = cars[0];
  player.livery = LIVERIES.cobalt; // the apex shot drives the Cobalt GT
  // Player: cobalt GT on the brakes, clipping the inside kerb of the
  // sharpest hairpin. Inside = the side the curvature bends toward.
  const p = pointAt(track, corner.s);
  const inside = Math.sign(p.curvature) || 1;
  placeCar(track, player, corner.s - 26, inside * -58, 382);
  player.lap = 1;
  player.braking = true;
  player.steer = 0.7 * inside;
  seedSkids(fx, track, player, 120);
  addSmoke(fx, player, 3);
  // Rival overshoots wide into the gravel trap, throwing dust — on the
  // exit straight, clear of the player, so the dust reads on its own.
  const orlo = cars[2];
  placeCar(track, orlo, corner.s + 220, inside * 158, 300);
  orlo.offTrack = true;
  addDust(fx, orlo, 9);
  // Second rival on the approach straight, braking behind the player.
  // Gold here so it never reads as a duplicate of the player's cobalt GT.
  const mira = cars[1];
  mira.livery = LIVERIES.gold;
  placeCar(track, mira, corner.s - 250, inside * -20, 410);
  mira.braking = true;
  race.state = 'racing';
  race.time = 24.8;
  race.lapStart = 10.2; // mid-lap: LAP reads 0:14.60, never 0:00.00
  race.bestLap = 27.84; // valid reference time from the practice lap
  race.playerPos = 3;
  race.go = true;
  race.lights = 5;
  st.camera = { x: player.x + Math.cos(player.heading) * 60, y: player.y + Math.sin(player.heading) * 60 };
  return st;
}

function stageGrid() {
  const st = baseState('harbor', 'dart');
  const { track, cars, race, fx } = st;
  const len = track.spline.length;
  // Launch: 0.8 s after green. Every car has rolled just off its box,
  // twin smoke puffs behind every rear axle, speed rising through 092.
  // Grid rows match the boxes in drawGrid (150 apart) and the field in
  // createField — cars sit centred in their own box, not bunched forward.
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const roll = 8 + i * 4;
    placeCar(track, car, len - 46 - row * 150 - 20 + roll, (i % 2 === 0 ? -52 : 52), 226 + (5 - i) * 6);
    seedSmokeAt(fx, car, 2);
  });
  race.state = 'racing';
  race.time = 0.8;
  race.lapStart = 0;
  race.playerPos = 1;
  race.go = true;
  race.lights = 5;
  race.gridLaunch = true; // grid boxes stay bold for the launch shot
  const player = cars[0];
  st.camera = { x: player.x + Math.cos(player.heading) * 120, y: player.y + Math.sin(player.heading) * 120 };
  return st;
}

function stageFinish() {
  const st = baseState('capo', 'dart');
  const { track, cars, race, fx } = st;
  const len = track.spline.length;
  const player = cars[0];
  // Photo finish: player nose 0.09 s ahead of P2 across the stripe.
  placeCar(track, player, 26, -30, 604);
  player.lap = 3;
  player.finished = true;
  player.finishTime = 83.52;
  const vex = cars[1];
  placeCar(track, vex, len - 14, 34, 598);
  vex.lap = 3;
  vex.finished = true;
  vex.finishTime = 83.61;
  const mira = cars[2];
  placeCar(track, mira, len - 210, -60, 570);
  mira.lap = 3;
  // The rest of the field trails behind, clear of the line.
  placeCar(track, cars[3], len - 430, 44, 548);
  cars[3].lap = 3;
  placeCar(track, cars[4], len - 540, -48, 540);
  cars[4].lap = 3;
  placeCar(track, cars[5], len - 650, 40, 532);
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
    { pos: 3, name: 'MIRA', classId: 'dart', livery: cars[2].livery, time: 84.9, bestLap: 28.1 },
    { pos: 4, name: 'ORLO', classId: 'rally', livery: cars[3].livery, time: 85.7, bestLap: 28.4 },
    { pos: 5, name: 'KATO', classId: 'gt', livery: cars[4].livery, time: 86.3, bestLap: 28.6 },
    { pos: 6, name: 'SOL', classId: 'dart', livery: cars[5].livery, time: 87.1, bestLap: 29.0 },
  ];
  // Camera shifted right so the finish straight sits clear of the
  // left-margin finish card: the road approach starts right of the card.
  st.camera = { x: player.x - 430, y: player.y };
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
