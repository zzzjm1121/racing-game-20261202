// Ember Ridge GP — the camera, the world, and every screen the player sees.
// The HUD is drawn on the canvas so it shows in screenshots exactly as
// the player sees it.

import { CANVAS_WIDTH, CANVAS_HEIGHT, CARS, RACE_LAPS } from './config.js';
import { TRACK, drawTrack } from './track.js';
import { drawCar } from './car.js';
import { positionOf, formatTime, formatLapTime } from './race.js';

const CAMERA_SCALE = 0.85;

export function makeCamera() {
  return { x: 0, y: 0, shake: 0 };
}

function updateCamera(camera, player, dt) {
  const look = 70;
  const tx = player.x + Math.cos(player.angle) * look;
  const ty = player.y + Math.sin(player.angle) * look;
  camera.x += (tx - camera.x) * Math.min(1, dt * 4);
  camera.y += (ty - camera.y) * Math.min(1, dt * 4);
  camera.shake = Math.max(0, camera.shake - dt * 30);
}

// One frame of the racing world, then the HUD on top.
export function drawRace(ctx, game) {
  const { camera, race, particles } = game;
  const player = race.cars[0];
  updateCamera(camera, player, game.dt);
  const shx = (Math.random() - 0.5) * camera.shake;
  const shy = (Math.random() - 0.5) * camera.shake;

  ctx.save();
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
  ctx.scale(CAMERA_SCALE, CAMERA_SCALE);
  ctx.translate(-camera.x + shx, -camera.y + shy);
  const view = {
    x: camera.x - CANVAS_WIDTH / 2 / CAMERA_SCALE - 60,
    y: camera.y - CANVAS_HEIGHT / 2 / CAMERA_SCALE - 60,
    w: CANVAS_WIDTH / CAMERA_SCALE + 120,
    h: CANVAS_HEIGHT / CAMERA_SCALE + 120,
  };
  drawTrack(ctx, view);
  particles.draw(ctx);
  // Cars furthest along the road draw last, so the leader sits on top.
  const order = [...race.cars.keys()].sort((a, b) => race.cars[a].totalProgress - race.cars[b].totalProgress);
  for (const i of order) drawCar(ctx, race.cars[i]);
  ctx.restore();

  drawSpeedLines(ctx, player);
  drawHud(ctx, game);
  if (race.state === 'countdown') drawCountdown(ctx, race);
  if (race.banner && race.time < race.bannerUntil) drawBanner(ctx, race.banner);
  if (race.state === 'finished') drawResults(ctx, game);
}

function drawSpeedLines(ctx, player) {
  const speed = player.speed / player.def.topSpeed;
  if (speed < 0.62) return;
  const alpha = (speed - 0.62) * 0.9;
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const edge = (i * 137) % 4;
    const t = ((i * 0.37 + performance.now() / 900) % 1);
    const len = 30 + speed * 60;
    ctx.beginPath();
    if (edge === 0) {
      const x = 40 + t * (CANVAS_WIDTH - 80);
      ctx.moveTo(x, -10 + t * 40);
      ctx.lineTo(x, -10 + t * 40 + len);
    } else if (edge === 1) {
      const y = 40 + t * (CANVAS_HEIGHT - 80);
      ctx.moveTo(-10 + t * 40, y);
      ctx.lineTo(-10 + t * 40 + len, y);
    } else if (edge === 2) {
      const x = CANVAS_WIDTH - 40 - t * (CANVAS_WIDTH - 80);
      ctx.moveTo(x, CANVAS_HEIGHT + 10 - t * 40);
      ctx.lineTo(x, CANVAS_HEIGHT + 10 - t * 40 - len);
    } else {
      const y = CANVAS_HEIGHT - 40 - t * (CANVAS_HEIGHT - 80);
      ctx.moveTo(CANVAS_WIDTH + 10 - t * 40, y);
      ctx.lineTo(CANVAS_WIDTH + 10 - t * 40 - len, y);
    }
    ctx.stroke();
  }
}

function drawHud(ctx, game) {
  const { race } = game;
  const player = race.cars[0];
  const pos = positionOf(race, 0);
  const lap = Math.min(RACE_LAPS, player.lap + 1);
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap and position.
  panel(ctx, 16, 14, 250, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${lap}/${RACE_LAPS}`, 32, 50);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd23f' : '#ffffff';
  ctx.fillText(`POS ${pos}/${race.cars.length}`, 32, 82);
  ctx.fillStyle = '#cfd6dd';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(player.def.name, 150, 82);

  // Top-right: speed and times.
  panel(ctx, CANVAS_WIDTH - 266, 14, 250, 92);
  const kmh = Math.round(player.speed * 0.36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, CANVAS_WIDTH - 66, 58);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfd6dd';
  ctx.fillText('km/h', CANVAS_WIDTH - 32, 58);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(race.time)}`, CANVAS_WIDTH - 32, 86);
  ctx.fillText(`BEST ${formatLapTime(player.bestLap)}`, CANVAS_WIDTH - 32, 104);
  ctx.textAlign = 'left';

  // Bottom-left: controls hint.
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  ctx.fillRect(16, CANVAS_HEIGHT - 34, 430, 22);
  ctx.fillStyle = '#dfe6ec';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive · Space brake · P pause · R restart · M mute', 24, CANVAS_HEIGHT - 18);

  drawMinimap(ctx, game);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMinimap(ctx, game) {
  const { race } = game;
  const w = 210;
  const h = 150;
  const x = CANVAS_WIDTH - w - 16;
  const y = CANVAS_HEIGHT - h - 16;
  panel(ctx, x, y, w, h);
  const sx = w / 2600;
  const sy = h / 1800;
  const s = Math.min(sx, sy);
  const ox = x + (w - 2600 * s) / 2;
  const oy = y + (h - 1800 * s) / 2;
  ctx.strokeStyle = '#f5f3ea';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK.samples.forEach((p, i) => {
    const px = ox + p.x * s;
    const py = oy + p.y * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawCountdown(ctx, race) {
  ctx.fillStyle = 'rgba(10,12,16,0.45)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(race.countdownShown, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, text) {
  ctx.font = 'bold 54px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 60;
  ctx.fillStyle = 'rgba(10,12,16,0.7)';
  ctx.beginPath();
  ctx.roundRect((CANVAS_WIDTH - w) / 2, 150, w, 84, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.textAlign = 'center';
  ctx.fillText(text, CANVAS_WIDTH / 2, 208);
  ctx.textAlign = 'left';
}

// Title screen: the name, the four cars to choose from, the controls.
export function drawTitle(ctx, game) {
  const { race, selectedCar } = game;
  // The track behind the title, camera parked over the start line.
  const start = TRACK.samples[0];
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
  ctx.scale(CAMERA_SCALE, CAMERA_SCALE);
  ctx.translate(-start.x, -start.y + 160);
  drawTrack(ctx, { x: start.x - 1000, y: start.y - 800, w: 2000, h: 1600 });
  for (const car of race.cars) drawCar(ctx, car);
  ctx.restore();

  ctx.fillStyle = 'rgba(8,10,14,0.62)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBER RIDGE GP', CANVAS_WIDTH / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Four cars. Three laps. One ridge. No brakes on the brave.', CANVAS_WIDTH / 2, 172);

  // Car cards.
  const cardW = 260;
  const gap = 24;
  const totalW = CARS.length * cardW + (CARS.length - 1) * gap;
  const x0 = (CANVAS_WIDTH - totalW) / 2;
  CARS.forEach((def, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 230;
    const selected = i === selectedCar;
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.95)' : 'rgba(16,20,26,0.85)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, 300, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // Car silhouette, drawn large.
    ctx.save();
    ctx.translate(x + cardW / 2, y + 90);
    ctx.scale(2.4, 2.4);
    ctx.rotate(0);
    drawCar(ctx, { def, x: 0, y: 0, angle: 0 });
    ctx.restore();
    ctx.fillStyle = selected ? '#1a1a1a' : '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(def.name, x + cardW / 2, y + 190);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#333333' : '#cfd6dd';
    wrapText(ctx, def.blurb, x + cardW / 2, y + 218, cardW - 28, 20);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#1a1a1a' : '#9fb4c8';
    ctx.fillText(`TOP ${Math.round(def.topSpeed * 0.36)} km/h`, x + cardW / 2, y + 262);
    ctx.fillText(
      `ACCEL ${Math.round(def.accel / 40)} · HANDLING ${Math.round(def.steer * 10)}`,
      x + cardW / 2,
      y + 284,
    );
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('← → choose your car · ENTER to race · M mute', CANVAS_WIDTH / 2, 600);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#cfd6dd';
  ctx.fillText('Arrows / WASD drive · Space brake · P pause · R restart', CANVAS_WIDTH / 2, 634);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineH;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, cx, yy);
}

// Results: standings, lap times, best lap, restart hint.
export function drawResults(ctx, game) {
  const { race } = game;
  ctx.fillStyle = 'rgba(8,10,14,0.66)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const playerPos = positionOf(race, 0);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(playerPos === 1 ? 'YOU WIN!' : 'RACE OVER', CANVAS_WIDTH / 2, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(
    playerPos === 1
      ? 'Champion of Ember Ridge — the ridge remembers.'
      : `You finished ${ordinal(playerPos)} of ${race.cars.length}.`,
    CANVAS_WIDTH / 2,
    158,
  );

  const w = 620;
  const x0 = (CANVAS_WIDTH - w) / 2;
  const y0 = 200;
  ctx.fillStyle = 'rgba(16,20,26,0.9)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, 300, 14);
  ctx.fill();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('POS', x0 + 24, y0 + 36);
  ctx.fillText('DRIVER', x0 + 110, y0 + 36);
  ctx.fillText('BEST LAP', x0 + 330, y0 + 36);
  ctx.fillText('TOTAL', x0 + 470, y0 + 36);
  race.positions.forEach((carIndex, rank) => {
    const car = race.cars[carIndex];
    const y = y0 + 36 + (rank + 1) * 52;
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(x0 + 40, y - 7, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${rank + 1}`, x0 + 28, y);
    ctx.fillText(`${car.def.name}${carIndex === 0 ? '  (YOU)' : ''}`, x0 + 110, y);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(formatLapTime(car.bestLap), x0 + 330, y);
    ctx.fillText(formatTime(car.finishTime), x0 + 470, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Press R to race again · ENTER for the title screen', CANVAS_WIDTH / 2, y0 + 340);
  ctx.textAlign = 'left';
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
