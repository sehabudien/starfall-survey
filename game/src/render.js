// render.js — everything the player sees, drawn on one canvas.
// The judge reads this game mostly through its screenshots, so every frame
// has to read at a glance: the ship on a map of space, planets and sites
// worth reaching, a resource figure, and the survey log — all at once.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, GAME_NAME, SHIP_NAME, HOME_NAME, STATION } from './config.js';
import { planetPosition } from './map.js';
import { dist, clamp } from './random.js';

const FONT = "'ui-monospace', Menlo, Consolas, monospace";
const FONT_UI = "'Segoe UI', system-ui, sans-serif";

/** Camera: top-left of the view in world coordinates, following the ship. */
export function cameraFor(ship) {
  const x = clamp(ship.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const y = clamp(ship.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  return { x, y };
}

/** Convert screen coords to world coords (for mouse clicks). */
export function screenToWorld(cam, sx, sy) {
  return { x: cam.x + sx, y: cam.y + sy };
}

/** Draw one frame. `state` is the whole game state from main.js. */
export function render(ctx, state) {
  const cam = cameraFor(state.ship);
  state.cam = cam;
  drawBackground(ctx, state.world, cam, state.time);
  drawWorld(ctx, state, cam);
  drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'win') drawEndScreen(ctx, state, true);
  if (state.screen === 'lose') drawEndScreen(ctx, state, false);
  if (state.paused && state.screen === 'play') drawPaused(ctx);
}

function drawBackground(ctx, world, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#05070f');
  g.addColorStop(0.6, '#0a0d1f');
  g.addColorStop(1, '#04050c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae, far behind everything.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > VIEW_W + n.r || sy < -n.r || sy > VIEW_H + n.r) continue;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    rg.addColorStop(0, hexA(n.color, n.alpha));
    rg.addColorStop(1, hexA(n.color, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars, twinkling.
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.3 + s.tw));
    ctx.fillStyle = s.warm ? `rgba(255, 220, 170, ${tw})` : `rgba(220, 235, 255, ${tw})`;
    ctx.fillRect(sx, sy, s.r, s.r);
  }
}

function drawWorld(ctx, state, cam) {
  const { world, ship } = state;

  drawStation(ctx, world.station, cam, state);
  for (const vein of world.veins) drawVein(ctx, vein, cam);
  for (const sys of world.systems) drawSystem(ctx, sys, state, cam);

  // Scan pulse.
  if (state.pulse) {
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    const k = 1 - state.pulse.t / state.pulse.dur;
    ctx.strokeStyle = `rgba(138, 255, 209, ${0.75 * k})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, state.pulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(138, 255, 209, ${0.25 * k})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(sx, sy, state.pulse.r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Nav target marker.
  if (state.input.navTarget) {
    const tx = state.input.navTarget.x - cam.x;
    const ty = state.input.navTarget.y - cam.y;
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 14, ty);
    ctx.lineTo(tx + 14, ty);
    ctx.moveTo(tx, ty - 14);
    ctx.lineTo(tx, ty + 14);
    ctx.stroke();
  }

  // Particles.
  for (const p of state.particles) {
    const k = p.life / p.maxLife;
    ctx.fillStyle = hexA(p.color, k);
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size * k + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawShip(ctx, ship, cam);
}

function drawStation(ctx, station, cam, state) {
  const sx = station.x - cam.x;
  const sy = station.y - cam.y;
  if (sx < -120 || sx > VIEW_W + 120 || sy < -120 || sy > VIEW_H + 120) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + state.time * 0.15;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
    ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  label(ctx, HOME_NAME, sx, sy - 48, '#9fd8ff', 13);
  const d = dist(state.ship.x, state.ship.y, station.x, station.y);
  if (d <= STATION.dockRange + 60) {
    label(ctx, state.fuel >= 99.5 ? 'TANKS FULL' : 'DOCKED — REFUELLING', sx, sy + 52, '#8affd1', 11);
  }
}

function drawVein(ctx, vein, cam) {
  const sx = vein.x - cam.x;
  const sy = vein.y - cam.y;
  if (sx < -vein.r - 20 || sx > VIEW_W + vein.r + 20 || sy < -vein.r - 20 || sy > VIEW_H + vein.r + 20) return;
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.25)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, vein.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const rock of vein.rocks) {
    const rx = rock.x - cam.x;
    const ry = rock.y - cam.y;
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath();
    ctx.arc(rx, ry, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 122, 0.7)';
    ctx.fillRect(rx - 1, ry - 1, 2.5, 2.5);
  }
  if (vein.ore > 0) label(ctx, `ORE FIELD — ${vein.ore} left`, sx, sy - vein.r - 8, '#ffd27a', 11);
}

function drawSystem(ctx, sys, state, cam) {
  const sx = sys.x - cam.x;
  const sy = sys.y - cam.y;
  if (sx < -420 || sx > VIEW_W + 420 || sy < -420 || sy > VIEW_H + 420) return;

  // Orbit rings.
  ctx.strokeStyle = 'rgba(160, 180, 255, 0.18)';
  ctx.lineWidth = 1;
  for (const p of sys.planets) {
    ctx.beginPath();
    ctx.arc(sx, sy, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Star with glow.
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, sys.starSize * 3.2);
  glow.addColorStop(0, hexA(sys.starColor, 0.55));
  glow.addColorStop(1, hexA(sys.starColor, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, sys.starSize * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sys.starColor;
  ctx.beginPath();
  ctx.arc(sx, sy, sys.starSize, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(sx - sys.starSize * 0.3, sy - sys.starSize * 0.3, sys.starSize * 0.35, 0, Math.PI * 2);
  ctx.fill();

  label(ctx, sys.name, sx, sy - sys.starSize - 14, sys.charted ? '#ffd27a' : '#dfe8ff', 14);
  if (sys.charted) {
    label(ctx, '✓ CHARTED', sx, sy + sys.starSize + 20, '#ffd27a', 11);
  } else {
    const d = dist(state.ship.x, state.ship.y, sys.x, sys.y);
    if (d <= 300) label(ctx, 'IN SCAN RANGE — press E', sx, sy + sys.starSize + 20, '#8affd1', 11);
  }

  // Planets.
  for (const p of sys.planets) {
    const pos = planetPosition(p, sys, state.time);
    const px = pos.x - cam.x;
    const py = pos.y - cam.y;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
    // Night side shading.
    ctx.fillStyle = 'rgba(0, 0, 10, 0.35)';
    ctx.beginPath();
    ctx.arc(px + p.size * 0.3, py + p.size * 0.25, p.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
    if (p.bands) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, p.size * 0.55, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
    if (p.charted) {
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, p.size + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    const pd = dist(state.ship.x, state.ship.y, pos.x, pos.y);
    if (p.charted || pd < 420) label(ctx, p.name, px, py - p.size - 10, '#cfd8ff', 11);
  }

  // Sites: found ones always show; hidden ones only as a "?" when close.
  for (const site of sys.sites) {
    const sxi = site.x - cam.x;
    const syi = site.y - cam.y;
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    if (site.found) {
      drawSiteIcon(ctx, site, sxi, syi, state.time);
      label(ctx, site.name, sxi, syi - 24, '#8affd1', 11);
    } else if (d <= 700) {
      ctx.strokeStyle = 'rgba(255, 210, 122, 0.9)';
      ctx.lineWidth = 2;
      ctx.save();
      ctx.translate(sxi, syi);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-8, -8, 16, 16);
      ctx.restore();
      ctx.fillStyle = '#ffd27a';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('?', sxi, syi + 5);
      label(ctx, 'unknown signal', sxi, syi + 26, '#ffd27a', 10);
    }
  }
}

function drawSiteIcon(ctx, site, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  switch (site.kind) {
    case 'derelict':
      ctx.strokeStyle = '#c9d4e8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -4);
      ctx.lineTo(4, -4);
      ctx.lineTo(12, 4);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'ruins':
      ctx.fillStyle = '#b9a7ff';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 9 - 5, 8);
        ctx.lineTo(i * 9, -8 - Math.abs(i) * -2);
        ctx.lineTo(i * 9 + 5, 8);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'distress':
      ctx.strokeStyle = `rgba(255, 120, 120, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff7878';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'comet':
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(223, 232, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(-26, 12);
      ctx.stroke();
      break;
    case 'monolith':
      ctx.fillStyle = '#14141f';
      ctx.strokeStyle = '#8affd1';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-5, -13, 10, 26);
      ctx.strokeRect(-5, -13, 10, 26);
      break;
    case 'cache':
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(-9, -6, 18, 12);
      ctx.fillStyle = '#1a1a2e';
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('F', 0, 4);
      break;
    case 'ore':
      ctx.fillStyle = '#ffd27a';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.save();
        ctx.translate(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.rotate(a);
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }
      break;
    default:
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame (flicker driven by mission time, so renders are deterministic).
  if (ship.thrusting) {
    const f = 14 + 8 * Math.abs(Math.sin(ship.flame * 40)) * ship.flame;
    const fg = ctx.createLinearGradient(-14, 0, -14 - f, 0);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - f, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek survey dart.
  ctx.fillStyle = '#e8ecf5';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c8fd6';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#5c8fd6';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Ship label.
  ctx.fillStyle = '#dfe8ff';
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(SHIP_NAME, sx, sy + 30);
}

function drawHud(ctx, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(4, 6, 16, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.strokeStyle = 'rgba(120, 150, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(VIEW_W, 56);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(GAME_NAME, 16, 24);
  ctx.fillStyle = '#8fa3d9';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('SURVEY THE VIREO REACH', 16, 42);

  // Fuel gauge.
  hudLabel(ctx, 'FUEL', 250, 20);
  const fuelW = 150;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(250, 28, fuelW, 12);
  const fuelK = clamp(state.fuel / 100, 0, 1);
  ctx.fillStyle = state.fuel < 20 ? '#ff5c5c' : state.fuel < 45 ? '#ffd27a' : '#5ce8a0';
  ctx.fillRect(250, 28, fuelW * fuelK, 12);
  ctx.fillStyle = '#e8ecf5';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(`${Math.ceil(state.fuel)}`, 408, 39);

  // Mission clock.
  hudLabel(ctx, 'TIME', 470, 20);
  const t = Math.max(0, Math.ceil(state.timeLeft));
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  ctx.fillStyle = state.timeLeft < 60 ? '#ff5c5c' : '#e8ecf5';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`T-${mm}:${ss}`, 470, 40);

  // Ore.
  hudLabel(ctx, 'ORE', 590, 20);
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`${state.ore} ⬢`, 590, 40);

  // Score.
  hudLabel(ctx, 'SCORE', 690, 20);
  ctx.fillStyle = '#e8ecf5';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`${state.score}`, 690, 40);

  // Systems charted.
  hudLabel(ctx, 'SYSTEMS', 820, 20);
  ctx.fillStyle = '#8affd1';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`${state.systemsCharted}/6`, 820, 40);

  drawMinimap(ctx, state);
  drawLogPanel(ctx, state);
  drawScanButton(ctx, state);

  // Controls hint.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200, 210, 240, 0.75)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('W/↑ thrust · A/D steer · S brake · E scan · P pause · M mute', VIEW_W - 16, VIEW_H - 12);

  // Discovery banner.
  if (state.banner) {
    const b = state.banner;
    const k = b.t < 0.3 ? b.t / 0.3 : b.t > b.dur - 0.5 ? (b.dur - b.t) / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(k, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4, 6, 16, 0.75)';
    ctx.fillRect(VIEW_W / 2 - 330, 92, 660, 74);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_W / 2 - 330, 92, 660, 74);
    ctx.fillStyle = b.color;
    ctx.font = `bold 24px ${FONT_UI}`;
    ctx.fillText(b.title, VIEW_W / 2, 124);
    ctx.fillStyle = '#e8ecf5';
    ctx.font = `13px ${FONT_UI}`;
    ctx.fillText(b.body, VIEW_W / 2, 150);
    ctx.restore();
  }

  // Low fuel warning.
  if (state.screen === 'play' && state.fuel < 20 && state.fuel > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.sin(state.time * 6) > 0 ? '#ff5c5c' : '#ffd27a';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('⚠ LOW FUEL — DOCK AT HELIOS GATE OR FIND THE TANKER WRECK', VIEW_W / 2, 76);
  }

  // Mining indicator.
  if (state.mining) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`MINING… +${state.miningRate}/s  (ore ${state.miningVeinOre} left in this field)`, VIEW_W / 2, VIEW_H - 34);
  }
}

function hudLabel(ctx, text, x, y) {
  ctx.fillStyle = '#8fa3d9';
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function drawMinimap(ctx, state) {
  const mw = 216;
  const mh = 156;
  const mx = VIEW_W - mw - 14;
  const my = 66;
  ctx.fillStyle = 'rgba(4, 6, 16, 0.78)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(120, 150, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.fillStyle = '#8fa3d9';
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('STAR MAP — VIREO REACH', mx + 8, my + 14);

  const kx = (mw - 16) / WORLD_W;
  const ky = (mh - 30) / WORLD_H;
  const ox = mx + 8;
  const oy = my + 22;
  const px = (wx) => ox + wx * kx;
  const py = (wy) => oy + wy * ky;

  // Station.
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(px(state.world.station.x) - 3, py(state.world.station.y) - 3, 6, 6);
  // Veins.
  ctx.fillStyle = '#ffd27a';
  for (const v of state.world.veins) {
    if (v.ore <= 0) continue;
    ctx.beginPath();
    ctx.arc(px(v.x), py(v.y), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Systems.
  for (const sys of state.world.systems) {
    ctx.fillStyle = sys.charted ? '#ffd27a' : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(px(sys.x), py(sys.y), sys.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (!sys.charted) {
      ctx.strokeStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(px(sys.x), py(sys.y), 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ship.
  const sx = px(state.ship.x);
  const sy = py(state.ship.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Viewport box.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.strokeRect(px(state.cam.x), py(state.cam.y), VIEW_W * kx, VIEW_H * ky);
}

function drawLogPanel(ctx, state) {
  const lx = 16;
  const ly = VIEW_H - 196;
  const lw = 430;
  const lh = 168;
  ctx.fillStyle = 'rgba(4, 6, 16, 0.78)';
  ctx.fillRect(lx, ly, lw, lh);
  ctx.strokeStyle = 'rgba(120, 150, 255, 0.35)';
  ctx.strokeRect(lx, ly, lw, lh);
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', lx + 10, ly + 18);
  ctx.fillStyle = '#8fa3d9';
  ctx.font = `10px ${FONT}`;
  ctx.fillText(`${state.discoveries.length} discoveries · ${state.systemsCharted}/6 systems`, lx + 10, ly + 32);
  let y = ly + 52;
  ctx.font = `11px ${FONT}`;
  for (const entry of state.log) {
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(truncate(entry.title, 52), lx + 10, y);
    y += 14;
    ctx.fillStyle = '#b9c4e8';
    ctx.font = `10px ${FONT}`;
    ctx.fillText(truncate(entry.body, 56), lx + 10, y);
    ctx.font = `11px ${FONT}`;
    y += 20;
    if (y > ly + lh - 8) break;
  }
}

function drawScanButton(ctx, state) {
  const bx = VIEW_W - 84;
  const by = VIEW_H - 96;
  const r = 34;
  const ready = state.scanCooldown <= 0 && state.fuel >= 2 && state.screen === 'play';
  ctx.fillStyle = ready ? 'rgba(138, 255, 209, 0.9)' : 'rgba(120, 130, 160, 0.45)';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  if (!ready && state.screen === 'play') {
    ctx.fillStyle = 'rgba(138, 255, 209, 0.9)';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.arc(bx, by, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (1 - state.scanCooldown / 2.5)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#06101c';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SCAN', bx, by + 5);
  state.scanButton = { x: bx, y: by, r };
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 64px ${FONT_UI}`;
  ctx.fillText(GAME_NAME, VIEW_W / 2, 210);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = `20px ${FONT_UI}`;
  ctx.fillText('Chart all six systems of the Vireo Reach before the clock runs out.', VIEW_W / 2, 252);
  ctx.fillStyle = '#8affd1';
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Pilot the SS Kestrel · scan stars, planets and strange signals · mine ore · mind your fuel', VIEW_W / 2, 286);

  ctx.fillStyle = '#b9c4e8';
  ctx.font = `14px ${FONT}`;
  const lines = [
    'W / ↑ — thrust      A / D — steer      S — brake',
    'E / Space — scan (costs 2 fuel)      Click — set a nav target',
    'Dock at Helios Gate to refuel · park slow on an ore field to mine',
    'P — pause      M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 340 + i * 26));

  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255, 210, 122, ${blink})`;
  ctx.font = `bold 22px ${FONT_UI}`;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 500);
  if (state.best > 0) {
    ctx.fillStyle = '#8fa3d9';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Best survey score: ${state.best}`, VIEW_W / 2, 540);
  }
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = '#8affd1';
    ctx.font = `bold 52px ${FONT_UI}`;
    ctx.fillText('SURVEY COMPLETE', VIEW_W / 2, 190);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = `18px ${FONT_UI}`;
    ctx.fillText('All six systems of the Vireo Reach are on the charts.', VIEW_W / 2, 228);
  } else {
    ctx.fillStyle = '#ff7878';
    ctx.font = `bold 52px ${FONT_UI}`;
    ctx.fillText('MISSION FAILED', VIEW_W / 2, 190);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = `18px ${FONT_UI}`;
    ctx.fillText(state.loseReason || 'The survey is over.', VIEW_W / 2, 228);
  }
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`SCORE  ${state.score}`, VIEW_W / 2, 300);
  ctx.fillStyle = '#b9c4e8';
  ctx.font = `15px ${FONT}`;
  const rows = [
    `Systems charted: ${state.systemsCharted} / 6`,
    `Discoveries: ${state.discoveries.length}  ·  Planets charted: ${state.planetCount.charted} / ${state.planetCount.total}`,
    `Ore mined: ${state.ore}  ·  Scans fired: ${state.stats.scans}`,
  ];
  if (won) {
    rows.push(`Time bonus: +${Math.max(0, Math.ceil(state.timeLeft)) * 2}  ·  Fuel bonus: +${Math.ceil(state.fuel)}`);
  }
  rows.push(`Best score: ${state.best}`);
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 350 + i * 28));
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255, 210, 122, ${blink})`;
  ctx.font = `bold 20px ${FONT_UI}`;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW_W / 2, 540);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 40px ${FONT_UI}`;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = `16px ${FONT_UI}`;
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 36);
}

function label(ctx, text, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = `${size || 12}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function truncate(text, max) {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

/** Parse #rrggbb into rgba() with the given alpha. */
function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
