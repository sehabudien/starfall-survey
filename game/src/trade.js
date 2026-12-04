// Stations and the market: ore in, credits out, fuel and repairs and ship
// upgrades back. Prices differ by dock, so where you sell is a route decision
// — Anvil Dock pays best for ore and charges most for everything else.

import { UPGRADES } from './config.js';
import { dist } from './random.js';
import { shipSpeed } from './ship.js';

export function nearestStation(G) {
  let best = null;
  let bestD = Infinity;
  for (const st of G.world.stations) {
    const d = dist(G.ship.x, G.ship.y, st.x, st.y);
    if (d < bestD) { bestD = d; best = st; }
  }
  return { station: best, distance: bestD };
}

export function canDock(G) {
  const { station, distance } = nearestStation(G);
  return distance < station.dockR && shipSpeed(G.ship) < 46 ? station : null;
}

export function dock(G, station) {
  const ship = G.ship;
  ship.docked = station;
  ship.vx = 0;
  ship.vy = 0;
  ship.x = station.x;
  ship.y = station.y + station.r + 26;
  ship.angle = -Math.PI / 2;
  G.events.push({ type: 'sound', name: 'dock' });
  G.events.push({ type: 'log', tone: 'cyan', text: `Docked at ${station.name}. Market open.` });
  if (ship.survivorsAboard) {
    ship.survivorsAboard = false;
    ship.credits += 220;
    G.discoveryScore += 200;
    G.events.push({ type: 'sound', name: 'discovery' });
    G.events.push({ type: 'log', tone: 'gold', text: 'Survivors delivered safe. Reward paid: +220 credits.' });
    G.events.push({ type: 'banner', title: 'RESCUE COMPLETE', sub: '+220 credits  ·  +200 survey credit' });
  }
}

export function undock(G) {
  const station = G.ship.docked;
  G.ship.docked = null;
  G.ship.vy = 26;
  G.events.push({ type: 'sound', name: 'undock' });
  if (station) G.events.push({ type: 'log', tone: 'dim', text: `Undocked from ${station.name}. Fair winds, Kestrel.` });
}

function nextUpgrade(ship, id) {
  const owned = ship.upgrades[id];
  return UPGRADES.find((u) => u.id === id && u.tier === owned + 1) || null;
}

function applyUpgrade(G, up) {
  const ship = G.ship;
  ship.credits -= up.price;
  ship.upgrades[up.id] = up.tier;
  ship.boughtUpgrades += 1;
  if (up.id === 'tank') {
    ship.fuelCap += 60;
    ship.fuel += 60; // the new tank section comes filled, a dockside courtesy
  }
  G.events.push({ type: 'sound', name: 'upgrade' });
  G.events.push({ type: 'log', tone: 'green', text: `Fitted ${up.name} — ${up.blurb}.` });
  G.tradeMsg = `${up.name} fitted.`;
}

// The trade panel as data: render.js draws it, input.js clicks and keys it.
export function tradeActions(G) {
  const ship = G.ship;
  const st = ship.docked;
  if (!st) return [];
  const actions = [];

  const oreValue = ship.ore * st.orePrice;
  actions.push({
    id: 'sell', label: `SELL ORE  ${ship.ore} × ${st.orePrice}cr`,
    detail: ship.ore > 0 ? `+${oreValue} credits` : 'hold is empty',
    enabled: ship.ore > 0,
    run() {
      ship.credits += oreValue;
      ship.soldTotal += ship.ore;
      ship.ore = 0;
      G.events.push({ type: 'sound', name: 'coin' });
      G.events.push({ type: 'log', tone: 'green', text: `Sold ore at ${st.name} for ${oreValue} credits.` });
      G.tradeMsg = `+${oreValue} credits.`;
    },
  });

  const fuelRoom = Math.floor(ship.fuelCap - ship.fuel);
  const fuelCost = fuelRoom * st.fuelPrice;
  actions.push({
    id: 'fuel', label: `REFUEL  ${fuelRoom} units × ${st.fuelPrice}cr`,
    detail: fuelRoom <= 0 ? 'tanks full' : ship.credits >= fuelCost ? `-${fuelCost} credits` : `need ${fuelCost} credits`,
    enabled: fuelRoom > 0 && ship.credits >= fuelCost,
    run() {
      ship.credits -= fuelCost;
      ship.fuel = ship.fuelCap;
      G.events.push({ type: 'sound', name: 'coin' });
      G.events.push({ type: 'log', tone: 'dim', text: `Refuelled at ${st.name}. Tanks full.` });
      G.tradeMsg = 'Tanks full.';
    },
  });

  const hullRoom = Math.floor(ship.hullCap - ship.hull);
  const repairCost = hullRoom * st.repairPrice;
  actions.push({
    id: 'repair', label: `REPAIR HULL  ${hullRoom} pts × ${st.repairPrice}cr`,
    detail: hullRoom <= 0 ? 'hull sound' : ship.credits >= repairCost ? `-${repairCost} credits` : `need ${repairCost} credits`,
    enabled: hullRoom > 0 && ship.credits >= repairCost,
    run() {
      ship.credits -= repairCost;
      ship.hull = ship.hullCap;
      G.events.push({ type: 'sound', name: 'upgrade' });
      G.events.push({ type: 'log', tone: 'dim', text: `Hull repaired at ${st.name}.` });
      G.tradeMsg = 'Hull sound again.';
    },
  });

  for (const id of ['tank', 'scanner', 'drive']) {
    const up = nextUpgrade(ship, id);
    if (!up) {
      actions.push({ id: 'up-' + id, label: `${id.toUpperCase()} — MAXED`, detail: 'best fitted', enabled: false, run() {} });
    } else {
      actions.push({
        id: 'up-' + id, label: `${up.name}  ${up.price}cr`,
        detail: ship.credits >= up.price ? up.blurb : `need ${up.price} credits · ${up.blurb}`,
        enabled: ship.credits >= up.price,
        run() { applyUpgrade(G, up); },
      });
    }
  }

  actions.push({
    id: 'undock', label: 'UNDOCK', detail: 'back to the Reach',
    enabled: true,
    run() { undock(G); },
  });
  return actions;
}
