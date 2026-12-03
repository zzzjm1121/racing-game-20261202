// Ember Ridge GP — configuration: canvas, race rules, car roster, colours.
// One file, one job: every number the game tunes lives here.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

export const RACE_LAPS = 3;
export const CAR_COUNT = 4;

// Physics are in pixels and seconds.
export const PHYSICS = {
  // How hard a car is pulled back onto the track edge when it leaves the road.
  wallBounce: 0.45,
  // Extra drag per second while any wheel is off the asphalt.
  offTrackDrag: 0.55,
  // Grip: how fast the velocity direction catches up with the heading.
  // Lower means more slide (drift); 1 means fully glued.
  grip: 7.5,
  // Steering at standstill is useless, at full speed it is calmer.
  steerLowSpeed: 2.9,
  steerHighSpeed: 1.55,
  // Top speed the steering still answers at.
  steerSpeedRef: 520,
};

// Four cars that play differently: pick one on the title screen.
export const CARS = [
  {
    id: 'comet',
    name: 'Comet',
    blurb: 'Balanced — quick off the line, steady everywhere',
    color: '#e8442e',
    dark: '#8f1d10',
    accent: '#ffd23f',
    topSpeed: 520,
    accel: 305,
    brake: 540,
    steer: 1.0,
    // Silhouette: sleek coupe, long nose.
    shape: 'coupe',
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    blurb: 'Top speed king — slow to launch, lazy to turn',
    color: '#2e6fe8',
    dark: '#143a86',
    accent: '#7fd4ff',
    topSpeed: 565,
    accel: 245,
    brake: 500,
    steer: 0.85,
    // Silhouette: wide GT, big rear wing.
    shape: 'gt',
  },
  {
    id: 'wasp',
    name: 'Wasp',
    blurb: 'Darts out of corners — nimble, lower top speed',
    color: '#f2b705',
    dark: '#8a6500',
    accent: '#2b2b2b',
    topSpeed: 478,
    accel: 365,
    brake: 580,
    steer: 1.18,
    // Silhouette: compact hatch, short and tall.
    shape: 'hatch',
  },
  {
    id: 'pip',
    name: 'Pip',
    blurb: 'Easy to drive — forgiving grip, honest pace',
    color: '#2fae5f',
    dark: '#14663a',
    accent: '#d8ffd8',
    topSpeed: 505,
    accel: 320,
    brake: 560,
    steer: 1.08,
    // Silhouette: rounded roadster.
    shape: 'roadster',
  },
];

// The circuit: control points in driving order, smoothed by the track module.
// A paperclip with a twist: long main straight, a fast right-hander, a top
// straight, an S-curve, then a sweeping left-hander back onto the straight.
// The points are spaced ~250 px apart so the spline never kinks: the
// tightest bend has a ~100 px radius, which a car can hold at corner speed.
export const TRACK_POINTS = [
  [700, 1520], [1000, 1510], [1300, 1500], [1600, 1490], [1900, 1470], [2150, 1400],
  [2350, 1220], [2430, 1000], [2420, 750], [2330, 520], [2150, 360], [1900, 300],
  [1600, 285], [1300, 300], [1050, 360], [860, 540], [830, 790], [870, 1020],
  [740, 1180], [550, 1220], [450, 1380], [500, 1500],
];

export const TRACK_WIDTH = 96;
export const CHECKPOINT_COUNT = 10;

// Colours for the world.
export const WORLD = {
  grassLight: '#4d8f3a',
  grassDark: '#458336',
  asphalt: '#3a3d46',
  asphaltEdge: '#2c2e36',
  curbRed: '#d43d2a',
  curbWhite: '#f2f0e6',
  lineWhite: '#f5f3ea',
  dirt: '#9a7b4f',
  tree: '#2c6e2e',
  treeDark: '#1e4d20',
  grandstand: '#c8c4b8',
  grandstandRoof: '#b03a2e',
  water: '#3f7fbf',
};
