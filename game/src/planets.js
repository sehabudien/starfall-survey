// Chart queries the rest of the game asks: what is left to chart, and how far
// the survey has come. The charting itself happens in scan.js, ring by ring.

import { dist } from './random.js';

export function nearestUnchartedSystem(world, ship) {
  let best = null;
  let bestD = Infinity;
  for (const sys of world.systems) {
    if (sys.charted) continue;
    const d = dist(ship.x, ship.y, sys.x, sys.y);
    if (d < bestD) { bestD = d; best = sys; }
  }
  return best;
}

export function chartedPlanets(world) {
  let n = 0;
  let total = 0;
  for (const sys of world.systems) {
    for (const p of sys.planets) {
      total += 1;
      if (p.charted) n += 1;
    }
  }
  return { charted: n, total };
}
