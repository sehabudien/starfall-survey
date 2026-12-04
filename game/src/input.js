// input.js — keyboard, mouse, and the autopilot.
// The player flies with arrows/WASD, scans with E or Space, brakes with S,
// pauses with P and mutes with M. The mouse sets a nav target (click empty
// space) or scans (click the SCAN button). The autopilot is the same input
// interface driven by code — it is what the ?shot= renders and the headless
// playtest use, and it steers like a careful pilot: nearest uncharted system
// first, home when the tank runs low.

import { CHART_RANGE, MINE_RANGE, MINE_MAX_SPEED } from './config.js';
import { turnToward, angleTo, shipSpeed } from './ship.js';
import { dist, clamp, wrapAngle } from './random.js';

/** A fresh input state. */
export function createInput() {
  return {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    scanQueued: false,
    pauseQueued: false,
    muteQueued: false,
    startQueued: false,
    navTarget: null, // {x, y} set by clicking empty space
    mouse: { x: 0, y: 0 },
  };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'thrust',
  KeyW: 'thrust',
  ArrowDown: 'brake',
  KeyS: 'brake',
};

/** Wire keyboard listeners onto the window. Returns a cleanup function. */
export function bindKeyboard(input, onAction) {
  function down(e) {
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyE' || e.code === 'Space') {
      input.scanQueued = true;
      e.preventDefault();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      input.pauseQueued = true;
    } else if (e.code === 'KeyM') {
      input.muteQueued = true;
    } else if (e.code === 'Enter') {
      input.startQueued = true;
    }
  }
  function up(e) {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  }
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

/** Wire mouse listeners onto the canvas. Click = nav target; the SCAN button scans. */
export function bindMouse(input, canvas, toWorld, onScanButton) {
  function click(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.x = x;
    input.mouse.y = y;
    if (onScanButton && onScanButton(x, y)) {
      input.scanQueued = true;
      return;
    }
    const world = toWorld(x, y);
    if (world) input.navTarget = world;
  }
  canvas.addEventListener('click', click);
  return () => canvas.removeEventListener('click', click);
}

/**
 * The autopilot: drives the ship through the same input flags a player uses.
 * Priority: mine a vein we are parked on; head for the nearest uncharted
 * system; detour home when fuel is low; scan whenever something is in range.
 * Returns the input flags to apply this tick.
 */
export function autopilotInput(state) {
  const ship = state.ship;
  const out = { left: false, right: false, thrust: false, brake: false, scan: false };
  const speed = shipSpeed(ship);

  // Mining: if we are slow and sitting on ore, stay put and let it load.
  const vein = nearestVeinInRange(state);
  if (vein && speed < MINE_MAX_SPEED) {
    out.brake = speed > 40;
    return out;
  }

  // Pick a destination.
  let target = null;
  const uncharted = state.world.systems.filter((s) => !s.charted);
  if (state.fuel < 32 && uncharted.length > 0) {
    // Low tank: home first, unless a system is closer than home.
    const homeD = dist(ship.x, ship.y, state.world.station.x, state.world.station.y);
    const near = nearestSystem(state, uncharted);
    const sysD = near ? dist(ship.x, ship.y, near.x, near.y) : Infinity;
    target = homeD <= sysD ? { x: state.world.station.x, y: state.world.station.y, stop: 90 } : near;
  } else if (uncharted.length > 0) {
    target = nearestSystem(state, uncharted);
  } else {
    // Everything charted: drift home and wait for the win screen.
    target = { x: state.world.station.x, y: state.world.station.y, stop: 120 };
  }
  if (!target) return out;

  const d = dist(ship.x, ship.y, target.x, target.y);
  const stop = target.stop || CHART_RANGE * 0.75;
  const want = angleTo(ship, target.x, target.y);
  const diff = wrapAngle(want - ship.angle);
  const turn = turnToward(ship.angle, want, 0.08);
  if (turn < 0) out.left = true;
  if (turn > 0) out.right = true;

  // Slow down as we arrive; burn only when roughly facing the target.
  if (d < stop + 60 && speed > 130) {
    out.brake = true;
  } else if (d > stop && Math.abs(diff) < 0.6) {
    out.thrust = true;
  }

  // Scan when a star, a site or a planet is in reach.
  if (state.scanCooldown <= 0 && state.fuel > 4) {
    const nearStar = uncharted.some((s) => dist(ship.x, ship.y, s.x, s.y) <= CHART_RANGE);
    const nearSite = state.world.systems.some((s) =>
      s.sites.some((site) => !site.found && dist(ship.x, ship.y, site.x, site.y) <= 430),
    );
    if (nearStar || nearSite) out.scan = true;
  }
  return out;
}

function nearestSystem(state, systems) {
  let best = null;
  let bestD = Infinity;
  for (const s of systems) {
    const d = dist(state.ship.x, state.ship.y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function nearestVeinInRange(state) {
  for (const vein of state.world.veins) {
    if (vein.ore <= 0) continue;
    if (dist(state.ship.x, state.ship.y, vein.x, vein.y) <= MINE_RANGE) return vein;
  }
  return null;
}

export { clamp };
