// The survey verb. A scan pulse rolls outward from the Kestrel; as the ring
// front crosses a star, a planet or a hidden site, the chart answers — a ping,
// a log line, sometimes a discovery that changes where you fly next.

import { SCAN, ECONOMY } from './config.js';
import { dist } from './random.js';
import { scanRadius } from './ship.js';

export function fireScan(G) {
  if (G.scanCooldown > 0 || G.ship.docked) return false;
  G.scanCooldown = SCAN.cooldown;
  G.pulses.push({
    x: G.ship.x, y: G.ship.y, r: 8,
    maxR: scanRadius(G.ship), answered: new Set(),
  });
  G.events.push({ type: 'sound', name: 'scan' });
  return true;
}

export function updatePulses(G, dt) {
  for (const pulse of G.pulses) {
    pulse.r += SCAN.ringSpeed * dt;
    answerRing(G, pulse);
  }
  G.pulses = G.pulses.filter((p) => p.r <= p.maxR + 40);
  if (G.scanCooldown > 0) G.scanCooldown -= dt;
}

// Everything the ring front has just reached gets charted or revealed.
function answerRing(G, pulse) {
  const { world, ship } = G;
  for (const sys of world.systems) {
    const key = 'sys:' + sys.name;
    if (!sys.charted && !pulse.answered.has(key) && dist(pulse.x, pulse.y, sys.x, sys.y) <= pulse.r) {
      pulse.answered.add(key);
      sys.charted = true;
      const done = world.systems.filter((s) => s.charted).length;
      G.chartScore += ECONOMY.scoreSystem;
      G.events.push({ type: 'sound', name: 'chart' });
      G.events.push({ type: 'burst', x: sys.x, y: sys.y, hue: sys.hue, n: 42 });
      G.events.push({ type: 'log', tone: 'gold', text: `System charted: ${sys.name} (${done}/8)` });
      G.events.push({ type: 'banner', title: `SYSTEM CHARTED — ${sys.name}`, sub: `${done} of 8 systems on the chart` });
    }
    for (const p of sys.planets) {
      const pk = 'pl:' + p.name;
      if (!p.charted && !pulse.answered.has(pk) && dist(pulse.x, pulse.y, p.x, p.y) <= pulse.r) {
        pulse.answered.add(pk);
        p.charted = true;
        G.chartScore += ECONOMY.scorePlanet;
        G.events.push({ type: 'sound', name: 'ping' });
        G.events.push({ type: 'log', tone: 'dim', text: `Planet ${p.name} charted (${sys.name})` });
      }
    }
  }
  for (const site of world.sites) {
    if (site.found) continue;
    const key = 'site:' + site.name;
    if (!site.revealed && !pulse.answered.has(key) && dist(pulse.x, pulse.y, site.x, site.y) <= pulse.r) {
      pulse.answered.add(key);
      site.revealed = true;
      G.events.push({ type: 'sound', name: 'ping' });
      G.events.push({ type: 'log', tone: 'cyan', text: `Signal resolved: ${site.name} — marked on chart` });
    }
  }
  void ship;
}

// Flying close to a site finds it, scanned or not. Rewards land at once and
// usually rewrite the plan: fuel where there was none, survivors to deliver,
// a probe that points at the next secret.
export function checkDiscoveries(G) {
  const { world, ship } = G;
  for (const site of world.sites) {
    if (site.found) continue;
    const d = dist(ship.x, ship.y, site.x, site.y);
    if (!site.revealed && d < 170) {
      site.revealed = true;
      G.events.push({ type: 'log', tone: 'cyan', text: `Signal resolved: ${site.name} — marked on chart` });
    }
    if (d < 92) claimDiscovery(G, site);
  }
}

function claimDiscovery(G, site) {
  const ship = G.ship;
  site.found = true;
  site.revealed = true;
  G.discoveryScore += site.score;
  const gains = [];
  if (site.credits) { ship.credits += site.credits; gains.push(`+${site.credits} credits`); }
  if (site.fuel) {
    const got = Math.min(site.fuel, ship.fuelCap - ship.fuel);
    ship.fuel += got;
    gains.push(`+${Math.round(got)} fuel`);
  }
  if (site.ore) {
    const got = Math.min(site.ore, ship.cargoCap - ship.ore);
    ship.ore += got;
    gains.push(`+${got} ore`);
  }
  if (site.kind === 'rescue') {
    ship.survivorsAboard = true;
    gains.push('survivors aboard — deliver to any station');
  }
  if (site.kind === 'probe') {
    const next = nearestHiddenSite(G);
    if (next) {
      next.revealed = true;
      gains.push(`${next.name} marked on chart`);
    }
  }
  G.events.push({ type: 'sound', name: 'discovery' });
  G.events.push({ type: 'burst', x: site.x, y: site.y, hue: 46, n: 54 });
  G.events.push({ type: 'log', tone: 'gold', text: site.line });
  G.events.push({
    type: 'banner', title: `DISCOVERY — ${site.name}`,
    sub: gains.length ? gains.join('  ·  ') : `+${site.score} survey credit`,
  });
}

export function nearestHiddenSite(G) {
  let best = null;
  let bestD = Infinity;
  for (const site of G.world.sites) {
    if (site.found || site.revealed) continue;
    const d = dist(G.ship.x, G.ship.y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

export function nearestRevealedSite(G) {
  let best = null;
  let bestD = Infinity;
  for (const site of G.world.sites) {
    if (site.found || !site.revealed) continue;
    const d = dist(G.ship.x, G.ship.y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}
