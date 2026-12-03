// Ember Ridge GP — the AI driver: follow the racing line, brake for
// corners, and rubber-band so the field stays close for a whole race.
// Two rules keep it out of the walls: it brakes for the tightest bend it
// can see ahead (not just the bend it is on), and when it is off the
// racing line it looks close in, so it steers back to the road at once.

import { TRACK, pointAt } from './track.js';

// The turn rate a car can still hold at speed: about 1.5 rad/s flat out,
// up to 2.6 rad/s when slow. A bend of curvature k needs v * k rad/s.
// Scaled by the car's steering, so a nimble car genuinely corners
// quicker than a lazy one.
function maxTurnAt(car, speed) {
  return (1.5 + 1.1 * Math.max(0, 1 - speed / 260)) * car.def.steer;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Drive `car` toward the racing line. Returns { throttle, steer, brake }.
export function driveAI(car, raceTime, playerProgress) {
  const speed = car.speed;
  const near = car.lastNear;
  const lateral = near ? near.lateral : 0;
  const offLine = Math.abs(lateral) > 26;

  // In a twisty stretch (an S-curve, a tight corner) look close in and
  // follow the road instead of cutting across to a far point: the far
  // point of an S sits on the far side, and aiming at it swings the car
  // from one wall to the other.
  let twist = 0;
  for (let d = 40; d <= 220; d += 40) {
    twist = Math.max(twist, Math.abs(pointAt(car.lapProgress + d).curve));
  }
  const look = offLine || twist > 0.0035 ? 75 : 110 + speed * 0.38;
  const ahead = pointAt(car.lapProgress + look);
  // Aim at the centerline itself: cutting the corner only shaved a few
  // pixels off the line and kept putting the car on the inside wall.
  const tx = ahead.x;
  const ty = ahead.y;

  const dx = tx - car.x;
  const dy = ty - car.y;
  const targetAngle = Math.atan2(dy, dx);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = clamp(diff * 2.4, -1, 1);

  // Corner speed: the tightest bend in the next stretch sets the pace.
  // v * |curve| is the turn rate the bend asks for; the car holds at most
  // maxTurnAt(v), so the bend allows v = maxTurn / |curve|.
  let target = car.def.topSpeed;
  for (let d = 60; d <= 520; d += 60) {
    const k = Math.abs(pointAt(car.lapProgress + d).curve);
    if (k > 0.0004) {
      const allowed = maxTurnAt(car, target) / k;
      if (allowed < target) target = allowed;
    }
  }
  // Never ask for a crawl: the slowest corner still takes some speed.
  target = Math.max(150, target);

  // Rubber band: reel the field back together.
  const gap = playerProgress - car.totalProgress;
  if (gap > 350) target *= 1.07;
  else if (gap < -350) target *= 0.93;

  const brake = speed > target + 20;
  const throttle = brake ? 0 : 1;
  return { throttle, steer, brake };
}
