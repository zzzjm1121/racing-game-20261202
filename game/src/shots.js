// Ember Ridge GP — screenshot scenes behind ?shot=start|play|drift|end.
// Each scene plays the real race forward from a fresh start for a fixed
// number of steps, steered by the same AI that drives the rivals, so the
// frame is what the game really looks like and the same seed always gives
// the same frame.

import { TRACK } from './track.js';
import { driveAI } from './ai.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 26;

// Run the race forward `seconds` with the autopilot driving every car.
export function simulate(game, seconds, playerAuto) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.step(STEP, playerAuto);
    if (game.race.state === 'finished') break;
  }
}

// Set the game to the named scene and return the screen to draw.
export function stageShot(game, name) {
  const race = game.race;
  if (name === 'play') {
    game.startRace(true);
    simulate(game, PLAY_SECONDS, true);
    snapCamera(game);
    return 'race';
  }
  if (name === 'drift') {
    game.startRace(true);
    // Drive until the player is sliding through a corner, then stop.
    let elapsed = 0;
    while (elapsed < 70) {
      game.step(STEP, true);
      elapsed += STEP;
      if (elapsed > 12 && game.race.cars[0].drifting) break;
      if (game.race.state === 'finished') break;
    }
    snapCamera(game);
    return 'race';
  }
  if (name === 'end') {
    game.startRace(true);
    simulate(game, 400, true);
    if (game.race.state !== 'finished') game.finishRace();
    snapCamera(game);
    return 'results';
  }
  // start: the title screen, cars waiting on the grid.
  game.toTitle();
  return 'title';
}

// The camera only follows the player during a rendered frame, and staging
// runs the whole race before the first frame: without this snap the shot
// would show the start line while the player is a lap away.
function snapCamera(game) {
  const player = game.race.cars[0];
  game.camera.x = player.x;
  game.camera.y = player.y;
}
