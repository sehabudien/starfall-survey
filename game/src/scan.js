// scan.js — the survey scan: a pulse that answers.
// Fire a scan and a ring rushes out from the ship. Anything it reaches talks
// back: planets get charted, hidden sites reveal themselves with a ping, and
// a star close by charts its whole system. A scan costs fuel and has a
// cooldown, so you scan when it matters, not constantly.

import {
  SCAN_RANGE, SCAN_COST, SCAN_COOLDOWN, CHART_RANGE, PLANET_SCAN_RANGE,
  SCORE_SITE, SCORE_ORE, FUEL_CACHE_BONUS,
} from './config.js';
import { dist } from './random.js';
import { chartSystem, chartPlanetsInRange } from './planets.js';

/** Can the ship fire a scan right now? */
export function canScan(state) {
  return state.screen === 'play' && state.scanCooldown <= 0 && state.fuel >= SCAN_COST;
}

/**
 * Fire a scan. Spends fuel, starts the pulse, and resolves everything the
 * pulse reaches: systems, planets and sites. Returns true when a scan fired.
 */
export function fireScan(state) {
  if (!canScan(state)) return false;
  state.fuel -= SCAN_COST;
  state.scanCooldown = SCAN_COOLDOWN;
  state.pulse = { r: 12, max: SCAN_RANGE, t: 0, dur: 1.1 };
  state.stats.scans += 1;
  state.audio.ping();

  let gained = 0;

  // A star in chart range charts its whole system.
  for (const sys of state.world.systems) {
    if (!sys.charted && dist(state.ship.x, state.ship.y, sys.x, sys.y) <= CHART_RANGE) {
      gained += chartSystem(state, sys);
    }
  }

  // Planets the pulse reaches get charted.
  gained += chartPlanetsInRange(state, PLANET_SCAN_RANGE);

  // Sites the pulse reaches are discovered.
  for (const sys of state.world.systems) {
    for (const site of sys.sites) {
      if (site.found) continue;
      if (dist(state.ship.x, state.ship.y, site.x, site.y) <= SCAN_RANGE) {
        gained += discoverSite(state, site);
      }
    }
  }

  state.score += gained;
  return true;
}

/**
 * Discover one site: mark it, log its flavour, pay the score, and apply its
 * special effect (the tanker refuels you, the lode hands you ore).
 * Returns the score gained.
 */
export function discoverSite(state, site) {
  site.found = true;
  state.discoveries.push(site.name);
  state.stats.discoveries += 1;
  state.addLog(`DISCOVERY — ${site.name}`, site.flavor);
  state.showBanner(`DISCOVERED: ${site.name}`, site.flavor, '#8affd1');
  state.audio.discovery();
  state.burst(site.x, site.y, site.kind === 'cache' ? '#ffd27a' : '#8affd1');

  if (site.kind === 'cache') {
    state.fuel = Math.min(100, state.fuel + FUEL_CACHE_BONUS);
    state.addLog('Fuel transferred', `Tanker FT-9's reserves: +${FUEL_CACHE_BONUS} fuel.`);
  }
  if (site.kind === 'ore') {
    state.ore += 10;
    state.score += SCORE_ORE * 10;
    state.addLog('Ore secured', 'Lode O-1 stowed in the hold: +10 ore.');
  }
  return SCORE_SITE;
}

/** Advance the scan pulse; it fades out once it passes its range. */
export function stepPulse(state, dt) {
  if (!state.pulse) return;
  state.pulse.t += dt;
  const k = state.pulse.t / state.pulse.dur;
  state.pulse.r = 12 + (state.pulse.max - 12) * Math.min(1, k);
  if (k >= 1) state.pulse = null;
}
