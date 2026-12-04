// STARFALL SURVEY: THE LONG REACH — state machine and heartbeat.
// You are the survey ship SS Kestrel. Chart all eight systems of the Vireo
// Reach before the mission clock dies: scan to reveal, mine to trade, upgrade
// to go further, and mind the storms and the rocks. Deterministic world,
// fixed-step simulation, ?auto=1 flies itself, ?shot=1..4 stages the stills.

import { VIEW, WORLD, STEP, ECONOMY } from './config.js';
import { makeRng, clamp, dist } from './random.js';
import { buildWorld, advancePlanets, chartedSystems, foundSites } from './map.js';
import { newShip, flyShip, shipSpeed } from './ship.js';
import { fireScan, updatePulses, checkDiscoveries } from './scan.js';
import { canDock, dock, undock, tradeActions } from './trade.js';
import { newStorm, updateStorm, updateBelts } from './hazards.js';
import { addLog, showBanner, updateLogAndBanner, drainEvents } from './log.js';
import { makeAudio } from './audio.js';
import { attachInput, humanControl, newAutopilot, autopilotControl } from './input.js';
import { drawGame, spawnBurst, liveScore } from './render.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const AUTO = params.get('auto') === '1';
const SPEED = clamp(parseFloat(params.get('speed') || '1') || 1, 1, 12);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = makeAudio();

let G = null;

function newGame() {
  const rng = makeRng(WORLD.seed ^ 0x9e3779b9);
  G = {
    world: buildWorld(),
    ship: newShip(),
    storm: newStorm(rng),
    rng,
    state: 'title',
    paused: false,
    frozen: false,
    time: 0,
    clock: ECONOMY.missionSeconds,
    chartScore: 0,
    discoveryScore: 0,
    log: [],
    banner: null,
    particles: [],
    pulses: [],
    events: [],
    pressed: [],
    scanCooldown: 0,
    mineAcc: 0,
    camera: { x: WORLD.w / 2, y: WORLD.h / 2 + 160 },
    tradeList: [],
    tradeRects: [],
    tradeMsg: '',
    scanButton: null,
    auto: AUTO ? newAutopilot() : null,
    best: Number(localStorage.getItem('starfall-survey-best') || 0),
    finalScore: 0,
    scoreRows: [],
    endReason: '',
    newBest: false,
    lowFuelWarned: false,
  };
  attachInput(canvas, G);
  addLog(G, 'SS Kestrel departing Helios Gate. Survey begins.', 'cyan');
  addLog(G, 'Eight systems to chart. Scan [E] to reveal what hides.', 'dim');
  addLog(G, 'Ore sells at stations. Fuel is dearer the further out you go.', 'dim');
  return G;
}

function startRun() {
  const keepAuto = G.auto;
  newGame();
  G.auto = keepAuto;
  G.state = 'play';
  audio.unlock();
  showBanner(G, 'SURVEY THE VIREO REACH', 'chart all 8 systems before the clock dies');
}

function endRun(won, reason) {
  G.state = won ? 'win' : 'lose';
  G.endReason = reason;
  const ship = G.ship;
  const timeBonus = won ? Math.round(G.clock) * ECONOMY.scoreTimeBonus : 0;
  const fuelBonus = Math.floor(ship.fuel) * ECONOMY.scoreFuelBonus;
  const hullBonus = Math.round(ship.hull) * ECONOMY.scoreHullBonus;
  const cargoValue = ship.ore * 10;
  G.scoreRows = [
    { label: `Systems & planets charted (${chartedSystems(G.world)}/8)`, value: G.chartScore },
    { label: `Discoveries (${foundSites(G.world)}/20)`, value: G.discoveryScore },
    { label: 'Credits in hand', value: ship.credits },
    { label: 'Ore in hold', value: cargoValue },
    { label: 'Time bonus', value: timeBonus },
    { label: 'Fuel & hull bonus', value: fuelBonus + hullBonus },
  ];
  G.finalScore = G.scoreRows.reduce((sum, r) => sum + r.value, 0);
  G.newBest = G.finalScore > G.best;
  if (G.newBest) {
    G.best = G.finalScore;
    localStorage.setItem('starfall-survey-best', String(G.best));
  }
  audio.play(won ? 'win' : 'lose');
}

function handlePressed() {
  const pressed = G.pressed.splice(0);
  for (const code of pressed) {
    if (code === 'KeyM') {
      const muted = audio.toggleMute();
      addLog(G, muted ? 'Sound off.' : 'Sound on.', 'dim');
      continue;
    }
    if (G.state === 'title' && (code === 'Enter' || code === 'Space')) { startRun(); continue; }
    if ((G.state === 'win' || G.state === 'lose') && code === 'Enter') { startRun(); continue; }
    if (G.state !== 'play') continue;
    if (code === 'KeyP') { G.paused = !G.paused; continue; }
    if (G.paused) continue;
    if (code === 'KeyE' || code === 'Space') fireScan(G);
    if (code === 'KeyF') {
      if (G.ship.docked) undock(G);
      else {
        const station = canDock(G);
        if (station) dock(G, station);
        else addLog(G, 'No dock in reach — slow down inside a station ring.', 'dim');
      }
    }
    if (G.ship.docked && /^Digit[1-8]$/.test(code)) {
      const action = (G.tradeList || [])[Number(code.slice(5)) - 1];
      if (action && action.enabled) action.run();
    }
  }

  const click = G.input.clicked;
  if (click) {
    G.input.clicked = null;
    audio.unlock();
    if (G.state === 'title' || G.state === 'win' || G.state === 'lose') { startRun(); return; }
    if (G.state !== 'play' || G.paused) return;
    if (G.ship.docked) {
      for (const rect of G.tradeRects || []) {
        if (click.x >= rect.x && click.x <= rect.x + rect.w &&
            click.y >= rect.y && click.y <= rect.y + rect.h) {
          if (rect.action.enabled) rect.action.run();
          return;
        }
      }
    } else if (G.scanButton &&
        click.x >= G.scanButton.x && click.x <= G.scanButton.x + G.scanButton.w &&
        click.y >= G.scanButton.y && click.y <= G.scanButton.y + G.scanButton.h) {
      fireScan(G);
    }
  }
}

function mineStep(dt) {
  const ship = G.ship;
  if (ship.docked || shipSpeed(ship) > 46 || ship.ore >= ship.cargoCap) {
    G.mineAcc = 0;
    return;
  }
  for (const field of G.world.oreFields) {
    if (dist(ship.x, ship.y, field.x, field.y) < field.r) {
      G.mineAcc += dt;
      if (G.mineAcc >= 0.4) {
        G.mineAcc = 0;
        const got = Math.min(field.richness, ship.cargoCap - ship.ore);
        ship.ore += got;
        ship.minedTotal += got;
        audio.play('mine');
        spawnBurst(G, ship.x, ship.y, 46, 5);
        if (ship.ore >= ship.cargoCap) {
          addLog(G, 'Hold full of ore. A station will pay for this.', 'gold');
        }
      }
      return;
    }
  }
  G.mineAcc = 0;
}

function step(dt) {
  G.time += dt;
  advancePlanets(G.world, dt);
  updateLogAndBanner(G, dt);
  for (const p of G.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
  G.particles = G.particles.filter((p) => p.life < p.maxLife);
  if (G.frozen) return;

  handlePressed();
  if (G.state !== 'play' || G.paused) {
    drainEvents(G, audio, spawnBurst);
    return;
  }

  G.clock -= dt;
  updateStorm(G, dt);

  let ctl;
  if (G.auto) {
    const intent = autopilotControl(G, dt);
    ctl = intent.ctl;
    if (intent.wantScan) fireScan(G);
    if (intent.wantDock) {
      const station = canDock(G);
      if (station) dock(G, station);
    }
    if (intent.tradeId && G.ship.docked) {
      const action = tradeActions(G).find((a) => a.id === intent.tradeId);
      if (action && action.enabled) action.run();
    }
  } else {
    ctl = humanControl(G);
  }

  flyShip(G.ship, ctl, dt, G.storm);
  if (G.ship.thrusting && Math.random() < 0.75) {
    const back = G.ship.angle + Math.PI;
    G.particles.push({
      x: G.ship.x + Math.cos(back) * 16, y: G.ship.y + Math.sin(back) * 16,
      vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 30,
      life: 0, maxLife: 0.4 + Math.random() * 0.3, r: 2.2, hue: 205,
    });
  }

  updatePulses(G, dt);
  checkDiscoveries(G);
  updateBelts(G, dt);
  mineStep(dt);

  if (G.ship.fuel < 18 && !G.lowFuelWarned && !G.ship.docked) {
    G.lowFuelWarned = true;
    addLog(G, 'Fuel low. Dock, or find the tanker wreck west of Cinder Fall.', 'red');
    audio.play('alarm');
  }
  if (G.ship.fuel >= 30) G.lowFuelWarned = false;

  G.tradeList = G.ship.docked ? tradeActions(G) : [];
  drainEvents(G, audio, spawnBurst);

  // Camera glides after the Kestrel, clamped to the Reach with a margin.
  const tx = clamp(G.ship.x, VIEW.w / 2 - 260, WORLD.w - VIEW.w / 2 + 260);
  const ty = clamp(G.ship.y, VIEW.h / 2 - 200, WORLD.h - VIEW.h / 2 + 200);
  G.camera.x += (tx - G.camera.x) * Math.min(1, dt * 3.4);
  G.camera.y += (ty - G.camera.y) * Math.min(1, dt * 3.4);

  if (chartedSystems(G.world) >= 8) {
    endRun(true, 'All eight systems charted. The Reach has a map, and your name is on it.');
  } else if (G.ship.hull <= 0) {
    endRun(false, 'The Kestrel broke up among the rocks. The Reach keeps its secrets.');
  } else if (G.ship.adriftFor > 3) {
    endRun(false, 'Tanks dry and adrift. A tow will come, eventually, with questions.');
  } else if (G.clock <= 0) {
    endRun(false, 'The mission window closed with systems still dark.');
  }
}

// ---- Screenshot staging ----------------------------------------------------
// Deterministic stills of the real game: same world, same ship, mid-story.

function stageShot(n) {
  newGame();
  G.state = 'play';
  G.frozen = true;
  const ship = G.ship;
  const chart = (name) => {
    const sys = G.world.systems.find((s) => s.name === name);
    sys.charted = true;
    sys.planets.forEach((p) => { p.charted = true; });
    return sys;
  };
  const reveal = (name, found = false) => {
    const site = G.world.sites.find((s) => s.name === name);
    site.revealed = true;
    site.found = found;
    return site;
  };

  if (n === 1) {
    chart('MERIDIAN'); chart('TALLOW'); chart('VESK');
    const orpheus = chart('ORPHEUS');
    ship.x = orpheus.x + 330; ship.y = orpheus.y + 150;
    ship.angle = -2.25; ship.vx = -120; ship.vy = -70; ship.thrusting = true;
    ship.fuel = 74; ship.hull = 93; ship.ore = 12; ship.credits = 186;
    G.clock = 312; G.chartScore = 4 * 200 + 9 * 30; G.discoveryScore = 430;
    reveal('FUEL TANKER WRECK');
    reveal('SS WAYFARER', true);
    reveal('CRASHED LANDER', true);
    reveal('DISTRESS BEACON', true);
    reveal('THE QUIET CHOIR', true);
    reveal('ICE COMET VESPER', true);
    G.pulses.push({ x: ship.x, y: ship.y, r: 300, maxR: 430, answered: new Set() });
    spawnBurst(G, orpheus.x, orpheus.y, orpheus.hue, 40);
    addLog(G, 'Derelict SS Wayfarer — salvage sold, log recovered.', 'gold');
    addLog(G, 'Sold ore at Helios Gate for 196 credits.', 'green');
    addLog(G, 'Fitted DEEP SCANNER — scan radius +45%.', 'green');
    addLog(G, 'Signal resolved: FUEL TANKER WRECK — marked on chart', 'cyan');
    addLog(G, 'Planet Mireille charted (ORPHEUS)', 'dim');
    addLog(G, 'System charted: ORPHEUS (4/8)', 'gold');
    showBanner(G, 'SYSTEM CHARTED — ORPHEUS', '4 of 8 systems on the chart');
    G.banner.age = 0.7;
    G.camera.x = ship.x - 90; G.camera.y = ship.y - 40;
  } else if (n === 2) {
    chart('MERIDIAN'); chart('TALLOW'); chart('VESK'); chart('ORPHEUS'); chart('NYX DEEP');
    const anvil = G.world.stations[2];
    ship.upgrades.tank = 1;
    ship.fuelCap = 160; ship.fuel = 58; ship.hull = 71;
    ship.ore = 20; ship.credits = 342;
    G.clock = 268; G.chartScore = 5 * 200 + 12 * 30; G.discoveryScore = 760;
    dock(G, anvil);
    drainEvents(G, audio, spawnBurst);
    G.tradeMsg = 'Ore pays 20cr here — best in the Reach.';
    G.tradeList = tradeActions(G);
    for (const name of ['SS WAYFARER', 'CRASHED LANDER', 'DISTRESS BEACON', 'THE QUIET CHOIR',
      'ICE COMET VESPER', 'FUEL TANKER WRECK', 'FREIGHTER HUSK', 'ABANDONED MINING RIG']) {
      reveal(name, true);
    }
    G.log = [];
    addLog(G, 'Rescue complete — survivors delivered, +220 credits.', 'gold');
    addLog(G, 'Fitted LONG TANK — fuel capacity 160.', 'green');
    addLog(G, 'Asteroid strike — hull 71%.', 'red');
    addLog(G, 'System charted: NYX DEEP (5/8)', 'gold');
    addLog(G, 'Hold full of ore. A station will pay for this.', 'gold');
    addLog(G, 'Docked at ANVIL DOCK. Market open.', 'cyan');
    G.camera.x = anvil.x; G.camera.y = anvil.y;
  } else if (n === 3) {
    chart('MERIDIAN'); chart('TALLOW'); chart('VESK'); chart('ORPHEUS'); chart('NYX DEEP'); chart('CINDER FALL');
    const post = reveal('THE LISTENING POST', true);
    reveal('MONOLITH');
    for (const name of ['SS WAYFARER', 'CRASHED LANDER', 'DISTRESS BEACON', 'THE QUIET CHOIR',
      'ICE COMET VESPER', 'FUEL TANKER WRECK', 'FREIGHTER HUSK', 'ABANDONED MINING RIG',
      'CRYSTAL SPIRE', 'SHRINE OF THE PALE SAINT']) {
      reveal(name, true);
    }
    ship.x = post.x - 60; ship.y = post.y + 90;
    ship.angle = -1.1; ship.vx = 40; ship.vy = -85; ship.thrusting = true;
    ship.fuel = 52; ship.hull = 84; ship.ore = 9; ship.credits = 410;
    ship.upgrades.scanner = 1;
    G.clock = 197; G.chartScore = 6 * 200 + 14 * 30; G.discoveryScore = 1180;
    G.storm.phase = 'active'; G.storm.active = true;
    G.storm.dx = 40; G.storm.dy = 42;
    G.pulses.push({ x: ship.x, y: ship.y, r: 380, maxR: 624, answered: new Set() });
    spawnBurst(G, post.x, post.y, 46, 54);
    G.log = [];
    addLog(G, 'System charted: CINDER FALL (6/8)', 'gold');
    addLog(G, 'Fitted DEEP SCANNER II — scan radius 904u.', 'green');
    addLog(G, 'Storm on us — compensating.', 'red');
    addLog(G, 'Signal resolved: MONOLITH — marked on chart', 'cyan');
    addLog(G, 'A listening post, still tuned to a frequency of pure silence.', 'gold');
    showBanner(G, 'DISCOVERY — THE LISTENING POST', '+200 survey credit');
    G.banner.age = 0.7;
    G.camera.x = ship.x + 60; G.camera.y = ship.y - 60;
  } else {
    for (const sys of G.world.systems) {
      sys.charted = true;
      sys.planets.forEach((p) => { p.charted = true; });
    }
    for (const site of G.world.sites.slice(0, 16)) { site.revealed = true; site.found = true; }
    ship.x = 4940; ship.y = 1150; ship.angle = -0.6;
    ship.fuel = 63; ship.fuelCap = 160; ship.hull = 88; ship.ore = 14; ship.credits = 512;
    G.clock = 141; G.chartScore = 8 * 200 + 19 * 30; G.discoveryScore = 2340;
    G.camera.x = ship.x - 200; G.camera.y = ship.y;
    G.log = [];
    addLog(G, 'Discovery: THE WIDOW HERSELF (+320)', 'gold');
    addLog(G, 'System charted: THE HOLLOW STAR (7/8)', 'gold');
    addLog(G, 'Storm on us — compensating.', 'red');
    addLog(G, 'Discovery: MONOLITH (+220)', 'gold');
    addLog(G, 'System charted: THE WIDOW\u2019S VEIL (8/8)', 'gold');
    addLog(G, 'Survey complete. Transmitting the chart home.', 'cyan');
    endRun(true, 'All eight systems charted. The Reach has a map, and your name is on it.');
  }
  drainEvents(G, audio, spawnBurst);
  if (n !== 4) G.banner && (G.banner.age = Math.max(G.banner.age, 0.7));
}

// ---- Boot and loop ----------------------------------------------------------

newGame();
if (SHOT) stageShot(Number(SHOT));
else if (AUTO) { G.state = 'play'; showBanner(G, 'AUTOPILOT SURVEY', 'the Kestrel flies herself'); }

let last = performance.now();
let accumulator = 0;
let shotAnnounced = false;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  accumulator += elapsed * SPEED;
  let guard = 0;
  while (accumulator >= STEP && guard < 900) {
    step(STEP);
    accumulator -= STEP;
    guard += 1;
  }
  drawGame(ctx, G);
  window.__survey = {
    state: G.state,
    systems: chartedSystems(G.world),
    discoveries: foundSites(G.world),
    score: liveScore(G),
    credits: G.ship.credits,
    ore: G.ship.ore,
    mined: G.ship.minedTotal,
    sold: G.ship.soldTotal,
    upgrades: G.ship.boughtUpgrades,
    clock: Math.round(G.clock),
    fuel: Math.round(G.ship.fuel),
    hull: Math.round(G.ship.hull),
    goal: G.auto ? G.auto.goalName : '',
  };
  if (SHOT && !shotAnnounced) {
    shotAnnounced = true;
    requestAnimationFrame(() => { window.__shotReady = true; });
  }
}
requestAnimationFrame(frame);
