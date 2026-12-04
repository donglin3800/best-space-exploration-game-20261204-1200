// The screenshot scenes behind ?shot=start|cruise|scan|complete. Each one
// plays the real rules forward from a fresh voyage, steered by a simple
// autopilot — turn toward the target, thrust when lined up, brake when close,
// scan in range, sample when close, refuel at Hearthgate when the tanks run
// low — so every frame is what a real game looks like and the same seed
// always gives the same frame.

import { STEP } from './tuning.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './painter.js';

const START_SECONDS = 8;
const CRUISE_SECONDS = 20;
const SCAN_SECONDS = 80;
const COMPLETE_SECONDS = 900;

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

/** Steer toward (tx, ty): turn, thrust when lined up, brake when too fast. */
function steerTo(voyage, tx, ty) {
  const ship = voyage.state.ship;
  const desired = Math.atan2(ty - ship.y, tx - ship.x);
  const diff = wrapAngle(desired - ship.angle);
  const dist = Math.hypot(tx - ship.x, ty - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wantSpeed = Math.min(260, Math.max(0, dist * 0.4));
  const control = { turn: 0, thrust: false, brake: false, scan: false, sample: false };
  if (Math.abs(diff) > 0.08) control.turn = diff > 0 ? 1 : -1;
  if (speed > wantSpeed) control.brake = true;
  else if (Math.abs(diff) < 0.6) control.thrust = true;
  // Nudge away from a rock dead ahead.
  for (const rock of voyage.state.system.asteroids) {
    const rockDist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (rockDist < 230) {
      const rockAngle = Math.atan2(rock.y - ship.y, rock.x - ship.x);
      if (Math.abs(wrapAngle(rockAngle - ship.angle)) < 1.0) {
        control.turn = wrapAngle(rockAngle - ship.angle) > 0 ? -1 : 1;
        control.thrust = false;
        control.brake = rockDist < 110;
      }
    }
  }
  return control;
}

function nearestUnsampled(voyage) {
  return voyage.nearestSite((site) => !site.sampled);
}

function flySurvey(voyage, limitSeconds, stopWhen) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (voyage.state.over) break;
    if (stopWhen && stopWhen(voyage.state)) break;
    const ship = voyage.state.ship;
    const station = voyage.state.system.station;
    const stationDist = Math.hypot(station.x - ship.x, station.y - ship.y);
    let control;
    if (ship.fuel < 35 && stationDist > 90) {
      control = steerTo(voyage, station.x, station.y);
    } else if (ship.fuel < 35 && stationDist <= 90) {
      control = { turn: 0, thrust: false, brake: true, scan: false, sample: false };
    } else {
      const near = nearestUnsampled(voyage);
      if (near === null) break;
      const site = near.site;
      control = steerTo(voyage, site.x, site.y);
      if (near.dist < 460) control.scan = true;
      if (near.dist < 130) control.sample = true;
    }
    voyage.step(STEP, control, false);
  }
}

export function stageShot(name, voyage) {
  voyage.reset();
  if (name === 'cruise') {
    const target = voyage.nearestSite((site) => site.id === 'cinder');
    // Stop off beside Cinder, not on top of it, so the frame shows the
    // ship, the planet and the space between them.
    const stopX = target.site.x - 260;
    const stopY = target.site.y - 130;
    for (let index = 0; index < CRUISE_SECONDS / STEP; index += 1) {
      voyage.step(STEP, steerTo(voyage, stopX, stopY), false);
      if (voyage.state.over) break;
    }
    return { screen: voyage.state.over ? SCREEN_OVER : SCREEN_PLAY, best: voyage.state.yieldTotal };
  }
  if (name === 'scan') {
    // Stop right after the third sample, so the frame shows a fresh
    // discovery in the log with the ship still beside the site.
    flySurvey(voyage, SCAN_SECONDS, (state) => state.sampledCount >= 3);
    return { screen: voyage.state.over ? SCREEN_OVER : SCREEN_PLAY, best: voyage.state.yieldTotal };
  }
  if (name === 'complete') {
    flySurvey(voyage, COMPLETE_SECONDS);
    return { screen: SCREEN_OVER, best: voyage.state.yieldTotal };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    voyage.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, sample: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
