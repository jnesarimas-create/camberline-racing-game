// CAMBERLINE race — countdown lights, laps, timing, positions and the
// photo finish. Lap times are real: crossing the line stamps the clock.
import { LAPS, TOTAL_CARS } from './config.js';
import { standings } from './ai.js';

export const LIGHTS_COUNT = 5;

export function createRace(track) {
  return {
    track,
    time: 0,
    state: 'title', // title | countdown | racing | finished
    lights: 0, // 0..5 red lights lit; 5 + go flag = green
    go: false,
    countT: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    lastS: 0,
    crossed: false,
    finishGap: 0,
    playerPos: 1,
    results: [],
  };
}

export function startCountdown(race) {
  race.state = 'countdown';
  race.countT = 0;
  race.lights = 0;
  race.go = false;
  race.time = 0;
  race.lapStart = 0;
  race.lapTimes = [];
  race.bestLap = 0;
  race.results = [];
  race.crossed = false;
}

/** Advance the countdown: one light every 0.55 s, then green. */
export function stepCountdown(race, dt) {
  race.countT += dt;
  const lit = Math.min(LIGHTS_COUNT, Math.floor(race.countT / 0.55));
  race.lights = lit;
  if (race.countT >= LIGHTS_COUNT * 0.55 + 0.35 && !race.go) {
    race.go = true;
    race.state = 'racing';
    race.time = 0;
    race.lapStart = 0;
  }
}

/** Lap crossing + positions. Call every step with the player car. */
export function stepRace(race, cars, player, dt) {
  race.time += dt;
  const len = race.track.spline.length;
  // Crossed the line: s wrapped from near len back to near 0.
  if (race.lastS > len - 260 && player.s < 260) {
    const lapTime = race.time - race.lapStart;
    race.lapTimes.push(lapTime);
    if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStart = race.time;
    player.lap += 1;
    if (player.lap > LAPS) {
      player.finished = true;
      player.finishTime = race.time;
      finishRace(race, cars);
    }
  }
  race.lastS = player.s;
  const order = standings(cars, len);
  race.playerPos = order.indexOf(player) + 1;
  // AI lap counting: same wrap rule per car.
  for (const car of cars) {
    if (car.isPlayer || car.finished) continue;
    if (car._lastS === undefined) car._lastS = car.s;
    if (car._lastS > len - 260 && car.s < 260) {
      car.lap += 1;
      if (car.lap > LAPS) {
        car.finished = true;
        car.finishTime = race.time + (car.index * 0.37);
      }
    }
    car._lastS = car.s;
  }
  if (race.state === 'racing' && cars.every((c) => c.finished)) finishRace(race, cars);
}

function finishRace(race, cars) {
  if (race.state === 'finished') return;
  race.state = 'finished';
  const order = standings(cars, race.track.spline.length);
  race.results = order.map((c, i) => ({
    pos: i + 1,
    name: c.name,
    classId: c.classId,
    livery: c.livery,
    time: c.finishTime || race.time,
    bestLap: race.bestLap,
  }));
  const p2 = order[1];
  race.finishGap = p2 ? Math.abs((order[0].finishTime || race.time) - (p2.finishTime || race.time)) : 0;
  race.crossed = true;
}

/** Current lap time of the player, for the HUD. */
export function currentLapTime(race) {
  return race.time - race.lapStart;
}

/** Speed in km/h: 1 world unit/s ≈ 0.36 km/h at our scale. */
export function kmh(speed) {
  return Math.round(speed * 0.36);
}

/** Gear from speed: 6 gears across the rev range. */
export function gearFor(speed, topSpeed) {
  const f = Math.max(0, Math.min(1, speed / topSpeed));
  return Math.min(6, 1 + Math.floor(f * 6));
}

/** Format seconds as M:SS.cc — never a fake 0:00.00 for a missing time. */
export function fmtTime(t) {
  if (!t || t <= 0) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export { TOTAL_CARS };
