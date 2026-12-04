// Boot and the one loop: input is read every frame, the voyage advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// painter draws what is there. The game moves between four screens: title,
// play, paused and over. Clicking a site on the map sets it as the nav
// target; the ship itself is still flown by hand.
//
// ?seed=N fixes the system's yields and asteroids. ?shot=start|cruise|scan|
// complete (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP, VIEW, WORLD } from './tuning.js';
import { createSeeded } from './seeded.js';
import { createVoyage, EVENT_HIT, EVENT_OVER, EVENT_SAMPLE, EVENT_SCAN, EVENT_WIN } from './voyage.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SAMPLE, ACTION_SCAN, createPilot } from './pilot.js';
import { createPainter, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './painter.js';
import { stageShot } from './staging.js';
import { createSound } from './sound.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const voyage = createVoyage(createSeeded(seed));
const painter = createPainter(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function cameraFor(state) {
  const ship = state.ship;
  return {
    x: Math.min(WORLD.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2)),
    y: Math.min(WORLD.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2)),
  };
}

function runShot(name) {
  const scene = stageShot(name, voyage);
  let painted = 0;
  function paint() {
    painter.draw(voyage.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const pilot = createPilot(canvas, (viewX, viewY) => {
    const view = painter.view;
    const worldX = (viewX - view.x) / view.scale + cameraFor(voyage.state).x;
    const worldY = (viewY - view.y) / view.scale + cameraFor(voyage.state).y;
    let picked = null;
    let pickedDist = 90;
    for (const site of voyage.state.system.sites) {
      const dist = Math.hypot(site.x - worldX, site.y - worldY);
      if (dist < pickedDist) { pickedDist = dist; picked = site; }
    }
    voyage.state.targetId = picked === null ? null : picked.id;
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // One-shot presses live here between frames: handleActions takes the
  // screen presses (confirm, pause, mute) and step() takes scan/sample on
  // its first fixed step, so a press is never eaten by the wrong reader.
  let pending = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    voyage.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Fly to a site, scan it with F, sample it with E.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (voyage.state.yieldTotal > best) {
      best = voyage.state.yieldTotal;
      saveBest(best);
    }
    announce(voyage.state.won ? `Survey complete. Yield ${voyage.state.yieldTotal}.` : `${voyage.state.reason}. Yield ${voyage.state.yieldTotal}.`);
  }

  function handleActions() {
    const actions = pending;
    pending &= ~(ACTION_CONFIRM | ACTION_PAUSE | ACTION_MUTE);
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SCAN) sound.scan();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      voyage.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, sample: false }, true);
      return;
    }
    const actions = pending;
    pending &= ~(ACTION_SCAN | ACTION_SAMPLE);
    const control = {
      turn: pilot.turn(),
      thrust: pilot.thrusting(),
      brake: pilot.braking(),
      scan: Boolean(actions & ACTION_SCAN),
      sample: Boolean(actions & ACTION_SAMPLE),
    };
    const events = voyage.step(STEP, control, false);
    if (events & EVENT_SAMPLE) sound.sample();
    if (events & EVENT_HIT) sound.hit();
    if (events & EVENT_WIN) sound.win();
    if (events & EVENT_OVER) {
      if (!voyage.state.won) sound.over();
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    pending |= pilot.takeActions();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    painter.draw(voyage.state, screen, best, sound.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Veil Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
