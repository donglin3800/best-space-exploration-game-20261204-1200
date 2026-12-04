// Ember Veil Survey — every tuning number and colour in one place.
// The camera shows a 1280x720 window onto a 2560x1600 star system; nothing
// below depends on the browser window, so a screenshot and a live game agree.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  turnRate: 3.4,
  thrust: 150,
  brake: 220,
  drag: 0.14,
  maxSpeed: 300,
  fuelMax: 100,
  thrustBurn: 2.6,
  scanBurn: 4,
  hullMax: 100,
};

export const SCAN = { radius: 460, travel: 1.1, cooldown: 1.6 };
export const SAMPLE = { range: 110, cooldown: 0.9 };
export const DOCK = { range: 120, refuelRate: 30, slowSpeed: 40 };

export const ASTEROID = { count: 26, minRadius: 10, maxRadius: 26, maxSpeed: 26, hitDamage: 12 };

/** How long an expedition may run before the survey window closes. */
export const EXPEDITION_SECONDS = 720;

export const PALETTE = {
  spaceTop: '#05070f',
  spaceBottom: '#0d1226',
  nebulaEmber: 'rgba(214, 92, 32, 0.10)',
  nebulaTeal: 'rgba(46, 148, 164, 0.10)',
  nebulaViolet: 'rgba(122, 84, 196, 0.09)',
  star: '#dfe8ff',
  ship: '#ffd9a0',
  shipFlame: '#ff9a3c',
  hull: '#7fe0c3',
  fuel: '#ffb454',
  danger: '#ff5d5d',
  panel: 'rgba(8, 12, 26, 0.82)',
  panelEdge: 'rgba(150, 180, 255, 0.28)',
  text: '#eef1f5',
  muted: '#9aa7c2',
  gold: '#f2c94c',
  logGood: '#8fe3b0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'ember-veil-survey.best-yield';
