// CAMBERLINE boot and the one loop: input every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. Screens:
// title, countdown, racing, paused, finished.
//
// ?seed=N fixes the random stream. ?shot=cover|apex|grid|finish (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW, TOTAL_CARS } from './config.js';
import { createRandom } from './random.js';
import { TRACKS, TRACK_ORDER } from './tracks.js';
import { createField, CLASS_ORDER, classSpec, liveryFor } from './cars.js';
import { stepCarPhysics } from './physics.js';
import { stepAI } from './ai.js';
import { createRace, startCountdown, stepCountdown, stepRace, kmh } from './race.js';
import { createEffects, addSkid, addSmoke, addSparks, addDust, addExhaustPop, stepEffects, drawSkids, drawSmokeDust, drawSparksPops } from './effects.js';
import { drawWorld, drawOverheadGantry, drawSpeedStreaks, cameraFor } from './render-world.js';
import { drawExtrudedCar } from './render-cars.js';
import { drawHUD, drawFinishCard, drawTitle } from './hud.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

/** Paint one frame of a state object (live or staged). */
function render(state) {
  const { track, cars, race, fx } = state;
  const player = cars[0];
  const cam = state.camera || cameraFor(player);
  ctx.save();
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.translate(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y);
  drawWorld(ctx, track, race, cam);
  drawSkids(ctx, fx);
  drawSmokeDust(ctx, fx);
  const sorted = [...cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawExtrudedCar(ctx, car);
  // Overhead gantry AFTER the cars: cars pass UNDER the truss.
  drawOverheadGantry(ctx, track, race.lights, race.go);
  drawSparksPops(ctx, fx);
  ctx.restore();
  drawSpeedStreaks(ctx, kmh(player.speed), player.heading);
  if (state.screen === 'title') {
    const tracks = TRACK_ORDER.map((id) => TRACKS[id]);
    const classes = CLASS_ORDER.map((id) => ({ spec: classSpec(id), livery: liveryFor(0, id) }));
    drawTitle(ctx, state.trackIndex, state.classIndex, tracks, classes);
  } else {
    drawHUD(ctx, race, cars, player, track);
    if (race.state === 'finished') drawFinishCard(ctx, race);
    if (state.screen === 'paused') {
      ctx.fillStyle = 'rgba(10,13,20,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#f5f7fa';
      ctx.font = '700 56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
      ctx.font = '400 22px system-ui, sans-serif';
      ctx.fillText('Press P or click to resume', VIEW.width / 2, VIEW.height / 2 + 44);
    }
  }
}

function runShot(name) {
  const state = stageShot(name);
  window.__CAMBERLINE__ = {
    state,
    shot: name,
    player: state.cars[0],
    frame: 0,
  };
  let painted = 0;
  function paint() {
    render(state);
    painted += 1;
    window.__CAMBERLINE__.frame = painted;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let trackIndex = 0;
  let classIndex = 0;
  let state = null;
  let screen = 'title';
  let best = 0;
  try { best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { best = 0; }
  let accumulator = 0;
  let last = performance.now();
  let prevBrake = false;
  let prevSlip = false;

  function newRace() {
    const track = TRACKS[TRACK_ORDER[trackIndex]];
    const cars = createField(track, CLASS_ORDER[classIndex]);
    const race = createRace(track);
    const fx = createEffects(seed);
    return { track, cars, race, fx, screen: 'title', trackIndex, classIndex, camera: null };
  }
  state = newRace();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    audio.unlock();
    state = newRace();
    startCountdown(state.race);
    screen = 'countdown';
    announce(`Racing on ${state.track.name}.`);
  }

  function handleClick(click) {
    if (!click) return;
    if (screen === 'title') {
      // Track cards: y 250-370, x 190+i*310, w 280.
      for (let i = 0; i < 3; i += 1) {
        if (click.x >= 190 + i * 310 && click.x <= 470 + i * 310 && click.y >= 250 && click.y <= 370) {
          trackIndex = i;
          state = newRace();
          return;
        }
      }
      // Car cards: y 410-520.
      for (let i = 0; i < 3; i += 1) {
        if (click.x >= 190 + i * 310 && click.x <= 470 + i * 310 && click.y >= 410 && click.y <= 520) {
          classIndex = i;
          state = newRace();
          return;
        }
      }
      // START button.
      if (click.x >= VIEW.width / 2 - 110 && click.x <= VIEW.width / 2 + 110 && click.y >= 620 && click.y <= 672) {
        startRace();
      }
    } else if (screen === 'finished') {
      // RACE AGAIN / GARAGE buttons on the finish card (card at x 18, y 140,
      // w 300, h = 78 + results*30 + 52).
      const cardH = 78 + state.race.results.length * 30 + 52;
      const by0 = 140 + cardH - 48;
      const by1 = 140 + cardH - 12;
      if (click.x >= 34 && click.x <= 162 && click.y >= by0 && click.y <= by1) startRace();
      else if (click.x >= 174 && click.x <= 302 && click.y >= by0 && click.y <= by1) {
        screen = 'title';
        state = newRace();
        state.screen = 'title';
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) handleClick(click);
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === 'title') startRace();
      else if (screen === 'finished') startRace();
      else if (screen === 'paused') screen = 'play';
    }
    if (actions & ACTION_PAUSE) {
      if (screen === 'play') { screen = 'paused'; announce('Paused.'); }
      else if (screen === 'paused') { screen = 'play'; announce('Playing.'); }
    }
    if (actions & ACTION_RESTART) {
      if (screen === 'play' || screen === 'paused' || screen === 'finished') startRace();
    }
  }

  function step() {
    const race = state.race;
    const cars = state.cars;
    const player = cars[0];
    if (screen === 'title') return;
    if (screen === 'countdown') {
      const prevLights = race.lights;
      stepCountdown(race, STEP);
      if (race.lights !== prevLights) audio.countdownBeep(race.lights, false);
      if (race.go && prevLights < 5) audio.countdownBeep(5, true);
      if (race.state === 'racing') screen = 'play';
      return;
    }
    if (screen !== 'play') return;
    const drive = input.drive();
    if (drive.boost) drive.throttle = 1;
    const events = stepCarPhysics(state.track, player, drive, STEP);
    if (events.earlyBrake === 1) player.surge = 1.2;
    if (player.slipping) {
      addSkid(state.fx, player);
      addSmoke(state.fx, player, 1);
      if (!prevSlip) addExhaustPop(state.fx, player);
    }
    if (player.offTrack && player.speed > 200) addDust(state.fx, player, 1);
    if (events.scraped) {
      addSparks(state.fx, player.x, player.y, player.heading);
    }
    if (player.braking && !prevBrake && player.speed > 300) addExhaustPop(state.fx, player);
    prevBrake = player.braking;
    prevSlip = player.slipping;
    for (let i = 1; i < cars.length; i += 1) {
      if (!cars[i].finished) stepAI(state.track, cars[i], cars, STEP, race.time);
    }
    stepRace(race, cars, player, STEP);
    stepEffects(state.fx, STEP);
    audio.frame(player.speed, player.spec.topSpeed, player.slipping, player.offTrack);
    if (race.state === 'finished' && screen === 'play') {
      screen = 'finished';
      announce(`Finished ${race.playerPos === 1 ? 'first' : `in position ${race.playerPos}`}. Best lap ${race.bestLap.toFixed(2)} seconds.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'title' || screen === 'countdown' || screen === 'play') {
      while (accumulator >= STEP && (screen === 'title' || screen === 'countdown' || screen === 'play')) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    state.screen = screen === 'title' ? 'title' : 'play';
    render(state);
  }

  window.__CAMBERLINE__ = {
    get state() { return state; },
    get screen() { return screen; },
    player: () => state.cars[0],
    race: () => state.race,
    frame: 0,
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') screen = 'paused';
  });

  announce('Camberline. Pick a track and a car, then press Space or click Start Race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
