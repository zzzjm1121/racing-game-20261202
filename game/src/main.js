// Ember Ridge GP — boot, the game loop, and the screens between races.
// The loop is the only place time passes: shots.js drives the same step()
// the player does, so a screenshot is a real moment of the game.

import { CANVAS_WIDTH, CANVAS_HEIGHT, CARS, RACE_LAPS } from './config.js';
import { TRACK, pointAt } from './track.js';
import { makeCar, stepCar, collideCars, CAR_LENGTH } from './car.js';
import { driveAI } from './ai.js';
import { makeRace, trackProgress, rankCars, positionOf } from './race.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeParticles } from './particles.js';
import { makeCamera, drawRace, drawTitle, drawResults } from './render.js';
import { stageShot } from './shots.js';

const STEP_MAX = 1 / 30;

function gridSlot(index) {
  // Two rows behind the line: front row first, player last.
  const row = index < 2 ? 0 : 1;
  const col = index % 2;
  const s = -46 - row * 52;
  const lateral = col === 0 ? -22 : 22;
  const p = pointAt(s);
  const angle = Math.atan2(p.ty, p.tx);
  return {
    x: p.x + p.nx * lateral,
    y: p.y + p.ny * lateral,
    angle,
  };
}

function buildCars(selected) {
  const order = [selected, ...CARS.map((_, i) => i).filter((i) => i !== selected)];
  return order.map((defIndex, i) => {
    const slot = gridSlot(i);
    const car = makeCar(CARS[defIndex], slot.x, slot.y, slot.angle);
    car.gridIndex = i;
    return car;
  });
}

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const game = {
    canvas,
    ctx,
    dt: 0,
    selectedCar: 0,
    race: null,
    camera: makeCamera(),
    particles: makeParticles(),
    input: makeInput(),
    audio: makeAudio(),
    paused: false,
    stepCount: 0,
    shotMode: null,
    statusEl: document.getElementById('status'),
  };

  game.toTitle = function toTitle() {
    game.race = makeRace(buildCars(game.selectedCar));
    game.race.state = 'title';
    const start = TRACK.samples[0];
    game.camera.x = start.x;
    game.camera.y = start.y;
  };

  game.startRace = function startRace(skipCountdown) {
    game.race = makeRace(buildCars(game.selectedCar));
    game.race.state = skipCountdown ? 'racing' : 'countdown';
    game.race.countdown = skipCountdown ? 0 : 3.2;
    game.race.countdownShown = '3';
    for (const car of game.race.cars) {
      car.lapStart = 0;
      car.totalProgress = 0;
      car.lapProgress = 0;
    }
    const player = game.race.cars[0];
    game.camera.x = player.x;
    game.camera.y = player.y;
    if (!skipCountdown) game.audio.countdown();
  };

  // Fast-forward the rivals so the results screen has every time.
  game.finishRace = function finishRace() {
    const race = game.race;
    let guard = 0;
    while (race.cars.some((c) => !c.finished) && guard < 60 * 60) {
      for (let i = 1; i < race.cars.length; i += 1) {
        const car = race.cars[i];
        if (car.finished) continue;
        const input = driveAI(car, race.time, race.cars[0].totalProgress);
        stepCar(car, input, 1 / 60);
      }
      race.time += 1 / 60;
      guard += 1;
    }
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = race.time;
      }
    }
    race.state = 'finished';
    rankCars(race);
    game.audio.fanfare();
  };

  // Advance the race one fixed step. `playerAuto` steers the player's car
  // with the AI (screenshot scenes and the attract mode).
  game.step = function step(dt, playerAuto) {
    const race = game.race;
    if (race.state !== 'racing' && race.state !== 'finished') return;
    race.time += dt;
    const player = race.cars[0];
    for (let i = 0; i < race.cars.length; i += 1) {
      const car = race.cars[i];
      if (car.finished) continue;
      let input;
      if (i === 0 && !playerAuto) {
        input = {
          throttle: game.input.up ? 1 : game.input.down ? -1 : 0,
          steer: (game.input.left ? -1 : 0) + (game.input.right ? 1 : 0),
          brake: game.input.brake,
        };
      } else {
        input = driveAI(car, race.time, player.totalProgress);
      }
      const near = stepCar(car, input, dt);
      const event = trackProgress(race, car, near.s);
      if (event === 'lap' && i === 0) {
        race.banner = car.lap + 1 >= RACE_LAPS ? 'FINAL LAP' : `LAP ${car.lap + 1}/${RACE_LAPS}`;
        race.bannerUntil = race.time + 2.2;
      }
      if (event === 'finish' && i === 0) {
        race.banner = 'FINISH!';
        race.bannerUntil = race.time + 3;
        game.finishRace();
        return;
      }
      if (car.drifting && game.stepCount % 2 === 0) {
        const rx = car.x - Math.cos(car.angle) * (CAR_LENGTH / 2 - 4);
        const ry = car.y - Math.sin(car.angle) * (CAR_LENGTH / 2 - 4);
        game.particles.addSkid(rx, ry, car.angle);
      }
      if (car.offTrack && car.speed > 120) {
        game.particles.addDust(
          car.x - Math.cos(car.angle) * 14,
          car.y - Math.sin(car.angle) * 14,
          -car.vx * 0.2,
          -car.vy * 0.2,
        );
      }
    }
    for (let i = 0; i < race.cars.length; i += 1) {
      for (let j = i + 1; j < race.cars.length; j += 1) {
        if (collideCars(race.cars[i], race.cars[j])) {
          if (i === 0 || j === 0) {
            game.camera.shake = 7;
            game.audio.thud();
          }
        }
      }
    }
    if (player.offTrack && player.speed > 200) game.camera.shake = Math.max(game.camera.shake, 2);
    game.particles.step(dt);
    rankCars(race);
    game.audio.setEngine(player.speed, player.def.topSpeed, game.input.up ? 1 : 0);
    game.stepCount += 1;
  };

  game.draw = function draw() {
    const race = game.race;
    if (race.state === 'title') drawTitle(game.ctx, game);
    else if (race.state === 'finished') {
      drawRace(game.ctx, game);
      drawResults(game.ctx, game);
    } else drawRace(game.ctx, game);
    if (game.statusEl) {
      const player = race.cars[0];
      game.statusEl.textContent = `${race.state}|lap ${player.lap + 1}/${RACE_LAPS}|pos ${positionOf(
        race,
        0,
      )}|time ${race.time.toFixed(1)}|speed ${Math.round(player.speed)}`;
    }
  };

  game.frame = function frame(now) {
    const dt = Math.min(STEP_MAX, (now - (game.lastNow || now)) / 1000 || 0);
    game.lastNow = now;
    game.dt = dt;
    handleMenus(game);
    const race = game.race;
    if (race.state === 'countdown') {
      race.countdown -= dt;
      const left = race.countdown;
      race.countdownShown = left > 2.4 ? '3' : left > 1.6 ? '2' : left > 0.8 ? '1' : 'GO!';
      if (left <= 0) {
        race.state = 'racing';
        race.time = 0;
        for (const car of race.cars) car.lapStart = 0;
      }
    } else if (!game.paused && (race.state === 'racing' || race.state === 'finished')) {
      game.step(dt, false);
    }
    game.draw();
    if (!game.shotMode) requestAnimationFrame(game.frame);
  };

  return game;
}

function handleMenus(game) {
  const { input, race } = game;
  if (input.pressed('KeyM')) {
    game.audio.muted = !game.audio.muted;
    if (game.audio.ctx) game.audio.ctx.resume();
  }
  game.audio.unlock();
  if (race.state === 'title') {
    if (input.pressed('ArrowLeft') || input.pressed('KeyA')) {
      game.selectedCar = (game.selectedCar + CARS.length - 1) % CARS.length;
      game.toTitle();
    }
    if (input.pressed('ArrowRight') || input.pressed('KeyD')) {
      game.selectedCar = (game.selectedCar + 1) % CARS.length;
      game.toTitle();
    }
    if (input.pressed('Enter')) game.startRace(false);
  } else if (race.state === 'finished') {
    if (input.pressed('KeyR')) game.startRace(false);
    if (input.pressed('Enter')) game.toTitle();
  } else {
    if (input.pressed('KeyP')) game.paused = !game.paused;
    if (input.pressed('KeyR')) game.startRace(false);
  }
}

export function boot() {
  const canvas = document.getElementById('game');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const game = createGame(canvas);
  game.input.attach();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  game.toTitle();
  if (shot) {
    game.shotMode = shot;
    const screen = stageShot(game, shot);
    game.draw();
    window.__shotDone = screen;
  } else {
    requestAnimationFrame(game.frame);
  }
  return game;
}

boot();
