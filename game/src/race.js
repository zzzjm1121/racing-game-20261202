// Ember Ridge GP — the race: laps, checkpoints, positions and timing.
// A lap only counts after the car passes every checkpoint gate in order,
// so cutting a corner cannot skip the lap. Progress is tracked as a
// monotonic arc distance, so the start line can be crossed safely.

import { TRACK, checkpointDistances } from './track.js';
import { RACE_LAPS } from './config.js';

const GATES = checkpointDistances();

export function makeRace(cars) {
  return {
    cars,
    time: 0,
    state: 'title', // title | countdown | racing | finished
    countdown: 0,
    countdownShown: '',
    positions: cars.map((_, i) => i),
    winner: -1,
    banner: '',
    bannerUntil: 0,
  };
}

// Feed the car's current arc position `s` (0..track length) each step.
// Returns 'lap' when a lap completes, 'finish' when the car ends the race.
export function trackProgress(race, car, s) {
  if (car.finished) return null;
  const prev = car.lapProgress;
  let delta = s - prev;
  if (delta > TRACK.length / 2) delta -= TRACK.length;
  if (delta < -TRACK.length / 2) delta += TRACK.length;
  // Ignore wild jumps (a teleport or a bad sample): they are not progress.
  if (Math.abs(delta) > 120) return null;
  car.totalProgress += Math.max(0, delta);
  car.lapProgress = ((car.totalProgress % TRACK.length) + TRACK.length) % TRACK.length;

  // Gates passed this lap, in order.
  const gate = gateIndexFor(car.lapProgress);
  if (gate > car.checkpoint) car.checkpoint = gate;

  // A lap completes when total progress crosses a whole lap and every gate
  // was passed on the lap that just ended.
  const lapsDone = Math.floor(car.totalProgress / TRACK.length);
  if (lapsDone > car.lap) {
    if (car.checkpoint >= GATES.length) {
      const lapTime = race.time - car.lapStart;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap = lapsDone;
      car.checkpoint = 0;
      car.lapStart = race.time;
      if (car.lap >= RACE_LAPS) {
        car.finished = true;
        car.finishTime = race.time;
        return 'finish';
      }
      return 'lap';
    }
    // Crossed the line short of the gates: the lap does not count, and the
    // gates stay as they were, so the driver must go around again.
    car.totalProgress = car.lap * TRACK.length + car.lapProgress;
  }
  return null;
}

function gateIndexFor(progress) {
  let g = 0;
  for (let i = 0; i < GATES.length; i += 1) {
    if (progress >= GATES[i]) g = i + 1;
  }
  return g;
}

// Rank the cars by total progress (finished cars first, by finish time).
export function rankCars(race) {
  const order = [...race.cars.keys()];
  order.sort((a, b) => {
    const ca = race.cars[a];
    const cb = race.cars[b];
    if (ca.finished && cb.finished) return ca.finishTime - cb.finishTime;
    if (ca.finished) return -1;
    if (cb.finished) return 1;
    return cb.totalProgress - ca.totalProgress;
  });
  race.positions = order;
  return order;
}

export function positionOf(race, index) {
  return race.positions.indexOf(index) + 1;
}

export function formatTime(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatLapTime(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  if (m > 0) return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  return `${s}.${String(ms).padStart(3, '0')}`;
}
