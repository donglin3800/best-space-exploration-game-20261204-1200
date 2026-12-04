// The Ember Veil system: nine survey sites, a home station, drifting
// asteroids and the background stars. Positions are fixed by hand so the map
// reads as places in one frame; only the yields and the asteroids are rolled,
// so every seed is the same map with a different harvest.

import { ASTEROID, WORLD } from './tuning.js';
import { rollInt } from './seeded.js';

export const KIND_PLANET = 'planet';
export const KIND_ANOMALY = 'anomaly';

/** The nine places worth reaching. `kind` decides the icon on the minimap. */
export const SITE_DEFS = [
  { id: 'cinder', name: 'Cinder', kind: KIND_PLANET, x: 700, y: 420, radius: 54, colour: '#e2583a', dark: '#7a2413', resource: 'Ferrum ore', blurb: 'Basalt plains, still warm underfoot.' },
  { id: 'beacon', name: 'Choir Beacon', kind: KIND_ANOMALY, x: 900, y: 150, radius: 24, colour: '#b7a6ff', dark: '#4a3a8a', resource: 'Signal fragment', blurb: 'A repeating note, older than the station.' },
  { id: 'marrow', name: 'Marrow', kind: KIND_PLANET, x: 1050, y: 1150, radius: 40, colour: '#a8d8e8', dark: '#3d6a80', resource: 'Water ice', blurb: 'Blue ice over a black sea.' },
  { id: 'wreck', name: 'Long Night', kind: KIND_ANOMALY, x: 1250, y: 780, radius: 30, colour: '#c9a86a', dark: '#6b4d1e', resource: 'Salvage', blurb: 'A derelict hauler, crew log intact.' },
  { id: 'thistle', name: 'Thistle', kind: KIND_PLANET, x: 1450, y: 380, radius: 48, colour: '#6fbf5a', dark: '#2c5a24', resource: 'Xenospores', blurb: 'A jungle that hums at dusk.' },
  { id: 'ashfall', name: 'Ashfall', kind: KIND_ANOMALY, x: 1750, y: 1450, radius: 26, colour: '#e8e2d2', dark: '#8a7f66', resource: 'Volatiles', blurb: 'A comet shedding bright dust.' },
  { id: 'hollow', name: 'Hollow', kind: KIND_PLANET, x: 1850, y: 950, radius: 36, colour: '#9a94a8', dark: '#4c4658', resource: 'Ancient relic', blurb: 'Streets with no doors, no dust.' },
  { id: 'choir', name: 'Choir', kind: KIND_PLANET, x: 2150, y: 1250, radius: 52, colour: '#d8a24a', dark: '#7a5216', resource: 'Crystal shards', blurb: 'Rings that ring, faintly, in the dark.', ringed: true },
  { id: 'baleen', name: 'Baleen', kind: KIND_PLANET, x: 2250, y: 420, radius: 78, colour: '#c98a5a', dark: '#7a4a26', resource: 'Helium-3', blurb: 'A giant breathing slow storms.', banded: true },
];

export const STATION = { id: 'hearthgate', name: 'Hearthgate', x: 260, y: 800, radius: 46 };

function farFromSites(x, y, minDist) {
  if (Math.hypot(x - STATION.x, y - STATION.y) < minDist + 60) return false;
  for (const site of SITE_DEFS) {
    if (Math.hypot(x - site.x, y - site.y) < minDist + site.radius) return false;
  }
  return true;
}

export function buildSystem(random) {
  const sites = SITE_DEFS.map((def) => ({
    ...def,
    yield: rollInt(random, 6, 14),
    scanned: false,
    sampled: false,
    pulse: 0,
  }));
  const asteroids = [];
  let guard = 0;
  while (asteroids.length < ASTEROID.count && guard < 4000) {
    guard += 1;
    const x = 80 + random() * (WORLD.width - 160);
    const y = 80 + random() * (WORLD.height - 160);
    if (!farFromSites(x, y, 150)) continue;
    const angle = random() * Math.PI * 2;
    const speed = 4 + random() * (ASTEROID.maxSpeed - 4);
    asteroids.push({
      x, y,
      radius: ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (random() - 0.5) * 0.6,
      rotation: random() * Math.PI * 2,
      crags: [0.8, 1.15, 0.9, 1.1, 0.85, 1.05].map((base) => base + (random() - 0.5) * 0.3),
    });
  }
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height, size: 0.6 + random() * 1.6, twinkle: random() * Math.PI * 2 });
  }
  const nebulae = [
    { x: 500, y: 300, radius: 420, tint: 'ember' },
    { x: 2000, y: 1100, radius: 480, tint: 'teal' },
    { x: 1300, y: 800, radius: 560, tint: 'violet' },
  ];
  return { sites, asteroids, stars, nebulae, station: { ...STATION } };
}
