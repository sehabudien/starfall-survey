// map.js — builds the Vireo Reach from one seed.
// Starfield, nebulae, asteroid fields and the six systems are all placed by a
// seeded generator, so the map is identical on every run of the same seed —
// the autopilot, the ?shot= renders and the player's map all agree.

import { mulberry32, range, rangeInt, pick } from './random.js';
import { WORLD_W, WORLD_H, SYSTEMS, VEINS, STATION } from './config.js';

const NEBULA_COLORS = ['#1d2b53', '#3b1d53', '#0f3a3a', '#4a1f2b', '#1f2f4a', '#2b3a1d'];

/** Build the whole world for a seed string. Pure data — no drawing here. */
export function buildWorld(seedText) {
  const rng = mulberry32(hashSeed(seedText));

  // Background stars, scattered across the whole map.
  const stars = [];
  for (let i = 0; i < 650; i++) {
    stars.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 0.5, 1.9),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }

  // Soft nebula clouds, far behind everything else.
  const nebulae = [];
  for (let i = 0; i < 16; i++) {
    nebulae.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 260, 620),
      color: pick(rng, NEBULA_COLORS),
      alpha: range(rng, 0.10, 0.22),
    });
  }

  // The six systems, copied from config with live planet state.
  const systems = SYSTEMS.map((sys) => ({
    id: sys.id,
    name: sys.name,
    x: sys.x,
    y: sys.y,
    starColor: sys.starColor,
    starSize: sys.starSize,
    charted: false,
    planets: sys.planets.map((p) => ({
      name: p.name,
      orbit: p.orbit,
      size: p.size,
      color: p.color,
      angle: p.angle,
      speed: p.speed,
      bands: p.bands,
      charted: false,
      pinged: false,
    })),
    sites: sys.sites.map((s) => ({
      kind: s.kind,
      name: s.name,
      x: sys.x + s.dx,
      y: sys.y + s.dy,
      flavor: s.flavor,
      found: false,
      pinged: false,
    })),
  }));

  // Ore veins: an asteroid field is a cluster of rocks around a centre.
  const veins = VEINS.map((v) => {
    const rocks = [];
    const count = rangeInt(rng, 22, 30);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * v.r;
      rocks.push({
        x: v.x + Math.cos(a) * d,
        y: v.y + Math.sin(a) * d,
        r: range(rng, 3, 11),
        rot: rng() * Math.PI * 2,
      });
    }
    return { x: v.x, y: v.y, r: v.r, ore: v.ore, maxOre: v.ore, rocks };
  });

  return {
    seed: seedText,
    stars,
    nebulae,
    systems,
    veins,
    station: { x: STATION.x, y: STATION.y },
  };
}

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Current world position of a planet (orbits advance with mission time). */
export function planetPosition(planet, system, time) {
  const a = planet.angle + time * planet.speed;
  return {
    x: system.x + Math.cos(a) * planet.orbit,
    y: system.y + Math.sin(a) * planet.orbit,
  };
}

/** Every planet in the world, with its live position — for scans and rendering. */
export function allPlanets(world, time) {
  const out = [];
  for (const sys of world.systems) {
    for (const p of sys.planets) {
      const pos = planetPosition(p, sys, time);
      out.push({ planet: p, system: sys, x: pos.x, y: pos.y });
    }
  }
  return out;
}

/** Every undiscovered site in the world. */
export function allSites(world) {
  const out = [];
  for (const sys of world.systems) {
    for (const s of sys.sites) out.push({ site: s, system: sys });
  }
  return out;
}
