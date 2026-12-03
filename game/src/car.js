// Ember Ridge GP — the car: arcade physics and its drawn silhouette.
// A car has a heading and a velocity direction that lags behind it, so
// hard steering at speed makes the tail step out: a visible drift.

import { PHYSICS } from './config.js';
import { TRACK, nearestOnTrack } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

export function makeCar(def, x, y, angle) {
  return {
    def,
    x,
    y,
    angle, // Heading, radians.
    vx: 0,
    vy: 0,
    speed: 0, // Forward speed along the heading.
    steer: 0, // Smoothed steering input, -1..1.
    offTrack: false,
    drifting: false,
    lapProgress: 0, // Arc distance along the track (this lap).
    totalProgress: 0, // Laps * track length + lapProgress.
    lap: 0,
    checkpoint: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    bestLap: 0,
  };
}

// One physics step. `input` is { throttle: -1..1, steer: -1..1, brake: bool }.
export function stepCar(car, input, dt) {
  const def = car.def;
  const speed = Math.hypot(car.vx, car.vy);
  const forward = Math.cos(car.angle) * car.vx + Math.sin(car.angle) * car.vy;

  // Steering smooths in, and answers less the faster the car goes.
  const steerTarget = Math.max(-1, Math.min(1, input.steer));
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  const steerAuthority =
    PHYSICS.steerLowSpeed +
    (PHYSICS.steerHighSpeed - PHYSICS.steerLowSpeed) *
      Math.min(1, speed / PHYSICS.steerSpeedRef);
  const turn = car.steer * steerAuthority * def.steer * (speed > 8 ? Math.min(1, speed / 90) : 0);
  // Reversing flips the steering, as in a real car.
  car.angle += turn * dt * (forward < -1 ? -1 : 1);

  // Throttle, brake and reverse.
  let accel = 0;
  if (input.throttle > 0) accel = def.accel * input.throttle;
  if (input.brake) accel -= def.brake;
  if (input.throttle < 0) accel = -def.accel * 0.55;
  const newForward = forward + accel * dt;

  // Drag and rolling resistance, stronger off the asphalt.
  const near = nearestOnTrack(car.x, car.y);
  car.lastNear = near;
  car.offTrack = Math.abs(near.lateral) > TRACK.halfWidth - 4;
  let drag = 0.35 + (car.offTrack ? PHYSICS.offTrackDrag : 0);
  const clamped = Math.max(-170, Math.min(def.topSpeed, newForward));
  const afterDrag = clamped * Math.max(0, 1 - drag * dt);

  // Rebuild velocity: mostly along the heading, with a lagging sideways
  // component that makes the car slide when the heading swings fast.
  const sideX = -Math.sin(car.angle);
  const sideY = Math.cos(car.angle);
  const sideSpeed = sideX * car.vx + sideY * car.vy;
  const grip = PHYSICS.grip * (car.offTrack ? 0.6 : 1);
  const keptSide = sideSpeed * Math.max(0, 1 - grip * dt);
  car.vx = Math.cos(car.angle) * afterDrag + sideX * keptSide;
  car.vy = Math.sin(car.angle) * afterDrag + sideY * keptSide;
  car.speed = Math.hypot(car.vx, car.vy);
  car.drifting = Math.abs(keptSide) > 55 && car.speed > 180;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Walls: the track edge pushes the car back. Only the velocity aimed
  // into the wall is taken away (with a small bounce); sliding along the
  // wall keeps its speed, so a brush with the edge never pins the car.
  const after = nearestOnTrack(car.x, car.y);
  const over = Math.abs(after.lateral) - (TRACK.halfWidth + 6);
  if (over > 0) {
    const sign = after.lateral > 0 ? 1 : -1;
    const p = TRACK.samples[after.sample];
    const ox = p.nx * sign;
    const oy = p.ny * sign;
    car.x -= ox * (over + 2);
    car.y -= oy * (over + 2);
    const vOut = car.vx * ox + car.vy * oy;
    if (vOut > 0) {
      car.vx -= ox * vOut * (1 + PHYSICS.wallBounce);
      car.vy -= oy * vOut * (1 + PHYSICS.wallBounce);
      car.speed = Math.hypot(car.vx, car.vy);
    }
  }
  return near;
}

// Push two overlapping cars apart and swap a little speed between them.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_LENGTH * 0.82;
  if (d === 0 || d >= min) return false;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const imp = -rel * 0.4;
    a.vx -= nx * imp;
    a.vy -= ny * imp;
    b.vx += nx * imp;
    b.vy += ny * imp;
  }
  return true;
}

// Draw one car from above: body shape by its roster silhouette, windshield,
// stripes, wing and number roundel.
export function drawCar(ctx, car) {
  const def = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 3, CAR_LENGTH, CAR_WIDTH);
  // Body.
  ctx.fillStyle = def.dark;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  ctx.fillStyle = def.color;
  if (def.shape === 'coupe') {
    roundRect(ctx, -CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 2, CAR_LENGTH - 4, CAR_WIDTH - 4, 5);
    ctx.fill();
  } else if (def.shape === 'gt') {
    roundRect(ctx, -CAR_LENGTH / 2 + 1, -CAR_WIDTH / 2 + 1, CAR_LENGTH - 2, CAR_WIDTH - 2, 4);
    ctx.fill();
    // Wide rear wing.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
  } else if (def.shape === 'hatch') {
    roundRect(ctx, -CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 1, CAR_LENGTH - 7, CAR_WIDTH - 2, 7);
    ctx.fill();
  } else {
    // roadster: rounded, short nose.
    ctx.beginPath();
    ctx.ellipse(0, 0, CAR_LENGTH / 2 - 1, CAR_WIDTH / 2 - 1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Racing stripe.
  ctx.fillStyle = def.accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(-CAR_LENGTH / 2 + 4, -2.5, CAR_LENGTH - 8, 5);
  ctx.globalAlpha = 1;
  // Windshield and rear window.
  ctx.fillStyle = '#1b2a3a';
  ctx.fillRect(2, -CAR_WIDTH / 2 + 3, 8, CAR_WIDTH - 6);
  ctx.fillRect(-CAR_LENGTH / 2 + 5, -CAR_WIDTH / 2 + 3, 4, CAR_WIDTH - 6);
  // Wheels.
  ctx.fillStyle = '#111111';
  ctx.fillRect(-CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 - 2, 7, 4);
  ctx.fillRect(-CAR_LENGTH / 2 + 3, CAR_WIDTH / 2 - 2, 7, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 10, -CAR_WIDTH / 2 - 2, 7, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 10, CAR_WIDTH / 2 - 2, 7, 4);
  // Headlights.
  ctx.fillStyle = '#fff8c0';
  ctx.fillRect(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 4, 2, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 8, 2, 4);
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
