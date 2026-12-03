// Ember Ridge GP — the circuit: geometry, progress, and track art.
// The centerline is a closed Catmull-Rom spline through TRACK_POINTS.
// Everything else (checkpoints, racing line, minimap, walls) reads the
// samples this module builds.

import { TRACK_POINTS, TRACK_WIDTH, CHECKPOINT_COUNT, WORLD } from './config.js';
import { makeRng } from './random.js';

const SAMPLES_PER_SEGMENT = 48;

// A point on the closed Catmull-Rom spline through `points`.
function splinePoint(points, t) {
  const n = points.length;
  const seg = Math.floor(t) % n;
  const f = t - Math.floor(t);
  const p0 = points[(seg - 1 + n) % n];
  const p1 = points[seg];
  const p2 = points[(seg + 1) % n];
  const p3 = points[(seg + 2) % n];
  const f2 = f * f;
  const f3 = f2 * f;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * f +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * f +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3);
  return [x, y];
}

function buildSamples() {
  const points = [];
  const n = TRACK_POINTS.length;
  for (let s = 0; s < n; s += 1) {
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      points.push(splinePoint(TRACK_POINTS, s + k / SAMPLES_PER_SEGMENT));
    }
  }
  // Arc length and heading per sample.
  const cum = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[points.length];
  const samples = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    const r = points[(i - 1 + points.length) % points.length];
    const dx = q[0] - r[0];
    const dy = q[1] - r[1];
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: p[0],
      y: p[1],
      // Unit tangent.
      tx: dx / len,
      ty: dy / len,
      // Unit normal (left of travel).
      nx: -dy / len,
      ny: dx / len,
      s: cum[i],
      // Signed curvature estimated from the heading change.
      curve: 0,
    };
  });
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i - 4 + samples.length) % samples.length];
    const b = samples[(i + 4) % samples.length];
    const angA = Math.atan2(a.ty, a.tx);
    const angB = Math.atan2(b.ty, b.tx);
    let d = angB - angA;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const ds = 8 * (total / samples.length);
    samples[i].curve = d / ds;
  }
  return { samples, total };
}

const { samples, total: trackLength } = buildSamples();
const HALF = TRACK_WIDTH / 2;

// Decorations placed once, from a fixed seed, so the world never changes.
const decorations = (() => {
  const rng = makeRng(20261202);
  const trees = [];
  const stands = [];
  for (let i = 0; i < 90; i += 1) {
    const s = rng() * trackLength;
    const side = rng() < 0.5 ? -1 : 1;
    const off = HALF + 40 + rng() * 260;
    const p = pointAt(s);
    const x = p.x + p.nx * side * off;
    const y = p.y + p.ny * side * off;
    // Keep trees out of the infield lake and off the road.
    if (x > 150 && x < 2450 && y > 150 && y < 1600) trees.push({ x, y, r: 12 + rng() * 14 });
  }
  for (let i = 0; i < 3; i += 1) {
    const s = trackLength * (0.08 + i * 0.36);
    const p = pointAt(s);
    stands.push({ x: p.x + p.nx * (HALF + 150), y: p.y + p.ny * (HALF + 150), angle: Math.atan2(p.ty, p.tx) });
  }
  return { trees, stands };
})();

export const TRACK = {
  samples,
  length: trackLength,
  halfWidth: HALF,
  decorations,
};

// Sample of the centerline at arc distance `s` (wraps around the lap).
export function pointAt(s) {
  const w = ((s % trackLength) + trackLength) % trackLength;
  const step = trackLength / samples.length;
  const i = Math.floor(w / step) % samples.length;
  const j = (i + 1) % samples.length;
  const f = (w - i * step) / step;
  const a = samples[i];
  const b = samples[j];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: a.tx + (b.tx - a.tx) * f,
    ty: a.ty + (b.ty - a.ty) * f,
    nx: a.nx + (b.nx - a.nx) * f,
    ny: a.ny + (b.ny - a.ny) * f,
    curve: a.curve + (b.curve - a.curve) * f,
    s: w,
  };
}

// Nearest centerline sample to (x, y): returns { s, dist, lateral } where
// lateral is signed distance from the centerline (positive = left of travel).
export function nearestOnTrack(x, y) {
  // Coarse pass over every 8th sample, then refine around the best.
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < samples.length; i += 8) {
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  for (let k = -10; k <= 10; k += 1) {
    const i = (best + k + samples.length) % samples.length;
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const p = samples[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { s: p.s, dist: Math.sqrt(bestD), lateral, sample: best };
}

// Checkpoint gates: arc distances around the lap, in order. They sit at
// 1/11..10/11 of the lap so the last one is passed before the start line:
// a gate at exactly the line could never be reached, and the lap would
// never count.
export function checkpointDistances() {
  const out = [];
  for (let i = 0; i < CHECKPOINT_COUNT; i += 1) out.push((trackLength * (i + 1)) / (CHECKPOINT_COUNT + 1));
  return out;
}

// Draw the whole circuit: grass, asphalt ribbon, curbs, start line, scenery.
export function drawTrack(ctx, view) {
  const { x: vx, y: vy, w: vw, h: vh } = view;
  // Grass: two-tone checker mow stripes, clipped to the view.
  const stripe = 260;
  ctx.fillStyle = WORLD.grassLight;
  ctx.fillRect(vx, vy, vw, vh);
  ctx.fillStyle = WORLD.grassDark;
  const x0 = Math.floor(vx / stripe) * stripe;
  const y0 = Math.floor(vy / stripe) * stripe;
  for (let gx = x0; gx < vx + vw; gx += stripe) {
    for (let gy = y0; gy < vy + vh; gy += stripe) {
      if (((gx + gy) / stripe) % 2 === 0) ctx.fillRect(gx, gy, stripe, stripe);
    }
  }
  // Infield lake: a blue blob the S-curve wraps around.
  ctx.fillStyle = WORLD.water;
  ctx.beginPath();
  ctx.ellipse(1450, 900, 260, 170, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d9bd1';
  ctx.beginPath();
  ctx.ellipse(1450, 900, 210, 130, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Asphalt ribbon: draw as a thick polyline through the samples.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = WORLD.asphaltEdge;
  ctx.lineWidth = TRACK_WIDTH + 10;
  traceCenterline(ctx);
  ctx.stroke();
  ctx.strokeStyle = WORLD.asphalt;
  ctx.lineWidth = TRACK_WIDTH;
  traceCenterline(ctx);
  ctx.stroke();

  // Curbs: red/white dashes along both edges.
  drawCurbs(ctx, 1);
  drawCurbs(ctx, -1);

  // Centre dashed line.
  ctx.strokeStyle = WORLD.lineWhite;
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.globalAlpha = 0.55;
  traceCenterline(ctx);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Start/finish: checkered band across the road at s = 0.
  drawStartLine(ctx);

  // Scenery.
  for (const t of decorations.trees) drawTree(ctx, t);
  for (const s of decorations.stands) drawStand(ctx, s);
}

function traceCenterline(ctx) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

function drawCurbs(ctx, side) {
  const dash = 46;
  const gap = 46;
  ctx.lineWidth = 7;
  for (let s = 0; s < trackLength; s += dash + gap) {
    const a = pointAt(s);
    const b = pointAt(s + dash);
    const ox = a.nx * side * (HALF + 2);
    const oy = a.ny * side * (HALF + 2);
    const ox2 = b.nx * side * (HALF + 2);
    const oy2 = b.ny * side * (HALF + 2);
    ctx.strokeStyle = Math.floor(s / (dash + gap)) % 2 === 0 ? WORLD.curbRed : WORLD.curbWhite;
    ctx.beginPath();
    ctx.moveTo(a.x + ox, a.y + oy);
    ctx.lineTo(b.x + ox2, b.y + oy2);
    ctx.stroke();
  }
}

function drawStartLine(ctx) {
  const p = pointAt(0);
  const cell = 12;
  for (let r = -3; r < 3; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const along = (c - 4) * cell;
      const across = r * cell;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f3ea';
      const x = p.x + p.tx * along + p.nx * across;
      const y = p.y + p.ty * along + p.ny * across;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
}

function drawTree(ctx, t) {
  ctx.fillStyle = WORLD.treeDark;
  ctx.beginPath();
  ctx.arc(t.x + 3, t.y + 4, t.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = WORLD.tree;
  ctx.beginPath();
  ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a8a3c';
  ctx.beginPath();
  ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawStand(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = WORLD.grandstand;
  ctx.fillRect(-90, -26, 180, 52);
  ctx.fillStyle = WORLD.grandstandRoof;
  ctx.fillRect(-96, -34, 192, 14);
  ctx.fillStyle = '#e8e4d8';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(-80 + i * 28, -14, 18, 8);
  ctx.restore();
}
