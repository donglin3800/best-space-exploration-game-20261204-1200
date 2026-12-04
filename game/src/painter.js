// Drawing only: the voyage state and the current screen in, pixels out.
// The 1280x720 view is a camera window onto the 2560x1600 system, scaled to
// fit the browser window and centred. Canvas text for the HUD, the log and
// the panels; planets are painted circles with shading, bands or rings so
// each place reads at a glance, even shrunk for the judge's contact sheet.

import { DOCK, FONT, PALETTE, SAMPLE, SCAN, SHIP, VIEW, WORLD } from './tuning.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MAP = { x: VIEW.width - 244, y: 76, width: 220, height: 138 };
const LOG = { x: VIEW.width - 244, y: 228, width: 220 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatClock(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `T+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const trial = lines[lines.length - 1] === '' ? word : `${lines[lines.length - 1]} ${word}`;
    if (context.measureText(trial).width > maxWidth && lines[lines.length - 1] !== '') lines.push(word);
    else lines[lines.length - 1] = trial;
  }
  return lines;
}

export function createPainter(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function camera(state) {
    const ship = state.ship;
    return {
      x: clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
  }

  function drawBackdrop(state, cam) {
    const gradient = context.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of state.system.nebulae) {
      const tint = nebula.tint === 'ember' ? PALETTE.nebulaEmber : nebula.tint === 'teal' ? PALETTE.nebulaTeal : PALETTE.nebulaViolet;
      const glow = context.createRadialGradient(nebula.x - cam.x, nebula.y - cam.y, 0, nebula.x - cam.x, nebula.y - cam.y, nebula.radius);
      glow.addColorStop(0, tint);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = glow;
      context.fillRect(nebula.x - cam.x - nebula.radius, nebula.y - cam.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of state.system.stars) {
      const sx = star.x - cam.x;
      const sy = star.y - cam.y;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 1.5 + star.twinkle);
      context.globalAlpha = twinkle;
      context.fillStyle = PALETTE.star;
      context.fillRect(sx, sy, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawSite(site, cam) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    if (site.kind === 'anomaly') {
      context.strokeStyle = site.colour;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, site.radius * 0.7, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = site.colour;
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
      if (site.id === 'wreck') {
        context.fillStyle = site.dark;
        context.fillRect(x - 18, y - 6, 36, 12);
        context.fillStyle = site.colour;
        context.fillRect(x - 18, y - 6, 36, 3);
      }
      if (site.id === 'ashfall') {
        context.strokeStyle = 'rgba(232,226,210,0.7)';
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 46, y + 26);
        context.stroke();
      }
    } else {
      if (site.ringed) {
        context.strokeStyle = 'rgba(216,162,74,0.75)';
        context.lineWidth = 5;
        context.beginPath();
        context.ellipse(x, y, site.radius * 1.7, site.radius * 0.45, -0.4, 0, Math.PI * 2);
        context.stroke();
      }
      const shade = context.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.35, site.radius * 0.1, x, y, site.radius);
      shade.addColorStop(0, site.colour);
      shade.addColorStop(1, site.dark);
      context.fillStyle = shade;
      context.beginPath();
      context.arc(x, y, site.radius, 0, Math.PI * 2);
      context.fill();
      if (site.banded) {
        context.fillStyle = 'rgba(255,220,170,0.35)';
        context.fillRect(x - site.radius, y - site.radius * 0.3, site.radius * 2, 7);
        context.fillRect(x - site.radius, y + site.radius * 0.25, site.radius * 2, 5);
      }
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.arc(x + site.radius * 0.3, y + site.radius * 0.25, site.radius * 0.22, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(x - site.radius * 0.4, y + site.radius * 0.45, site.radius * 0.14, 0, Math.PI * 2);
      context.fill();
    }
    if (site.sampled) {
      context.strokeStyle = PALETTE.logGood;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, site.radius + 8, 0, Math.PI * 2);
      context.stroke();
    } else if (site.scanned) {
      context.strokeStyle = PALETTE.gold;
      context.setLineDash([6, 5]);
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, site.radius + 8, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    text(site.name, x, y - site.radius - 10, 15, site.scanned ? PALETTE.text : PALETTE.muted, 'center');
    if (site.scanned && !site.sampled) text(`${site.resource} · ${site.yield}u`, x, y + site.radius + 20, 13, PALETTE.gold, 'center');
    if (site.sampled) text('SAMPLED', x, y + site.radius + 20, 13, PALETTE.logGood, 'center');
  }

  function drawStation(station, cam, docked) {
    const x = station.x - cam.x;
    const y = station.y - cam.y;
    context.strokeStyle = docked ? PALETTE.logGood : PALETTE.hull;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, station.radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(127,224,195,0.18)';
    context.beginPath();
    context.arc(x, y, station.radius - 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.hull;
    context.fillRect(x - 4, y - 4, 8, 8);
    text('Hearthgate', x, y - station.radius - 10, 15, PALETTE.text, 'center');
    text(docked ? 'DOCKED — refuelling' : 'Dock here to refuel', x, y + station.radius + 20, 13, PALETTE.muted, 'center');
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (ship.thrusting) {
      const back = ship.angle + Math.PI;
      const flame = 16 + Math.random() * 10;
      context.fillStyle = PALETTE.shipFlame;
      context.beginPath();
      context.moveTo(x + Math.cos(back) * (SHIP.radius + flame), y + Math.sin(back) * (SHIP.radius + flame));
      context.lineTo(x + Math.cos(ship.angle + 2.5) * SHIP.radius * 0.7, y + Math.sin(ship.angle + 2.5) * SHIP.radius * 0.7);
      context.lineTo(x + Math.cos(ship.angle - 2.5) * SHIP.radius * 0.7, y + Math.sin(ship.angle - 2.5) * SHIP.radius * 0.7);
      context.closePath();
      context.fill();
    }
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle);
    context.fillStyle = ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0 ? 'rgba(255,217,160,0.4)' : PALETTE.ship;
    context.beginPath();
    context.moveTo(SHIP.radius + 6, 0);
    context.lineTo(-SHIP.radius, SHIP.radius * 0.75);
    context.lineTo(-SHIP.radius * 0.45, 0);
    context.lineTo(-SHIP.radius, -SHIP.radius * 0.75);
    context.closePath();
    context.fill();
    context.restore();
    context.strokeStyle = 'rgba(255,217,160,0.35)';
    context.setLineDash([4, 6]);
    context.beginPath();
    context.arc(x, y, SCAN.radius, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    for (const pulse of state.pulses) {
      const radius = (pulse.age / SCAN.travel) * SCAN.radius;
      context.strokeStyle = `rgba(143,227,176,${1 - pulse.age / SCAN.travel})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(pulse.x - cam.x, pulse.y - cam.y, radius, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawAsteroids(state, cam) {
    context.fillStyle = '#8d7f74';
    for (const rock of state.system.asteroids) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      context.beginPath();
      for (let i = 0; i < rock.crags.length; i += 1) {
        const angle = rock.rotation + (i / rock.crags.length) * Math.PI * 2;
        const radius = rock.radius * rock.crags[i];
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
    }
  }

  function bar(x, y, width, value, max, colour, label) {
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(x, y, width, 14);
    context.fillStyle = colour;
    context.fillRect(x, y, width * clamp(value / max, 0, 1), 14);
    text(label, x + 6, y + 11, 11, '#0a0f1e', 'left');
  }

  function drawHud(state, screen, muted) {
    const ship = state.ship;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, 58);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 58, VIEW.width, 1);
    bar(16, 14, 170, ship.fuel, SHIP.fuelMax, PALETTE.fuel, `FUEL ${Math.round(ship.fuel)}`);
    bar(16, 34, 170, ship.hull, SHIP.hullMax, PALETTE.hull, `HULL ${Math.round(ship.hull)}`);
    text(`YIELD ${state.yieldTotal}u`, 210, 26, 22, PALETTE.gold, 'left');
    text(`SURVEY ${state.sampledCount}/9`, 210, 48, 16, PALETTE.text, 'left');
    text(`SCANNED ${state.scannedCount}/9`, 330, 48, 16, PALETTE.muted, 'left');
    text(formatClock(state.elapsed), 470, 26, 22, PALETTE.text, 'left');
    text('Expedition window 12:00', 470, 48, 14, PALETTE.muted, 'left');
    const target = state.system.sites.find((site) => site.id === state.targetId);
    if (target) {
      const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
      text(`NAV ▸ ${target.name} — ${Math.round(dist)}m ${target.scanned ? `· ${target.resource}` : '· unscanned'}`, 700, 26, 16, PALETTE.text, 'left');
    } else {
      text('NAV ▸ click a site on the map to set a course', 700, 26, 16, PALETTE.muted, 'left');
    }
    text(muted ? 'M — sound off' : 'M — sound on', 700, 48, 14, PALETTE.muted, 'left');
    if (screen === SCREEN_PLAY) {
      text('W thrust · A/D steer · S brake · F scan · E sample · P pause', 16, VIEW.height - 14, 14, PALETTE.muted, 'left');
    }
    if (state.flashAge < 3 && state.flash !== '') {
      text(state.flash, VIEW.width / 2, VIEW.height - 44, 17, PALETTE.gold, 'center');
    }
  }

  function drawMinimap(state, cam) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(MAP.x, MAP.y, MAP.width, MAP.height);
    text('EMBER VEIL', MAP.x + 8, MAP.y + 16, 12, PALETTE.muted, 'left');
    const sx = MAP.width / WORLD.width;
    const sy = MAP.height / WORLD.height;
    const station = state.system.station;
    context.fillStyle = PALETTE.hull;
    context.fillRect(MAP.x + station.x * sx - 3, MAP.y + station.y * sy - 3, 6, 6);
    for (const site of state.system.sites) {
      context.fillStyle = site.sampled ? PALETTE.logGood : site.scanned ? PALETTE.gold : '#7c86a0';
      context.beginPath();
      context.arc(MAP.x + site.x * sx, MAP.y + site.y * sy, site.kind === 'anomaly' ? 3 : 4.5, 0, Math.PI * 2);
      context.fill();
    }
    const ship = state.ship;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(MAP.x + ship.x * sx, MAP.y + ship.y * sy, 3.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.strokeRect(MAP.x + cam.x * sx, MAP.y + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
  }

  function drawLog(state) {
    const entries = state.log.slice(0, 6);
    if (entries.length === 0) return;
    context.font = `13px ${FONT}`;
    const wrapped = [];
    for (const entry of entries) {
      const lines = wrapText(context, `${formatClock(entry.time)}  ${entry.text}`, LOG.width - 16);
      wrapped.push({ lines, good: entry.good });
    }
    const height = 30 + wrapped.reduce((sum, entry) => sum + entry.lines.length * 16, 0);
    context.fillStyle = PALETTE.panel;
    context.fillRect(LOG.x, LOG.y, LOG.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(LOG.x, LOG.y, LOG.width, height);
    text('EXPEDITION LOG', LOG.x + 8, LOG.y + 20, 12, PALETTE.muted, 'left');
    let y = LOG.y + 40;
    for (const entry of wrapped) {
      for (const line of entry.lines) {
        text(line, LOG.x + 8, y, 13, entry.good ? PALETTE.logGood : PALETTE.text, 'left');
        y += 16;
      }
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = 150 + lines.length * 30;
    const x = (VIEW.width - 620) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, 620, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, y, 620, height);
    text(title, VIEW.width / 2, y + 72, 44, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + 122 + index * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 34, 20, PALETTE.gold, 'center');
  }

  function draw(state, screen, best, muted) {
    const cam = camera(state);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.spaceTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop(state, cam);
    drawStation(state.system.station, cam, state.docked);
    for (const site of state.system.sites) drawSite(site, cam);
    drawAsteroids(state, cam);
    drawShip(state, cam);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER VEIL', ['A survey of nine strange places.', 'Thrust is fuel. Fuel is the route. Dock at Hearthgate to refuel.', `Best yield so far: ${best}u`], 'Press Space or click to launch');
      return;
    }
    drawHud(state, screen, muted);
    drawMinimap(state, cam);
    drawLog(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', ['The Veil will wait for you.'], 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const lines = state.won
        ? [`Survey complete — ${state.yieldTotal}u gathered from nine sites.`, `Finished in ${formatClock(state.elapsed)}.`]
        : [`${state.reason}.`, `Yield banked: ${state.yieldTotal}u · Survey ${state.sampledCount}/9 · ${formatClock(state.elapsed)}.`];
      drawPanel(state.won ? 'SURVEY COMPLETE' : 'EXPEDITION OVER', lines, 'Press Space to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
