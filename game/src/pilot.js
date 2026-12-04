// Keyboard and pointer input. Held keys steer and thrust; one-shot presses
// (confirm, scan, sample, pause, mute) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.
// Clicking a site on the map sets it as the navigation target instead.

export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_SAMPLE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;

const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const SCAN = new Set(['KeyF']);
const SAMPLE = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createPilot(target, onPickSite) {
  let left = false;
  let right = false;
  let thrust = false;
  let brake = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (TURN_LEFT.has(event.code)) left = true;
    else if (TURN_RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (SCAN.has(event.code)) { if (!event.repeat) actions |= ACTION_SCAN; }
    else if (SAMPLE.has(event.code)) { if (!event.repeat) actions |= ACTION_SAMPLE; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(event.code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (TURN_LEFT.has(event.code)) left = false;
    else if (TURN_RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
  });
  window.addEventListener('blur', () => {
    left = false; right = false; thrust = false; brake = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    if (onPickSite) onPickSite(event.clientX - rect.left, event.clientY - rect.top);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1 for port, 1 for starboard, 0 for neither or both. */
    turn() { return (right ? 1 : 0) - (left ? 1 : 0); },
    thrusting() { return thrust; },
    braking() { return brake; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
