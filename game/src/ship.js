// ship.js — the SS Kestrel's flight model.
// Thrust and drift you can see: the ship accelerates, keeps its momentum when
// you let go, and only a counter-burn (or the brake) slows it down. Fuel is
// spent on every burn, so every route is a decision.

import { THRUST_ACCEL, TURN_RATE, MAX_SPEED, DRAG, BRAKE_RATE, FUEL_BURN, WORLD_W, WORLD_H } from './config.js';
import { clamp } from './random.js';

/** A fresh ship, parked at Helios Gate, nose pointing at Meridian. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -0.5,
    thrusting: false,
    braking: false,
    flame: 0, // 0..1, how hard the engine is visibly burning
  };
}

/**
 * Step the ship one tick.
 * `input` is { left, right, thrust, brake } booleans.
 * Returns the fuel burned this tick (0 when not thrusting).
 */
export function stepShip(ship, input, dt, fuelLeft) {
  let burned = 0;
  ship.thrusting = false;
  ship.braking = false;

  if (input.left) ship.angle -= TURN_RATE * dt;
  if (input.right) ship.angle += TURN_RATE * dt;

  if (input.thrust && fuelLeft > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    burned = FUEL_BURN * dt;
    ship.flame = Math.min(1, ship.flame + dt * 8);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 5);
  }

  if (input.brake) {
    ship.braking = true;
    const damp = Math.exp(-BRAKE_RATE * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }

  // Light drag, so the ship keeps most of its drift — space is slippery.
  const drag = Math.exp(-DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // Cap speed.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: bounce softly off it instead of leaving the map.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  return burned;
}

/** Current speed in px/s. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Steer helper: which way to turn to face a target angle. Returns -1, 0 or 1. */
export function turnToward(angle, target, deadZone = 0.06) {
  let d = target - angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) < deadZone) return 0;
  return d > 0 ? 1 : -1;
}

/** Angle from the ship to a point. */
export function angleTo(ship, x, y) {
  return Math.atan2(y - ship.y, x - ship.x);
}

export { clamp };
