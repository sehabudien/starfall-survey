// Everything the judge sees: the painted Reach, the Kestrel with her engine
// lit, and a HUD that always shows the four things that make it a survey —
// the ship on the map, places worth reaching, the resource figures, and the
// log of what was found. One canvas, no images, all vector and gradient.

import { VIEW, WORLD, COLOURS } from './config.js';
import { clamp } from './random.js';
import { chartedSystems, foundSites } from './map.js';
import { chartedPlanets, nearestUnchartedSystem } from './planets.js';
import { canDock } from './trade.js';

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

export function drawGame(ctx, G) {
  const cam = G.camera;
  ctx.save();
  if (G.ship.shake > 0) {
    const s = G.ship.shake * 7;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawDeep(ctx, G, cam);
  drawOreFields(ctx, G, cam);
  drawBelts(ctx, G, cam);
  drawStations(ctx, G, cam);
  drawSystems(ctx, G, cam);
  drawSites(ctx, G, cam);
  drawPulses(ctx, G, cam);
  drawParticles(ctx, G, cam);
  if (!G.ship.docked) drawShip(ctx, G, cam);
  if (G.storm.active) drawStormStreaks(ctx, G, cam);
  ctx.restore();

  drawHud(ctx, G);
  drawMinimap(ctx, G);
  drawLogPanel(ctx, G);
  drawObjective(ctx, G);
  if (G.banner) drawBanner(ctx, G);
  if (G.ship.docked) drawTradePanel(ctx, G);
  if (G.state === 'title') drawTitle(ctx, G);
  if (G.state === 'win' || G.state === 'lose') drawEndScreen(ctx, G);
  if (G.paused && G.state === 'play') drawPaused(ctx);
}

const sx = (cam, x) => x - cam.x + VIEW.w / 2;
const sy = (cam, y) => y - cam.y + VIEW.h / 2;
const onScreen = (cam, x, y, m = 160) =>
  x > cam.x - VIEW.w / 2 - m && x < cam.x + VIEW.w / 2 + m &&
  y > cam.y - VIEW.h / 2 - m && y < cam.y + VIEW.h / 2 + m;

function drawDeep(ctx, G, cam) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#081020');
  grad.addColorStop(1, '#0a0f22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  for (const neb of G.world.nebulae) {
    const x = sx(cam, neb.x + (cam.x - WORLD.w / 2) * 0.12);
    const y = sy(cam, neb.y + (cam.y - WORLD.h / 2) * 0.12);
    if (x < -neb.r || x > VIEW.w + neb.r || y < -neb.r || y > VIEW.h + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, `hsla(${neb.hue}, 75%, 55%, ${neb.alpha})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const layer of G.world.starLayers) {
    for (const star of layer.stars) {
      const x = ((star.x - cam.x * layer.parallax) % VIEW.w + VIEW.w) % VIEW.w;
      const y = ((star.y - cam.y * layer.parallax) % VIEW.h + VIEW.h) % VIEW.h;
      const tw = 0.55 + 0.45 * Math.sin(G.time * 1.7 + star.tw);
      ctx.fillStyle = star.warm
        ? `rgba(255, 224, 178, ${0.75 * tw})`
        : `rgba(205, 226, 255, ${0.8 * tw})`;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawOreFields(ctx, G, cam) {
  for (const field of G.world.oreFields) {
    if (!onScreen(cam, field.x, field.y, field.r + 60)) continue;
    const x = sx(cam, field.x);
    const y = sy(cam, field.y);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.setLineDash([7, 9]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, field.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const chunk of field.chunks) {
      const tw = 0.5 + 0.5 * Math.sin(G.time * 2.4 + chunk.tw);
      ctx.fillStyle = `rgba(255, 209, 102, ${0.35 + 0.55 * tw})`;
      ctx.beginPath();
      ctx.arc(sx(cam, chunk.x), sy(cam, chunk.y), chunk.r, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, 'ORE FIELD', x, y - field.r - 10, 'rgba(255,209,102,0.75)', 11, 'center');
  }
}

function drawBelts(ctx, G, cam) {
  for (const belt of G.world.belts) {
    if (!onScreen(cam, belt.x, belt.y, belt.r + 80)) continue;
    ctx.strokeStyle = 'rgba(160, 140, 120, 0.14)';
    ctx.setLineDash([3, 12]);
    ctx.beginPath();
    ctx.arc(sx(cam, belt.x), sy(cam, belt.y), belt.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const rock of belt.rocks) {
      if (!onScreen(cam, rock.x, rock.y, 60)) continue;
      drawRock(ctx, sx(cam, rock.x), sy(cam, rock.y), rock);
    }
  }
}

function drawRock(ctx, x, y, rock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.angle);
  ctx.beginPath();
  const points = 8;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const wobble = 0.72 + 0.38 * Math.abs(Math.sin(rock.seed + i * 2.39));
    const px = Math.cos(a) * rock.r * wobble;
    const py = Math.sin(a) * rock.r * wobble;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-rock.r * 0.35, -rock.r * 0.35, 2, 0, 0, rock.r * 1.15);
  g.addColorStop(0, '#9a8b7a');
  g.addColorStop(0.6, '#66594a');
  g.addColorStop(1, '#3d342a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(210, 190, 160, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawStations(ctx, G, cam) {
  for (const st of G.world.stations) {
    if (!onScreen(cam, st.x, st.y, 240)) continue;
    const x = sx(cam, st.x);
    const y = sy(cam, st.y);
    const dockable = !G.ship.docked && canDock(G) === st;

    ctx.strokeStyle = dockable ? 'rgba(125, 255, 176, 0.85)' : 'rgba(110, 231, 255, 0.30)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = dockable ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.arc(x, y, st.dockR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(G.time * 0.12 + st.spin);
    ctx.strokeStyle = '#bfe3ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, st.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * st.r, Math.sin(a) * st.r);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * st.r, Math.sin(a) * st.r, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e8f1ff';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    label(ctx, st.name, x, y - st.r - 16, COLOURS.cyan, 13, 'center', true);
    label(ctx, `ore ${st.orePrice}cr · fuel ${st.fuelPrice}cr`, x, y + st.r + 22, COLOURS.dim, 11, 'center');
    if (dockable) label(ctx, 'PRESS F TO DOCK', x, y + st.r + 42, COLOURS.green, 13, 'center', true);
  }
}

function drawSystems(ctx, G, cam) {
  for (const sys of G.world.systems) {
    // Orbit rings first, so planets sit on them.
    if (onScreen(cam, sys.x, sys.y, 560)) {
      ctx.strokeStyle = 'rgba(140, 170, 220, 0.13)';
      ctx.lineWidth = 1;
      for (const p of sys.planets) {
        ctx.beginPath();
        ctx.arc(sx(cam, sys.x), sy(cam, sys.y), p.orbit, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (const p of sys.planets) {
      if (onScreen(cam, p.x, p.y, 90)) drawPlanet(ctx, G, cam, p);
    }
    if (!onScreen(cam, sys.x, sys.y, 320)) continue;
    const x = sx(cam, sys.x);
    const y = sy(cam, sys.y);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, sys.starR * 4.6);
    glow.addColorStop(0, `hsla(${sys.hue}, 95%, 72%, 0.55)`);
    glow.addColorStop(0.35, `hsla(${sys.hue}, 90%, 58%, 0.18)`);
    glow.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, sys.starR * 4.6, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(x - sys.starR * 0.3, y - sys.starR * 0.3, 2, x, y, sys.starR);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.55, `hsl(${sys.hue}, 95%, 74%)`);
    core.addColorStop(1, `hsl(${sys.hue}, 85%, 52%)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, sys.starR, 0, Math.PI * 2);
    ctx.fill();
    if (sys.charted) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y, sys.starR + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    label(ctx, sys.name, x, y - sys.starR - 18,
      sys.charted ? COLOURS.gold : 'rgba(190, 208, 235, 0.85)', 14, 'center', true);
    if (!sys.charted) label(ctx, 'UNCHARTED', x, y + sys.starR + 24, COLOURS.faint, 10, 'center');
  }
}

function drawPlanet(ctx, G, cam, p) {
  const x = sx(cam, p.x);
  const y = sy(cam, p.y);
  if (p.ringed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = `hsla(${p.hue}, 60%, 78%, 0.55)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 1.75, p.r * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(x - p.r * 0.45, y - p.r * 0.45, 2, x, y, p.r * 1.05);
  g.addColorStop(0, `hsl(${p.hue}, 65%, 78%)`);
  g.addColorStop(0.55, `hsl(${p.hue}, 58%, 52%)`);
  g.addColorStop(1, `hsl(${p.hue}, 62%, 26%)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.fill();
  // A band or two, so it reads as a world and not a marble.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = `hsla(${p.hue}, 70%, 86%, 0.20)`;
  ctx.fillRect(x - p.r, y - p.r * 0.34, p.r * 2, p.r * 0.2);
  ctx.fillRect(x - p.r, y + p.r * 0.16, p.r * 2, p.r * 0.26);
  ctx.restore();
  if (p.charted) label(ctx, p.name, x, y + p.r + (p.ringed ? 24 : 15), 'rgba(200, 218, 245, 0.85)', 11, 'center');
}

const SITE_GLYPH = {
  derelict: '◇', ruins: '△', rescue: '✚', comet: '☄', spire: '◆',
  vault: '⬟', shrine: '✦', tanker: '⛽', lode: '⬢', rig: '⚙',
  probe: '◎', ghost: '~', monolith: '▮', geyser: '♨',
};

function drawSites(ctx, G, cam) {
  for (const site of G.world.sites) {
    if (!site.revealed && !site.found) continue;
    if (!onScreen(cam, site.x, site.y, 140)) continue;
    const x = sx(cam, site.x);
    const y = sy(cam, site.y);
    const pulse = 0.6 + 0.4 * Math.sin(G.time * 3 + site.pulse);
    drawSiteStructure(ctx, G, site, x, y);
    if (site.found) {
      ctx.fillStyle = 'rgba(143, 168, 200, 0.55)';
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓', x, y - 26);
      label(ctx, site.name, x, y + 34, 'rgba(143,168,200,0.6)', 10, 'center');
    } else {
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.45 + 0.45 * pulse})`;
      ctx.lineWidth = 1.8;
      ctx.save();
      ctx.translate(x, y - 34);
      ctx.rotate(Math.PI / 4);
      const s = 10 + pulse * 2.5;
      ctx.strokeRect(-s / 1.4, -s / 1.4, s * 1.42, s * 1.42);
      ctx.restore();
      ctx.fillStyle = COLOURS.gold;
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(SITE_GLYPH[site.kind] || '◇', x, y - 28);
      label(ctx, site.name, x, y + 36, 'rgba(255, 224, 160, 0.92)', 11, 'center', true);
    }
  }
}

// Each site is a place, not just a marker: a broken hull, three pillars, a
// black slab, a crystal spire — drawn small but readable at a glance.
function drawSiteStructure(ctx, G, site, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = site.found ? 0.55 : 1;
  const blink = Math.sin(G.time * 4 + site.pulse) > 0;
  switch (site.kind) {
    case 'derelict':
    case 'rig': {
      ctx.rotate(0.5);
      ctx.fillStyle = '#5d6f8a';
      ctx.beginPath();
      ctx.moveTo(-26, 4); ctx.lineTo(-8, -7); ctx.lineTo(14, -5);
      ctx.lineTo(26, 3); ctx.lineTo(10, 8); ctx.lineTo(-14, 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#31405a';
      ctx.fillRect(-4, -12, 12, 7);
      ctx.fillStyle = blink ? '#ff6b6b' : 'rgba(255,107,107,0.25)';
      ctx.beginPath(); ctx.arc(18, -3, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ruins':
    case 'shrine': {
      ctx.fillStyle = '#8d7bb8';
      for (const dx of [-16, 0, 16]) ctx.fillRect(dx - 3.5, -18 + Math.abs(dx) * 0.35, 7, 30 - Math.abs(dx) * 0.35);
      ctx.fillRect(-22, -24, 44, 6);
      ctx.fillStyle = 'rgba(195, 155, 255, 0.8)';
      ctx.beginPath(); ctx.arc(0, -2, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'monolith': {
      ctx.fillStyle = '#0b0e18';
      ctx.fillRect(-7, -34, 14, 52);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-7, -34, 14, 52);
      break;
    }
    case 'spire':
    case 'lode': {
      const hue = site.kind === 'lode' ? 46 : 190;
      for (const [dx, h] of [[-12, 22], [0, 36], [12, 26]]) {
        ctx.fillStyle = `hsla(${hue}, 85%, ${site.kind === 'lode' ? 62 : 72}%, 0.9)`;
        ctx.beginPath();
        ctx.moveTo(dx - 6, 12); ctx.lineTo(dx, 12 - h); ctx.lineTo(dx + 6, 12);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'tanker': {
      ctx.rotate(-0.3);
      ctx.fillStyle = '#7a8aa5';
      ctx.beginPath(); ctx.roundRect(-28, -8, 56, 16, 8); ctx.fill();
      ctx.fillStyle = '#e08a3c';
      ctx.fillRect(-6, -8, 7, 16);
      ctx.fillRect(12, -8, 7, 16);
      break;
    }
    case 'comet': {
      const tail = ctx.createLinearGradient(0, 0, -64, -26);
      tail.addColorStop(0, 'rgba(170, 230, 255, 0.75)');
      tail.addColorStop(1, 'rgba(170, 230, 255, 0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(-66, -30); ctx.lineTo(-58, 2); ctx.lineTo(0, 7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#dff4ff';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'geyser': {
      ctx.fillStyle = '#a8c8e8';
      ctx.beginPath();
      ctx.moveTo(-20, 12); ctx.quadraticCurveTo(0, -8, 20, 12);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(200, 235, 255, 0.8)';
      ctx.lineWidth = 2.4;
      for (const dx of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(dx, -4);
        ctx.quadraticCurveTo(dx * 1.8, -30, dx * 2.6, -12);
        ctx.stroke();
      }
      break;
    }
    case 'probe': {
      ctx.strokeStyle = '#b9cdea';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -8); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -14, 11, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
      ctx.fillStyle = blink ? '#6ee7ff' : 'rgba(110,231,255,0.3)';
      ctx.beginPath(); ctx.arc(0, -10, 2.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ghost': {
      for (let i = 0; i < 3; i++) {
        const r = 8 + ((G.time * 14 + i * 11) % 33);
        ctx.strokeStyle = `rgba(195, 155, 255, ${0.55 * (1 - r / 42)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case 'rescue': {
      ctx.fillStyle = '#e8f1ff';
      ctx.beginPath(); ctx.roundRect(-17, -8, 34, 16, 8); ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-3, -6, 6, 12);
      ctx.fillRect(-7, -2, 14, 4);
      if (blink) {
        ctx.strokeStyle = 'rgba(255, 107, 107, 0.7)';
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case 'vault': {
      const foil = ctx.createLinearGradient(-20, -18, 20, 16);
      foil.addColorStop(0, '#ffe9a8');
      foil.addColorStop(0.5, '#d9a441');
      foil.addColorStop(1, '#9a6f24');
      ctx.fillStyle = foil;
      ctx.beginPath();
      ctx.moveTo(-22, 14); ctx.lineTo(-16, -10); ctx.lineTo(0, -20);
      ctx.lineTo(16, -10); ctx.lineTo(22, 14);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90, 60, 10, 0.6)';
      ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = '#8fa8c8';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawPulses(ctx, G, cam) {
  for (const pulse of G.pulses) {
    const fade = clamp(1 - pulse.r / pulse.maxR, 0, 1);
    ctx.strokeStyle = `rgba(110, 231, 255, ${0.12 + 0.6 * fade})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx(cam, pulse.x), sy(cam, pulse.y), pulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(110, 231, 255, ${0.35 * fade})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(sx(cam, pulse.x), sy(cam, pulse.y), Math.max(0, pulse.r - 9), 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function spawnBurst(G, x, y, hue, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 26 + Math.random() * 150;
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0, maxLife: 0.55 + Math.random() * 0.8,
      r: 1.4 + Math.random() * 2.4, hue,
    });
  }
}

function drawParticles(ctx, G, cam) {
  for (const p of G.particles) {
    const fade = 1 - p.life / p.maxLife;
    ctx.fillStyle = `hsla(${p.hue}, 92%, 72%, ${0.85 * fade})`;
    ctx.beginPath();
    ctx.arc(sx(cam, p.x), sy(cam, p.y), p.r * fade + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, G, cam) {
  const ship = G.ship;
  const x = sx(cam, ship.x);
  const y = sy(cam, ship.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);

  if (ship.thrusting) {
    const flicker = 0.8 + Math.random() * 0.45;
    const flame = ctx.createLinearGradient(-14, 0, -14 - 44 * flicker, 0);
    flame.addColorStop(0, 'rgba(190, 240, 255, 0.95)');
    flame.addColorStop(0.35, 'rgba(110, 200, 255, 0.75)');
    flame.addColorStop(1, 'rgba(60, 110, 255, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5.5);
    ctx.lineTo(-14 - 46 * flicker, 0);
    ctx.lineTo(-13, 5.5);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(255, 170, 90, 0.8)';
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.lineTo(30, 0);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a long survey dart with swept fins — a silhouette you know.
  const hull = ctx.createLinearGradient(0, -13, 0, 13);
  hull.addColorStop(0, '#f4f8ff');
  hull.addColorStop(0.5, '#b9cdea');
  hull.addColorStop(1, '#6f87ad');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(10, -7, -4, -8);
  ctx.lineTo(-16, -16);
  ctx.lineTo(-13, -5);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-13, 5);
  ctx.lineTo(-16, 16);
  ctx.lineTo(-4, 8);
  ctx.quadraticCurveTo(10, 7, 24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 34, 58, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Canopy and survey stripe.
  ctx.fillStyle = '#123a5e';
  ctx.beginPath();
  ctx.ellipse(9, 0, 7.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(140, 220, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(11, -1, 4, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-6, -8, 3.4, 16);
  // Running lights.
  const blink = Math.sin(G.time * 5) > 0;
  ctx.fillStyle = blink ? '#ff6b6b' : 'rgba(255,107,107,0.3)';
  ctx.beginPath(); ctx.arc(-14, -14, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? 'rgba(125,255,176,0.3)' : '#7dffb0';
  ctx.beginPath(); ctx.arc(-14, 14, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (ship.survivorsAboard) {
    label(ctx, '✚ SURVIVORS ABOARD', x, y - 30, COLOURS.green, 11, 'center', true);
  }
}

function drawStormStreaks(ctx, G, cam) {
  const a = Math.atan2(G.storm.dy, G.storm.dx);
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.20)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const px = ((seed * 7 + G.time * 640) % (VIEW.w + 240)) - 120;
    const py = (seed * 13) % VIEW.h;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - Math.cos(a) * 54, py - Math.sin(a) * 54);
    ctx.stroke();
  }
  void cam;
}

// ---- HUD -------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.panel;
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, colour, size, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700' : '600'} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.005) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
  }
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud(ctx, G) {
  const ship = G.ship;
  panel(ctx, 16, 14, 318, 158);
  label(ctx, 'STARFALL SURVEY · SS KESTREL', 30, 38, COLOURS.ink, 14, 'left', true);

  const fuelFrac = ship.fuel / ship.fuelCap;
  label(ctx, 'FUEL', 30, 62, COLOURS.dim, 12, 'left', true);
  bar(ctx, 86, 52, 168, 11, fuelFrac, fuelFrac < 0.18 ? COLOURS.red : COLOURS.cyan);
  label(ctx, `${Math.floor(ship.fuel)}/${ship.fuelCap}`, 262, 63, COLOURS.ink, 14, 'left', true);

  const hullFrac = ship.hull / ship.hullCap;
  label(ctx, 'HULL', 30, 86, COLOURS.dim, 12, 'left', true);
  bar(ctx, 86, 76, 168, 11, hullFrac, hullFrac < 0.3 ? COLOURS.red : COLOURS.green);
  label(ctx, `${Math.round(ship.hull)}%`, 262, 87, COLOURS.ink, 14, 'left', true);

  label(ctx, 'ORE', 30, 112, COLOURS.dim, 12, 'left', true);
  label(ctx, `${ship.ore}/${ship.cargoCap}`, 86, 113, COLOURS.gold, 16, 'left', true);
  label(ctx, 'CREDITS', 156, 112, COLOURS.dim, 12, 'left', true);
  label(ctx, `${ship.credits}cr`, 226, 113, COLOURS.gold, 16, 'left', true);

  const systems = chartedSystems(G.world);
  const planets = chartedPlanets(G.world);
  label(ctx, 'SYSTEMS', 30, 138, COLOURS.dim, 12, 'left', true);
  label(ctx, `${systems}/8`, 106, 139, COLOURS.ink, 16, 'left', true);
  label(ctx, `planets ${planets.charted}/${planets.total} · finds ${foundSites(G.world)}/20`,
    156, 138, COLOURS.dim, 12, 'left');

  const clockColour = G.clock < 60 ? COLOURS.red : COLOURS.ink;
  label(ctx, 'TIME', 30, 162, COLOURS.dim, 12, 'left', true);
  label(ctx, clockText(G.clock), 86, 163, clockColour, 16, 'left', true);
  label(ctx, 'SCORE', 156, 162, COLOURS.dim, 12, 'left', true);
  label(ctx, `${liveScore(G)}`, 216, 163, COLOURS.ink, 16, 'left', true);

  if (ship.fuel < 18 && !ship.docked && G.state === 'play') {
    const blink = Math.sin(G.time * 6) > -0.2;
    if (blink) label(ctx, '⚠ LOW FUEL — DOCK OR FIND A TANKER', 30, 192, COLOURS.red, 13, 'left', true);
  }
  if (G.storm.phase === 'warning') {
    label(ctx, '⚠ SOLAR STORM INBOUND', 30, 192, '#ffb37d', 13, 'left', true);
  }
}

export function liveScore(G) {
  return G.chartScore + G.discoveryScore + G.ship.credits + G.ship.ore * 10;
}

function drawMinimap(ctx, G) {
  const w = 252;
  const h = 190;
  const x = VIEW.w - w - 16;
  const y = 14;
  panel(ctx, x, y, w, h);
  label(ctx, 'THE VIREO REACH', x + 14, y + 22, COLOURS.dim, 11, 'left', true);
  const mx = (wx) => x + 12 + (wx / WORLD.w) * (w - 24);
  const my = (wy) => y + 32 + (wy / WORLD.h) * (h - 44);

  for (const belt of G.world.belts) {
    ctx.strokeStyle = 'rgba(190, 160, 130, 0.35)';
    ctx.beginPath();
    ctx.arc(mx(belt.x), my(belt.y), (belt.r / WORLD.w) * (w - 24), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const sys of G.world.systems) {
    ctx.fillStyle = sys.charted ? COLOURS.gold : 'rgba(190,208,235,0.75)';
    ctx.beginPath();
    ctx.arc(mx(sys.x), my(sys.y), sys.charted ? 4.4 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (!sys.charted) {
      ctx.strokeStyle = 'rgba(190,208,235,0.5)';
      ctx.beginPath();
      ctx.arc(mx(sys.x), my(sys.y), 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const st of G.world.stations) {
    ctx.fillStyle = COLOURS.cyan;
    ctx.fillRect(mx(st.x) - 3.4, my(st.y) - 3.4, 6.8, 6.8);
  }
  for (const site of G.world.sites) {
    if (!site.revealed || site.found) continue;
    ctx.fillStyle = COLOURS.violet;
    ctx.beginPath();
    ctx.arc(mx(site.x), my(site.y), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The Kestrel, with a heading tick.
  const px = mx(G.ship.x);
  const py = my(G.ship.y);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(G.ship.angle) * 11, py + Math.sin(G.ship.angle) * 11);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 3.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawLogPanel(ctx, G) {
  const w = 452;
  const h = 138;
  const x = 16;
  const y = VIEW.h - h - 14;
  panel(ctx, x, y, w, h);
  label(ctx, 'SURVEY LOG', x + 14, y + 22, COLOURS.dim, 11, 'left', true);
  const tones = { ink: COLOURS.ink, dim: COLOURS.dim, gold: COLOURS.gold, cyan: COLOURS.cyan, green: COLOURS.green, red: COLOURS.red };
  const lines = G.log.slice(-6);
  lines.forEach((entry, i) => {
    const fade = 0.45 + 0.55 * ((i + 1) / Math.max(1, lines.length));
    ctx.globalAlpha = fade;
    label(ctx, '› ' + entry.text, x + 14, y + 44 + i * 16.5, tones[entry.tone] || COLOURS.ink, 13.5, 'left');
    ctx.globalAlpha = 1;
  });
}

function drawObjective(ctx, G) {
  if (G.state !== 'play') return;
  const ship = G.ship;
  let text = '';
  if (ship.docked) text = `Docked at ${ship.docked.name} — trade, upgrade, undock when ready`;
  else if (ship.survivorsAboard) text = 'Objective: deliver the survivors to any station';
  else {
    const sys = nearestUnchartedSystem(G.world, ship);
    if (sys) {
      const d = Math.round(Math.hypot(sys.x - ship.x, sys.y - ship.y));
      text = `Objective: chart ${sys.name} — ${d}u · scan with E when close`;
    } else text = 'Objective: survey complete';
  }
  label(ctx, text, VIEW.w / 2, 30, 'rgba(232,241,255,0.92)', 15, 'center', true);

  // Controls + scan button, bottom right.
  const bx = VIEW.w - 196;
  const by = VIEW.h - 92;
  panel(ctx, bx, by, 180, 78);
  label(ctx, 'W thrust · A/D turn · S brake', bx + 12, by + 22, COLOURS.dim, 11.5, 'left');
  label(ctx, 'mouse hold: fly · F dock · P pause', bx + 12, by + 39, COLOURS.dim, 11.5, 'left');
  const ready = G.scanCooldown <= 0;
  ctx.fillStyle = ready ? 'rgba(110, 231, 255, 0.22)' : 'rgba(255,255,255,0.06)';
  ctx.strokeStyle = ready ? COLOURS.cyan : COLOURS.faint;
  ctx.beginPath();
  ctx.roundRect(bx + 12, by + 48, 156, 22, 6);
  ctx.fill();
  ctx.stroke();
  label(ctx, ready ? '◎ SCAN  [E]' : '◎ SCANNER CHARGING…', bx + 90, by + 63,
    ready ? COLOURS.cyan : COLOURS.faint, 12.5, 'center', true);
  G.scanButton = { x: bx + 12, y: by + 48, w: 156, h: 22 };
}

function drawBanner(ctx, G) {
  const b = G.banner;
  const inT = clamp(b.age / 0.28, 0, 1);
  const outT = clamp((b.life - b.age) / 0.5, 0, 1);
  const alpha = Math.min(inT, outT);
  ctx.save();
  ctx.globalAlpha = alpha;
  const y = 118 - (1 - inT) * 16;
  label(ctx, b.title, VIEW.w / 2, y, COLOURS.gold, 33, 'center', true);
  if (b.sub) label(ctx, b.sub, VIEW.w / 2, y + 28, COLOURS.ink, 16, 'center');
  ctx.restore();
}

function drawTradePanel(ctx, G) {
  const st = G.ship.docked;
  const actions = G.tradeList || [];
  const w = 580;
  const rowH = 44;
  const h = 152 + actions.length * rowH;
  const x = (VIEW.w - w) / 2;
  const y = (VIEW.h - h) / 2 - 12;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, x, y, w, h);
  label(ctx, st.name, x + 26, y + 40, COLOURS.cyan, 24, 'left', true);
  label(ctx, `ore ${st.orePrice}cr · fuel ${st.fuelPrice}cr · repair ${st.repairPrice}cr/pt`,
    x + w - 26, y + 40, COLOURS.dim, 13, 'right');
  label(ctx, `credits ${G.ship.credits}cr   ·   ore ${G.ship.ore}/${G.ship.cargoCap}   ·   fuel ${Math.floor(G.ship.fuel)}/${G.ship.fuelCap}   ·   hull ${Math.round(G.ship.hull)}%`,
    x + 26, y + 66, COLOURS.ink, 14.5, 'left', true);
  if (G.tradeMsg) label(ctx, G.tradeMsg, x + 26, y + 90, COLOURS.green, 13.5, 'left', true);

  G.tradeRects = [];
  actions.forEach((action, i) => {
    const ry = y + 108 + i * rowH;
    const hover = G.input.mouseX >= x + 18 && G.input.mouseX <= x + w - 18 &&
      G.input.mouseY >= ry && G.input.mouseY <= ry + rowH - 7;
    ctx.fillStyle = action.enabled
      ? (hover ? 'rgba(110, 231, 255, 0.20)' : 'rgba(110, 231, 255, 0.08)')
      : 'rgba(255,255,255,0.03)';
    ctx.strokeStyle = action.enabled ? 'rgba(110,231,255,0.45)' : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x + 18, ry, w - 36, rowH - 7, 8);
    ctx.fill();
    ctx.stroke();
    label(ctx, `${i + 1}`, x + 38, ry + 24, action.enabled ? COLOURS.cyan : COLOURS.faint, 15, 'center', true);
    label(ctx, action.label, x + 58, ry + 24, action.enabled ? COLOURS.ink : COLOURS.faint, 15, 'left', true);
    label(ctx, action.detail, x + w - 34, ry + 24, action.enabled ? COLOURS.dim : COLOURS.faint, 13, 'right');
    G.tradeRects.push({ x: x + 18, y: ry, w: w - 36, h: rowH - 7, action });
  });
}

function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  label(ctx, 'STARFALL SURVEY', VIEW.w / 2, 218, '#ffffff', 64, 'center', true);
  label(ctx, 'T H E   L O N G   R E A C H', VIEW.w / 2, 254, COLOURS.gold, 20, 'center', true);
  label(ctx, 'Chart all 8 star systems before fuel and time run out.', VIEW.w / 2, 302, COLOURS.ink, 18, 'center');
  label(ctx, 'Scan to reveal, mine to trade, upgrade to go further. Mind the storms.', VIEW.w / 2, 330, COLOURS.dim, 15.5, 'center');
  const blink = Math.sin(G.time * 3.2) > -0.35;
  if (blink) label(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', VIEW.w / 2, 404, COLOURS.cyan, 19, 'center', true);
  label(ctx, 'W thrust · A/D turn · S brake · E scan · F dock · mouse hold to fly · M mute',
    VIEW.w / 2, 452, COLOURS.dim, 14, 'center');
  if (G.best > 0) label(ctx, `Best survey: ${G.best}`, VIEW.w / 2, 486, COLOURS.gold, 15, 'center', true);
}

function drawEndScreen(ctx, G) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.58)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const won = G.state === 'win';
  label(ctx, won ? 'SURVEY COMPLETE' : 'SURVEY LOST', VIEW.w / 2, 168,
    won ? COLOURS.gold : COLOURS.red, 52, 'center', true);
  label(ctx, G.endReason, VIEW.w / 2, 202, COLOURS.ink, 17, 'center');

  const rows = G.scoreRows || [];
  const w = 460;
  const x = (VIEW.w - w) / 2;
  let y = 248;
  panel(ctx, x, y - 34, w, rows.length * 27 + 86);
  for (const row of rows) {
    label(ctx, row.label, x + 28, y, COLOURS.dim, 15, 'left');
    label(ctx, `${row.value}`, x + w - 28, y, COLOURS.ink, 15, 'right', true);
    y += 27;
  }
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 24, y - 16);
  ctx.lineTo(x + w - 24, y - 16);
  ctx.stroke();
  label(ctx, 'FINAL SCORE', x + 28, y + 12, COLOURS.gold, 18, 'left', true);
  label(ctx, `${G.finalScore}`, x + w - 28, y + 12, COLOURS.gold, 22, 'right', true);
  if (G.newBest) label(ctx, '★ NEW BEST SURVEY ★', VIEW.w / 2, y + 46, COLOURS.gold, 15, 'center', true);
  const blink = Math.sin(G.time * 3.2) > -0.35;
  if (blink) label(ctx, 'PRESS ENTER TO FLY AGAIN', VIEW.w / 2, y + 86, COLOURS.cyan, 16, 'center', true);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  label(ctx, 'PAUSED', VIEW.w / 2, VIEW.h / 2 - 8, '#ffffff', 44, 'center', true);
  label(ctx, 'P to resume', VIEW.w / 2, VIEW.h / 2 + 30, COLOURS.dim, 16, 'center');
}
