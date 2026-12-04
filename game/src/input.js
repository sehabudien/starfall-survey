// Hands on the controls: keyboard thrust/turn/brake, mouse hold-to-fly toward
// the cursor, and an autopilot that flies the whole survey by itself — charting,
// detouring to discoveries, mining, docking to sell and refuel, buying
// upgrades — so the game can be verified end to end and watched like a film.

import { dist, angleDelta, clamp } from './random.js';
import { nearestUnchartedSystem } from './planets.js';
import { nearestRevealedSite } from './scan.js';
import { nearestStation, canDock } from './trade.js';
import { scanRadius, shipSpeed } from './ship.js';

export function attachInput(canvas, G) {
  const input = { keys: new Set(), mouseX: 640, mouseY: 360, mouseDown: false, clicked: null };
  G.input = input;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    input.keys.add(e.code);
    G.pressed.push(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    input.mouseDown = true;
    input.clicked = { x: input.mouseX, y: input.mouseY };
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return input;
}

// Keyboard + mouse folded into one control state for ship.js.
export function humanControl(G) {
  const keys = G.input.keys;
  const ctl = { turn: 0, thrust: false, brake: false, aimAngle: null };
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ctl.turn -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ctl.turn += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ctl.thrust = true;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ctl.brake = true;
  if (G.input.mouseDown && !G.ship.docked) {
    const wx = G.camera.x + (G.input.mouseX - 640);
    const wy = G.camera.y + (G.input.mouseY - 360);
    ctl.aimAngle = Math.atan2(wy - G.ship.y, wx - G.ship.x);
    ctl.thrust = true;
    ctl.turn = 0;
  }
  return ctl;
}

// ---- Autopilot -------------------------------------------------------------
// Returns {ctl, wantScan, wantDock, tradeId} each step; main.js executes the
// intents. The bot is a competent surveyor, not a perfect one: it brakes late,
// detours for signals, and always keeps a station within reach of its tanks.

export function newAutopilot() {
  return { tradeTimer: 0, scanTimer: 0, minedThisRun: false, dockTrips: 0, goalName: '' };
}

export function autopilotControl(G, dt) {
  const ship = G.ship;
  const auto = G.auto;
  const intent = { ctl: { turn: 0, thrust: false, brake: false, aimAngle: null }, wantScan: false, wantDock: false, tradeId: null };
  auto.scanTimer -= dt;

  if (ship.docked) {
    auto.tradeTimer -= dt;
    if (auto.tradeTimer > 0) return intent;
    auto.tradeTimer = 0.4;
    intent.tradeId = nextTradeStep(G);
    return intent;
  }

  const goal = chooseGoal(G);
  auto.goalName = goal.label;
  intent.ctl = steerToward(G, goal.x, goal.y, goal.stopAt);

  // Scan whenever it would answer something, and periodically while travelling.
  const radius = scanRadius(ship);
  const starNear = G.world.systems.some((s) => !s.charted && dist(ship.x, ship.y, s.x, s.y) < radius * 0.96);
  const siteNear = G.world.sites.some((s) => !s.revealed && !s.found && dist(ship.x, ship.y, s.x, s.y) < radius * 0.92);
  if (G.scanCooldown <= 0 && (starNear || siteNear || auto.scanTimer <= 0)) {
    intent.wantScan = true;
    auto.scanTimer = 2.6;
  }

  if (goal.dock && canDock(G)) intent.wantDock = true;
  return intent;
}

function chooseGoal(G) {
  const ship = G.ship;
  const { station, distance: stationDist } = nearestStation(G);

  if (ship.survivorsAboard) {
    return { x: station.x, y: station.y, stopAt: 40, dock: true, label: 'deliver survivors' };
  }

  // First run of the day: fill the hold once, so the market matters.
  if (!G.auto.minedThisRun && ship.ore < ship.cargoCap) {
    const field = nearestOreField(G);
    if (field && dist(ship.x, ship.y, field.x, field.y) < 1500) {
      if (ship.ore >= ship.cargoCap) G.auto.minedThisRun = true;
      return { x: field.x, y: field.y, stopAt: 30, dock: false, label: 'mine ore' };
    }
  }
  if (ship.ore >= ship.cargoCap) G.auto.minedThisRun = true;

  const sys = nearestUnchartedSystem(G.world, ship);
  const sysDist = sys ? dist(ship.x, ship.y, sys.x, sys.y) : Infinity;

  // Low tanks or a full hold with a dock nearby: go trade.
  const wantTrade = ship.fuel < 40 || (ship.ore >= ship.cargoCap && stationDist < 900);
  if (wantTrade && stationDist < sysDist + 700) {
    return { x: station.x, y: station.y, stopAt: 40, dock: true, label: 'dock at ' + station.name };
  }

  // A resolved signal nearby is worth the detour.
  const site = nearestRevealedSite(G);
  if (site && dist(ship.x, ship.y, site.x, site.y) < 1050 && ship.fuel > 30) {
    return { x: site.x, y: site.y, stopAt: 26, dock: false, label: 'investigate ' + site.name };
  }

  if (sys) {
    return { x: sys.x, y: sys.y, stopAt: scanRadius(ship) * 0.5, dock: false, label: 'chart ' + sys.name };
  }
  return { x: station.x, y: station.y, stopAt: 40, dock: true, label: 'survey complete' };
}

function nearestOreField(G) {
  let best = null;
  let bestD = Infinity;
  for (const f of G.world.oreFields) {
    const d = dist(G.ship.x, G.ship.y, f.x, f.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

// Velocity-matching steering: aim where we want to go, burn while the heading
// and the velocity error agree, brake when arriving too hot.
function steerToward(G, tx, ty, stopAt) {
  const ship = G.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  const ctl = { turn: 0, thrust: false, brake: false, aimAngle: null };
  if (d < stopAt && shipSpeed(ship) < 42) {
    ctl.brake = shipSpeed(ship) > 8;
    return ctl;
  }
  const cruise = 252;
  const wantSpeed = clamp((d - stopAt) * 0.85, 26, cruise);
  const wantVx = (dx / (d || 1)) * wantSpeed;
  const wantVy = (dy / (d || 1)) * wantSpeed;
  const errX = wantVx - ship.vx;
  const errY = wantVy - ship.vy;
  const err = Math.hypot(errX, errY);
  ctl.aimAngle = Math.atan2(errY, errX);
  const heading = Math.abs(angleDelta(ship.angle, ctl.aimAngle));
  if (err > 24 && heading < 0.75 && ship.fuel > 0) ctl.thrust = true;
  if (d < stopAt + 130 && shipSpeed(ship) > wantSpeed + 55) ctl.brake = true;
  return ctl;
}

// One market action at a time while docked, in the order a surveyor would:
// sell, refuel, repair, upgrade (tank, scanner, drive), then undock.
function nextTradeStep(G) {
  const ship = G.ship;
  const st = ship.docked;
  if (ship.ore > 0) return 'sell';
  if (ship.fuel < ship.fuelCap - 1 && ship.credits >= Math.floor(ship.fuelCap - ship.fuel) * st.fuelPrice) return 'fuel';
  if (ship.hull < 62 && ship.credits >= Math.floor(ship.hullCap - ship.hull) * st.repairPrice) return 'repair';
  for (const id of ['scanner', 'tank', 'drive']) {
    const prices = { tank: [120, 260], scanner: [100, 230], drive: [140, 300] };
    const tier = ship.upgrades[id];
    if (tier < 2 && ship.credits >= prices[id][tier] + 30) return 'up-' + id;
  }
  return 'undock';
}
