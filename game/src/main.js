// main.js — STARFALL SURVEY: the game itself.
// State machine (title → play → win/lose), the fixed-step update, the render
// loop, and the deterministic ?shot= staging the screenshots are taken from.
// The ship flies with thrust and drift; the scan is the survey verb; fuel
// and the mission clock make every route a decision.

import {
  VIEW_W, VIEW_H, START_FUEL, START_TIME, SCAN_COOLDOWN,
  SCORE_TIME_BONUS, SCORE_FUEL_BONUS, MINE_RANGE, MINE_SPEED, MINE_MAX_SPEED,
  STATION, GAME_NAME,
} from './config.js';
import { buildWorld, allPlanets } from './map.js';
import { createShip, stepShip, shipSpeed, turnToward, angleTo } from './ship.js';
import { createInput, bindKeyboard, bindMouse, autopilotInput } from './input.js';
import { createLog, addLogEntry, showBanner, stepBanner } from './log.js';
import { fireScan, stepPulse } from './scan.js';
import { chartedPlanetCount } from './planets.js';
import { render, screenToWorld } from './render.js';
import {
  createAudio, ensureAudio, setThrust, toggleMute,
  sfxClick, sfxWin, sfxLose, sfxAlarm, sfxPing, sfxChart, sfxDiscovery,
} from './audio.js';
import { dist, clamp, wrapAngle } from './random.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // '1'..'4' — deterministic staged scenes
const AUTO = params.get('auto') === '1'; // autopilot flies (headless playtest)
const SEED = params.get('seed') || 'vireo-reach-1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

/** Build a fresh game state. */
function createGame() {
  const world = buildWorld(SEED);
  const state = {
    screen: 'title',
    paused: false,
    time: 0,
    timeLeft: START_TIME,
    fuel: START_FUEL,
    ore: 0,
    score: 0,
    systemsCharted: 0,
    discoveries: [],
    world,
    ship: createShip(world.station.x + 90, world.station.y),
    log: createLog(),
    banner: null,
    pulse: null,
    particles: [],
    scanCooldown: 0,
    scanButton: null,
    input: createInput(),
    audio: createAudio(),
    stats: { scans: 0, discoveries: 0, mined: 0, distance: 0 },
    mining: false,
    miningVeinOre: 0,
    miningRate: 0,
    planetCount: { charted: 0, total: 13 },
    best: loadBest(),
    loseReason: '',
    alarmT: 0,
    cam: { x: 0, y: 0 },
    won: false,
  };
  // Methods below use `this` so they keep working on whichever state object
  // they are attached to (resetGame copies them onto the live state).
  state.addLog = function (title, body) { addLogEntry(this.log, title, body); };
  state.showBanner = function (title, body, color) {
    this.banner = showBanner(title, body, color);
  };
  state.burst = function (x, y, color) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.9,
        maxLife: 0.9,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  };
  state.audio.ping = () => sfxPing(state.audio);
  state.audio.chart = () => sfxChart(state.audio);
  state.audio.discovery = () => sfxDiscovery(state.audio);
  return state;
}

/** Reset the state for a new run (keeps the best score). */
function resetGame(state) {
  const best = state.best;
  // The keyboard/mouse listeners close over the input object, and the audio
  // object may hold a live AudioContext — keep both objects across a reset.
  const input = state.input;
  const audio = state.audio;
  const fresh = createGame();
  fresh.best = best;
  // The methods use `this`, so copying them onto the live state is safe.
  Object.keys(fresh).forEach((k) => {
    state[k] = fresh[k];
  });
  state.input = input;
  state.audio = audio;
  input.left = input.right = input.thrust = input.brake = false;
  input.scanQueued = input.pauseQueued = input.muteQueued = input.startQueued = false;
  input.navTarget = null;
}

function loadBest() {
  try {
    return Number(window.localStorage.getItem('starfall-survey-best') || 0) || 0;
  } catch (err) {
    return 0;
  }
}

function saveBest(state) {
  if (state.score > state.best) state.best = Math.floor(state.score);
  try {
    window.localStorage.setItem('starfall-survey-best', String(state.best));
  } catch (err) {
    // Storage unavailable (sandboxed iframe) — best score just doesn't persist.
  }
}

/** Start a run from the title screen. */
function startGame(state) {
  resetGame(state);
  state.screen = 'play';
  ensureAudio(state.audio);
  sfxClick(state.audio);
  state.addLog('Kestrel away', 'Survey ship SS Kestrel has left Helios Gate. Good hunting.');
}

/** The survey is complete: all six systems charted. */
function winGame(state) {
  state.screen = 'win';
  state.won = true;
  state.banner = null; // never let a discovery banner collide with the end screen
  const timeBonus = Math.max(0, Math.ceil(state.timeLeft)) * SCORE_TIME_BONUS;
  const fuelBonus = Math.ceil(state.fuel) * SCORE_FUEL_BONUS;
  state.score += timeBonus + fuelBonus;
  state.addLog('SURVEY COMPLETE', `All six systems charted. Time bonus +${timeBonus}, fuel bonus +${fuelBonus}.`);
  saveBest(state);
  setThrust(state.audio, 0);
  sfxWin(state.audio);
}

/** The mission ends badly. */
function loseGame(state, reason) {
  state.screen = 'lose';
  state.loseReason = reason;
  state.banner = null; // never let a discovery banner collide with the end screen
  state.addLog('MISSION FAILED', reason);
  saveBest(state);
  setThrust(state.audio, 0);
  sfxLose(state.audio);
}

/** Steer toward a point with the same flags a player uses (nav-target assist). */
function steerTo(ship, target, stopDist) {
  const out = { left: false, right: false, thrust: false, brake: false };
  const d = dist(ship.x, ship.y, target.x, target.y);
  const speed = shipSpeed(ship);
  if (d <= stopDist && speed < 60) return out;
  const want = angleTo(ship, target.x, target.y);
  const diff = wrapAngle(want - ship.angle);
  const turn = turnToward(ship.angle, want, 0.08);
  if (turn < 0) out.left = true;
  if (turn > 0) out.right = true;
  if (d < stopDist + 80 && speed > 140) {
    out.brake = true;
  } else if (d > stopDist && Math.abs(diff) < 0.6) {
    out.thrust = true;
  }
  return out;
}

/** One tick of the playing state. `auto` drives the autopilot instead of the player. */
function updatePlay(state, dt, auto) {
  const input = state.input;
  state.time += dt;
  state.timeLeft -= dt;
  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  state.planetCount = chartedPlanetCount(state.world);

  // --- input: player, autopilot, or nav-target assist ---
  let flags = { left: false, right: false, thrust: false, brake: false };
  let wantScan = false;
  if (auto) {
    const ap = autopilotInput(state);
    flags = ap;
    wantScan = ap.scan;
  } else {
    flags.left = input.left;
    flags.right = input.right;
    flags.thrust = input.thrust;
    flags.brake = input.brake;
    wantScan = input.scanQueued;
    // Mouse nav-target assist: steer when the player isn't holding keys.
    if (input.navTarget && !input.left && !input.right && !input.thrust && !input.brake) {
      const assist = steerTo(state.ship, input.navTarget, 70);
      flags = assist;
      if (dist(state.ship.x, state.ship.y, input.navTarget.x, input.navTarget.y) < 80) {
        input.navTarget = null;
      }
    }
  }
  input.scanQueued = false;

  // --- fly ---
  const before = { x: state.ship.x, y: state.ship.y };
  const burned = stepShip(state.ship, flags, dt, state.fuel);
  state.fuel = Math.max(0, state.fuel - burned);
  state.stats.distance += dist(before.x, before.y, state.ship.x, state.ship.y);
  setThrust(state.audio, state.ship.thrusting ? 1 : 0);

  // Thrust exhaust particles.
  if (state.ship.thrusting) {
    const bx = state.ship.x - Math.cos(state.ship.angle) * 14;
    const by = state.ship.y - Math.sin(state.ship.angle) * 14;
    state.particles.push({
      x: bx, y: by,
      vx: -Math.cos(state.ship.angle) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(state.ship.angle) * 60 + (Math.random() - 0.5) * 30,
      life: 0.4, maxLife: 0.4, color: '#ffb35c', size: 2.5,
    });
  }

  // --- dock at Helios Gate to refuel ---
  const dockD = dist(state.ship.x, state.ship.y, state.world.station.x, state.world.station.y);
  if (dockD <= STATION.dockRange && shipSpeed(state.ship) < STATION.dockSpeed) {
    state.fuel = Math.min(100, state.fuel + 25 * dt);
  }

  // --- mining: slow and parked on a vein ---
  state.mining = false;
  for (const vein of state.world.veins) {
    if (vein.ore <= 0) continue;
    if (dist(state.ship.x, state.ship.y, vein.x, vein.y) <= MINE_RANGE && shipSpeed(state.ship) < MINE_MAX_SPEED) {
      const mined = Math.min(vein.ore, MINE_SPEED * dt);
      vein.ore -= mined;
      state.ore += mined;
      state.score += mined * 10;
      state.stats.mined += mined;
      state.mining = true;
      state.miningRate = MINE_SPEED;
      state.miningVeinOre = Math.ceil(vein.ore);
      if (Math.random() < dt * 6) {
        state.particles.push({
          x: state.ship.x + (Math.random() - 0.5) * 30,
          y: state.ship.y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
          life: 0.5, maxLife: 0.5, color: '#ffd27a', size: 2,
        });
      }
      break;
    }
  }

  // --- scan ---
  if (wantScan) fireScan(state);
  stepPulse(state, dt);
  state.banner = stepBanner(state.banner, dt);

  // --- particles ---
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // --- low fuel alarm ---
  if (state.fuel < 20 && state.fuel > 0) {
    state.alarmT -= dt;
    if (state.alarmT <= 0) {
      sfxAlarm(state.audio);
      state.alarmT = 2;
    }
  }

  // --- win / lose ---
  if (state.systemsCharted >= 6) {
    winGame(state);
    return;
  }
  if (state.timeLeft <= 0) {
    loseGame(state, 'The mission clock hit zero with systems still uncharted.');
    return;
  }
  if (state.fuel <= 0 && shipSpeed(state.ship) < 8) {
    loseGame(state, 'Out of fuel, adrift between the stars. The Kestrel never came home.');
  }
}

/** Advance the game one tick, whatever the screen. */
function update(state, dt, auto) {
  if (state.screen === 'title') {
    state.time += dt;
    return;
  }
  if (state.screen === 'win' || state.screen === 'lose') {
    state.time += dt;
    state.banner = stepBanner(state.banner, dt);
    return;
  }
  if (state.paused) return;
  updatePlay(state, dt, auto);
}

/** Run the simulation forward fast (no rendering) — used by ?shot= staging. */
function fastForward(state, maxSeconds, until) {
  const step = 1 / 60;
  let elapsed = 0;
  while (elapsed < maxSeconds) {
    update(state, step, true);
    elapsed += step;
    if (until && until(state)) break;
    if (state.screen !== 'play') break;
  }
  return elapsed;
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

const state = createGame();

bindKeyboard(state.input);
bindMouse(
  state.input,
  canvas,
  (sx, sy) => screenToWorld(state.cam, sx, sy),
  (sx, sy) => {
    // The SCAN button is a mouse control too.
    if (state.screen === 'play' && state.scanButton) {
      const b = state.scanButton;
      if (dist(sx, sy, b.x, b.y) <= b.r + 6) return true;
    }
    return false;
  },
);
canvas.addEventListener('click', () => {
  if (state.screen === 'title') state.input.startQueued = true;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Screen transitions from queued input.
  if (state.input.startQueued) {
    state.input.startQueued = false;
    if (state.screen === 'title' || state.screen === 'win' || state.screen === 'lose') {
      startGame(state);
    }
  }
  if (state.input.pauseQueued) {
    state.input.pauseQueued = false;
    if (state.screen === 'play') state.paused = !state.paused;
  }
  if (state.input.muteQueued) {
    state.input.muteQueued = false;
    ensureAudio(state.audio);
    toggleMute(state.audio);
  }

  update(state, dt, AUTO);
  render(ctx, state);
  if (!window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// --- deterministic ?shot= staging: build a scene, then render it ---
function stageShot() {
  if (!SHOT) return;
  if (SHOT === '1') {
    // Title screen over the Reach, ship parked at Helios Gate.
    state.time = 6;
    return;
  }
  startGame(state);
  if (SHOT === '2') {
    // Mid-flight: 26 seconds of autopilot, then a scan pulse mid-bloom.
    fastForward(state, 26);
    state.pulse = { r: 240, max: 460, t: 0.45, dur: 1.1 };
    state.scanCooldown = 1.2;
    return;
  }
  if (SHOT === '3') {
    // The discovery moment: fly until something is found, then hold the banner.
    fastForward(state, 90, (s) => s.discoveries.length > 0);
    const found = state.discoveries[state.discoveries.length - 1];
    if (found) {
      state.banner = showBanner(`DISCOVERED: ${found}`, 'A find that changes the route. Logged.', '#8affd1');
      state.banner.t = 0.4;
      state.pulse = { r: 300, max: 460, t: 0.6, dur: 1.1 };
    }
    return;
  }
  if (SHOT === '4') {
    // The win screen: fly the whole survey, or chart what is left.
    fastForward(state, 400, (s) => s.screen === 'win');
    if (state.screen !== 'win') {
      for (const sys of state.world.systems) {
        if (!sys.charted) {
          sys.charted = true;
          state.systemsCharted += 1;
        }
      }
      state.score += 400;
      winGame(state);
    }
  }
}

stageShot();
requestAnimationFrame(frame);

// Exposed for the headless playtest and the screenshot scripts.
window.__game = state;
window.__shotReady = !!SHOT;
