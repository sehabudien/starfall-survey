// The Reach pushes back. Solar storms lean on the ship for twelve seconds at
// a time; asteroid belts drift and bite. Both are telegraphed — a warning on
// the log, rocks you can see — so damage is a route choice, not a dice roll.

import { HAZARD } from './config.js';
import { dist } from './random.js';

export function newStorm(rng) {
  return {
    phase: 'calm',           // calm -> warning -> active -> calm
    timer: 34 + rng() * 20,  // first storm comes fairly soon, to teach it
    dx: 0, dy: 0, angle: 0,
  };
}

export function updateStorm(G, dt) {
  const storm = G.storm;
  storm.timer -= dt;
  if (storm.phase === 'calm' && storm.timer <= 0) {
    storm.phase = 'warning';
    storm.timer = HAZARD.stormWarn;
    storm.angle = G.rng() * Math.PI * 2;
    G.events.push({ type: 'sound', name: 'alarm' });
    G.events.push({ type: 'log', tone: 'red', text: 'Solar storm inbound — brace for drift.' });
    G.events.push({ type: 'banner', title: 'SOLAR STORM INBOUND', sub: 'the Reach is about to lean sideways' });
  } else if (storm.phase === 'warning' && storm.timer <= 0) {
    storm.phase = 'active';
    storm.timer = HAZARD.stormLasts;
    storm.dx = Math.cos(storm.angle) * HAZARD.stormPush;
    storm.dy = Math.sin(storm.angle) * HAZARD.stormPush;
    G.events.push({ type: 'log', tone: 'red', text: 'Storm on us — compensating.' });
  } else if (storm.phase === 'active' && storm.timer <= 0) {
    storm.phase = 'calm';
    storm.dx = 0;
    storm.dy = 0;
    storm.timer = HAZARD.stormEveryMin + G.rng() * (HAZARD.stormEveryMax - HAZARD.stormEveryMin);
    G.events.push({ type: 'log', tone: 'dim', text: 'Storm passed. Sky is quiet again.' });
  }
  storm.active = storm.phase === 'active';
}

export function updateBelts(G, dt) {
  const ship = G.ship;
  for (const belt of G.world.belts) {
    for (const rock of belt.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      // Rocks stay in their belt: soft-turn at the rim.
      const d = dist(rock.x, rock.y, belt.x, belt.y);
      if (d > belt.r) {
        const nx = (belt.x - rock.x) / d;
        const ny = (belt.y - rock.y) / d;
        rock.vx += nx * 14 * dt;
        rock.vy += ny * 14 * dt;
      }
      if (!ship.docked && ship.hitCooldown <= 0) {
        const hitD = rock.r + 11;
        if (dist(ship.x, ship.y, rock.x, rock.y) < hitD) {
          ship.hull = Math.max(0, ship.hull - HAZARD.rockDamage);
          ship.hitCooldown = HAZARD.hitCooldown;
          ship.shake = 1;
          const a = Math.atan2(ship.y - rock.y, ship.x - rock.x);
          ship.vx += Math.cos(a) * 90;
          ship.vy += Math.sin(a) * 90;
          G.events.push({ type: 'sound', name: 'thud' });
          G.events.push({ type: 'burst', x: ship.x, y: ship.y, hue: 24, n: 22 });
          G.events.push({ type: 'log', tone: 'red', text: `Asteroid strike — hull ${Math.round(ship.hull)}%.` });
        }
      }
    }
  }
}
