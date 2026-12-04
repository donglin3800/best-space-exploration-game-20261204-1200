// The voyage: ship physics, fuel, scanning, sampling, docking, asteroids
// and the expedition log. No drawing and no browser in here — step() takes a
// control object and returns what happened as bit flags, so the loop, the
// screenshot staging and a future autopilot can all drive the same rules.

import { ASTEROID, DOCK, EXPEDITION_SECONDS, SAMPLE, SCAN, SHIP, WORLD } from './tuning.js';
import { buildSystem } from './starfield.js';

export const EVENT_SCAN = 1;
export const EVENT_SAMPLE = 2;
export const EVENT_HIT = 4;
export const EVENT_DOCK = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;

const TAU = Math.PI * 2;

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= TAU;
  while (angle < -Math.PI) angle += TAU;
  return angle;
}

export function createVoyage(random) {
  const system = buildSystem(random);
  const ship = { x: 0, y: 0, angle: -Math.PI / 2, vx: 0, vy: 0, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0, thrusting: false };
  const state = {
    ship, system,
    elapsed: 0,
    yieldTotal: 0,
    yieldByResource: {},
    scannedCount: 0,
    sampledCount: 0,
    scanCooldown: 0,
    sampleCooldown: 0,
    pulses: [],
    log: [],
    targetId: null,
    docked: false,
    flash: '',
    flashAge: 99,
    lastDockLogAt: -99,
    over: false,
    won: false,
    reason: '',
  };

  function log(text, good) {
    state.log.unshift({ time: state.elapsed, text, good: Boolean(good) });
    if (state.log.length > 8) state.log.length = 8;
  }

  function reset() {
    const fresh = buildSystem(random);
    state.system = fresh;
    ship.x = fresh.station.x + fresh.station.radius + 70;
    ship.y = fresh.station.y;
    ship.angle = 0;
    ship.vx = 0; ship.vy = 0;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    state.elapsed = 0;
    state.yieldTotal = 0;
    state.yieldByResource = {};
    state.scannedCount = 0;
    state.sampledCount = 0;
    state.scanCooldown = 0;
    state.sampleCooldown = 0;
    state.pulses = [];
    state.log = [];
    state.targetId = null;
    state.docked = false;
    state.flash = '';
    state.flashAge = 99;
    state.lastDockLogAt = -99;
    state.over = false;
    state.won = false;
    state.reason = '';
    log('Departed Hearthgate. Nine sites await in the Veil.', true);
  }

  function nearestSite(predicate) {
    let best = null;
    let bestDist = Infinity;
    for (const site of state.system.sites) {
      if (predicate && !predicate(site)) continue;
      const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (dist < bestDist) { bestDist = dist; best = site; }
    }
    return best === null ? null : { site: best, dist: bestDist };
  }

  function finish(reason, won) {
    state.over = true;
    state.won = won;
    state.reason = reason;
    return EVENT_OVER | (won ? EVENT_WIN : 0);
  }

  /**
   * One fixed step. `control` is { turn, thrust, brake, scan, sample }.
   * With `harmless` set (the title screen's backdrop) the ship drifts, the
   * asteroids tumble, and nothing is spent, scanned or lost.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.sampleCooldown > 0) state.sampleCooldown -= dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    state.flashAge += dt;
    for (const pulse of state.pulses) pulse.age += dt;
    state.pulses = state.pulses.filter((pulse) => pulse.age < SCAN.travel);
    for (const site of state.system.sites) if (site.pulse > 0) site.pulse = Math.max(0, site.pulse - dt * 1.4);

    for (const rock of state.system.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      if (rock.x < 20 || rock.x > WORLD.width - 20) rock.vx *= -1;
      if (rock.y < 20 || rock.y > WORLD.height - 20) rock.vy *= -1;
      rock.x = Math.min(WORLD.width - 20, Math.max(20, rock.x));
      rock.y = Math.min(WORLD.height - 20, Math.max(20, rock.y));
    }

    if (harmless) {
      ship.angle += dt * 0.05;
      return events;
    }
    if (state.over) return events;

    // Steering: turn, thrust, brake, drag, then move.
    ship.angle += (control.turn || 0) * SHIP.turnRate * dt;
    ship.thrusting = Boolean(control.thrust) && ship.fuel > 0;
    if (ship.thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
    }
    if (control.brake) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0) {
        const cut = Math.min(speed, SHIP.brake * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
      }
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = Math.min(WORLD.width - SHIP.radius, Math.max(SHIP.radius, ship.x + ship.vx * dt));
    ship.y = Math.min(WORLD.height - SHIP.radius, Math.max(SHIP.radius, ship.y + ship.vy * dt));

    // Docking: slow near Hearthgate refuels the tanks.
    const stationDist = Math.hypot(state.system.station.x - ship.x, state.system.station.y - ship.y);
    const wasDocked = state.docked;
    state.docked = stationDist < DOCK.range && Math.hypot(ship.vx, ship.vy) < DOCK.slowSpeed;
    if (state.docked) {
      const before = ship.fuel;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + DOCK.refuelRate * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 8 * dt);
      if (!wasDocked && ship.fuel < 90 && state.elapsed - state.lastDockLogAt > 25) {
        state.lastDockLogAt = state.elapsed;
        log('Docked at Hearthgate — refuelling.');
        events |= EVENT_DOCK;
      }
      if (before < 50 && ship.fuel >= SHIP.fuelMax) log('Tanks full. The Veil is waiting.', true);
    }

    // Scan pulse: everything inside the ring is revealed at once.
    if (control.scan && state.scanCooldown <= 0 && ship.fuel >= SHIP.scanBurn) {
      ship.fuel -= SHIP.scanBurn;
      state.scanCooldown = SCAN.cooldown;
      state.pulses.push({ x: ship.x, y: ship.y, age: 0 });
      let found = 0;
      for (const site of state.system.sites) {
        const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
        if (dist < SCAN.radius + site.radius && !site.scanned) {
          site.scanned = true;
          site.pulse = 1;
          state.scannedCount += 1;
          found += 1;
          log(`Scanned ${site.name} — ${site.resource}, ${site.yield}u. ${site.blurb}`, true);
        }
      }
      if (found === 0) {
        state.flash = 'Scan found nothing in range — fly closer.';
        state.flashAge = 0;
      }
      events |= EVENT_SCAN;
    }

    // Sampling: only a scanned site, only from close in.
    if (control.sample && state.sampleCooldown <= 0) {
      state.sampleCooldown = SAMPLE.cooldown;
      const near = nearestSite((site) => site.scanned && !site.sampled);
      if (near && near.dist < SAMPLE.range + near.site.radius) {
        const site = near.site;
        site.sampled = true;
        state.sampledCount += 1;
        state.yieldTotal += site.yield;
        state.yieldByResource[site.resource] = (state.yieldByResource[site.resource] || 0) + site.yield;
        log(`Sampled ${site.name}: +${site.yield}u ${site.resource}.`, true);
        state.flash = '';
        state.flashAge = 99;
        events |= EVENT_SAMPLE;
        if (state.sampledCount >= state.system.sites.length) {
          log('Survey complete — every site in the Veil sampled.', true);
          return events | finish('Survey complete', true);
        }
      } else {
        const unscanned = nearestSite((site) => !site.scanned);
        state.flash = unscanned && Math.hypot(unscanned.site.x - ship.x, unscanned.site.y - ship.y) < SAMPLE.range + unscanned.site.radius
          ? 'Scan it first — press F.'
          : 'Nothing to sample here — fly to a scanned site.';
        state.flashAge = 0;
      }
    }

    // Asteroids: a hit costs hull and knocks the ship clear.
    if (ship.invulnerable <= 0) {
      for (const rock of state.system.asteroids) {
        const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
        if (dist < rock.radius + SHIP.radius) {
          ship.hull -= ASTEROID.hitDamage;
          ship.invulnerable = 1;
          const push = angleTo(rock.x, rock.y, ship.x, ship.y);
          ship.vx += Math.cos(push) * 140;
          ship.vy += Math.sin(push) * 140;
          log(`Hull strike — asteroid impact. Hull ${Math.max(0, Math.round(ship.hull))}%.`);
          events |= EVENT_HIT;
          if (ship.hull <= 0) {
            return events | finish('Hull lost to the rocks', false);
          }
          break;
        }
      }
    }

    if (ship.fuel <= 0 && !state.docked) {
      return events | finish('Stranded — tanks dry, far from Hearthgate', false);
    }
    if (state.elapsed >= EXPEDITION_SECONDS) {
      return events | finish('Survey window closed', false);
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestSite, angleTo, wrapAngle };
}
