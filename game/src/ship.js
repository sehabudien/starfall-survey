// The SS Kestrel herself: thrust, drift, brake, and the fuel gauge that makes
// every burn a decision. Upgrades bend these numbers; the physics stays honest.

import { WORLD, SHIP, ECONOMY, SCAN } from './config.js';
import { clamp } from './random.js';

export function newShip() {
  return {
    x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0,
    angle: SHIP.startAngle,
    fuel: ECONOMY.startFuel, fuelCap: ECONOMY.startFuel,
    hull: ECONOMY.startHull, hullCap: ECONOMY.startHull,
    ore: 0, cargoCap: ECONOMY.cargoCap,
    credits: ECONOMY.startCredits,
    thrusting: false, braking: false, docked: null,
    upgrades: { tank: 0, scanner: 0, drive: 0 },
    hitCooldown: 0, shake: 0, adriftFor: 0,
    minedTotal: 0, soldTotal: 0, boughtUpgrades: 0,
    survivorsAboard: false,
  };
}

export function thrustPower(ship) {
  return SHIP.thrust * (1 + 0.35 * ship.upgrades.drive);
}

export function fuelBurnRate(ship) {
  return ECONOMY.fuelBurn * Math.pow(0.85, ship.upgrades.drive);
}

export function scanRadius(ship) {
  return SCAN.radius * Math.pow(1.45, ship.upgrades.scanner);
}

// One physics step. `ctl` is {turn:-1..1, thrust:bool, brake:bool, aimAngle:null|rad}.
// Mouse flight passes aimAngle: the ship turns toward it and burns while held.
export function flyShip(ship, ctl, dt, storm) {
  ship.thrusting = false;
  ship.braking = false;
  if (ship.docked) return;

  if (ctl.aimAngle !== null && ctl.aimAngle !== undefined) {
    let d = ctl.aimAngle - ship.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const turn = clamp(d * 4.2, -SHIP.turnRate, SHIP.turnRate);
    ship.angle += turn * dt;
  } else if (ctl.turn) {
    ship.angle += ctl.turn * SHIP.turnRate * dt;
  }

  if (ctl.thrust && ship.fuel > 0) {
    const power = thrustPower(ship);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - fuelBurnRate(ship) * dt);
    ship.thrusting = true;
  }

  if (ctl.brake) {
    const keep = Math.exp(-SHIP.brakeDrag * dt);
    ship.vx *= keep;
    ship.vy *= keep;
    ship.braking = true;
  }

  // Solar storm: the whole Reach leans sideways for a while.
  if (storm && storm.active) {
    ship.vx += storm.dx * dt;
    ship.vy += storm.dy * dt;
  }

  const drag = Math.exp(-SHIP.driftDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has soft edges: push back rather than wrap or wall.
  const m = 90;
  if (ship.x < m) ship.vx += (m - ship.x) * 2.4 * dt;
  if (ship.x > WORLD.w - m) ship.vx -= (ship.x - (WORLD.w - m)) * 2.4 * dt;
  if (ship.y < m) ship.vy += (m - ship.y) * 2.4 * dt;
  if (ship.y > WORLD.h - m) ship.vy -= (ship.y - (WORLD.h - m)) * 2.4 * dt;
  ship.x = clamp(ship.x, 30, WORLD.w - 30);
  ship.y = clamp(ship.y, 30, WORLD.h - 30);

  if (ship.hitCooldown > 0) ship.hitCooldown -= dt;
  if (ship.shake > 0) ship.shake = Math.max(0, ship.shake - dt * 2.2);

  // Stranded means: tanks dry, barely moving, nobody to tow you home.
  if (ship.fuel <= 0 && speed < 14) ship.adriftFor += dt;
  else ship.adriftFor = 0;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
