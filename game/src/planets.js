// planets.js — charting: what it means to survey a system and its planets.
// A system is charted when you fly close to its star and fire a scan. A
// planet is charted when a scan reaches it. Both pay score and write the log,
// and charting all six systems completes the survey.

import { SCORE_SYSTEM, SCORE_PLANET, CHART_LINES } from './config.js';
import { planetPosition } from './map.js';
import { dist } from './random.js';

/** Is the ship close enough to this system's star to chart it? */
export function inChartRange(ship, system, range) {
  return dist(ship.x, ship.y, system.x, system.y) <= range;
}

/**
 * Chart a system: mark it, pay the score, log it.
 * Returns the score gained (0 if already charted).
 */
export function chartSystem(state, system) {
  if (system.charted) return 0;
  system.charted = true;
  state.systemsCharted += 1;
  const line = CHART_LINES[state.systemsCharted % CHART_LINES.length];
  state.addLog(`SYSTEM CHARTED — ${system.name}`, line);
  state.showBanner(`${system.name} CHARTED`, `${state.systemsCharted} of 6 systems surveyed`, '#ffd27a');
  state.audio.chart();
  return SCORE_SYSTEM;
}

/**
 * Chart every uncharted planet a scan reaches.
 * Returns the score gained.
 */
export function chartPlanetsInRange(state, range) {
  let gained = 0;
  for (const sys of state.world.systems) {
    for (const planet of sys.planets) {
      if (planet.charted) continue;
      const pos = planetPosition(planet, sys, state.time);
      if (dist(state.ship.x, state.ship.y, pos.x, pos.y) <= range) {
        planet.charted = true;
        gained += SCORE_PLANET;
        state.addLog(`Planet charted — ${planet.name} (${sys.name})`, `Rocky world, ${planet.size * 2} km across. Logged.`);
      }
    }
  }
  return gained;
}

/** How many planets are charted so far (for the HUD and the win screen). */
export function chartedPlanetCount(world) {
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
