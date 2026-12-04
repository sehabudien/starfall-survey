// Builds the Reach from the chart in config.js: eight systems with orbiting
// planets, three trading stations, twenty hidden sites, ore fields, asteroid
// belts and the painted deep — nebulae and three layers of stars.

import { WORLD, SYSTEMS, PLANET_NAMES, STATIONS, SITES, ORE_FIELDS, BELTS } from './config.js';
import { makeRng, range } from './random.js';

export function buildWorld() {
  const rng = makeRng(WORLD.seed);
  let planetNameAt = 0;

  const systems = SYSTEMS.map((s) => {
    const planets = [];
    for (let i = 0; i < s.planets; i++) {
      const orbit = 120 + i * 95 + range(rng, -18, 18);
      planets.push({
        name: PLANET_NAMES[planetNameAt++ % PLANET_NAMES.length],
        orbit,
        angle: range(rng, 0, Math.PI * 2),
        speed: range(rng, 0.008, 0.02) * (rng() < 0.5 ? 1 : -1),
        r: range(rng, 13, 24),
        hue: Math.floor(range(rng, 0, 360)),
        ringed: rng() < 0.3,
        charted: false,
        x: s.x, y: s.y,
      });
    }
    return { ...s, planets, charted: false };
  });

  const stations = STATIONS.map((s) => ({ ...s, r: 34, dockR: 120, spin: range(rng, 0, Math.PI * 2) }));

  const sites = SITES.map((s) => ({
    ...s, revealed: false, found: false, pulse: range(rng, 0, Math.PI * 2),
  }));

  const oreFields = ORE_FIELDS.map((f) => {
    const chunks = [];
    for (let i = 0; i < 26; i++) {
      const a = range(rng, 0, Math.PI * 2);
      const d = Math.sqrt(rng()) * f.r * 0.92;
      chunks.push({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, r: range(rng, 2, 5.5), tw: range(rng, 0, 9) });
    }
    return { ...f, chunks };
  });

  const belts = BELTS.map((b) => {
    const rocks = [];
    for (let i = 0; i < b.count; i++) {
      const a = range(rng, 0, Math.PI * 2);
      const d = Math.sqrt(rng()) * b.r;
      rocks.push({
        x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d,
        vx: range(rng, -9, 9), vy: range(rng, -9, 9),
        r: range(rng, 9, 24), spin: range(rng, -0.7, 0.7),
        angle: range(rng, 0, Math.PI * 2),
        seed: Math.floor(range(rng, 0, 1e9)),
      });
    }
    return { ...b, rocks };
  });

  // The painted deep: soft nebula washes and parallax star layers.
  const nebulae = [];
  for (let i = 0; i < 14; i++) {
    nebulae.push({
      x: range(rng, 0, WORLD.w), y: range(rng, 0, WORLD.h),
      r: range(rng, 380, 900), hue: [222, 258, 196, 318, 24][i % 5],
      alpha: range(rng, 0.05, 0.11),
    });
  }
  const starLayers = [0.25, 0.5, 0.8].map((parallax, layer) => {
    const stars = [];
    const count = 260 - layer * 60;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: range(rng, 0, WORLD.w), y: range(rng, 0, WORLD.h),
        r: range(rng, 0.6, 1.1 + layer * 0.8),
        tw: range(rng, 0, 9), warm: rng() < 0.22,
      });
    }
    return { parallax, stars };
  });

  return { systems, stations, sites, oreFields, belts, nebulae, starLayers };
}

// Planets creep around their stars; called once per simulation step.
export function advancePlanets(world, dt) {
  for (const sys of world.systems) {
    for (const p of sys.planets) {
      p.angle += p.speed * dt;
      p.x = sys.x + Math.cos(p.angle) * p.orbit;
      p.y = sys.y + Math.sin(p.angle) * p.orbit;
    }
  }
}

export function chartedSystems(world) {
  return world.systems.filter((s) => s.charted).length;
}

export function foundSites(world) {
  return world.sites.filter((s) => s.found).length;
}
