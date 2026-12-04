// STARFALL SURVEY: THE LONG REACH — every tuning number and name in one place.
// The Reach is a hand-laid chart: eight star systems around Helios Gate, three
// stations that trade, and twenty sites worth finding. Positions are fixed so a
// route is a decision; the seed only jitters planets, rocks and starfields.

export const WORLD = { w: 5600, h: 4200, seed: 20261204 };
export const VIEW = { w: 1280, h: 720 };
export const STEP = 1 / 60;

export const SHIP = {
  startX: 2800, startY: 2260, startAngle: -Math.PI / 2,
  turnRate: 2.7,          // radians per second
  thrust: 155,            // units per second squared
  brakeDrag: 1.9,         // velocity kept per second while braking (exponential)
  driftDrag: 0.06,        // whisper of drag so drift eventually settles
  maxSpeed: 275,
  radius: 13,
};

export const ECONOMY = {
  startFuel: 100, startHull: 100, startCredits: 60,
  cargoCap: 20,
  fuelBurn: 2.05,         // fuel per second at full thrust
  missionSeconds: 420,
  scoreSystem: 200, scorePlanet: 30,
  scoreTimeBonus: 2,      // per second left on the clock
  scoreFuelBonus: 1,      // per fuel unit left in the tank
  scoreHullBonus: 1,      // per hull point left
};

export const SCAN = { radius: 430, cooldown: 1.15, ringSpeed: 620 };

// Eight systems. `planets` is how many worlds orbit the star; `hue` paints it.
export const SYSTEMS = [
  { name: 'MERIDIAN',        x: 2800, y: 1520, planets: 2, hue: 46,  starR: 30 },
  { name: 'TALLOW',          x: 1740, y: 1400, planets: 2, hue: 32,  starR: 26 },
  { name: 'VESK',            x: 3940, y: 1360, planets: 3, hue: 205, starR: 28 },
  { name: 'ORPHEUS',         x: 1360, y: 2640, planets: 2, hue: 268, starR: 27 },
  { name: 'NYX DEEP',        x: 4380, y: 2580, planets: 3, hue: 232, starR: 31 },
  { name: 'CINDER FALL',     x: 2240, y: 3400, planets: 2, hue: 14,  starR: 29 },
  { name: 'THE HOLLOW STAR', x: 3580, y: 3320, planets: 2, hue: 160, starR: 24 },
  { name: "THE WIDOW'S VEIL", x: 4940, y: 960, planets: 3, hue: 318, starR: 33 },
];

export const PLANET_NAMES = [
  'Pell', 'Sorrow', 'Vant', 'Ilya', 'Ostrov', 'Mireille', 'Kett', 'Anouk',
  'Brine', 'Solace', 'Tern', 'Vigil', 'Hallow', 'Moth', 'Rook', 'Sable',
  'Fen', 'Alder', 'Quill', 'Marrow',
];

// Stations trade: ore sells dear where fuel is dear, so the run itself pays.
// prices are credits per unit; repair is credits per hull point.
export const STATIONS = [
  { name: 'HELIOS GATE',   x: 2800, y: 2100, orePrice: 14, fuelPrice: 2, repairPrice: 1 },
  { name: "KESTREL'S REST", x: 1540, y: 2080, orePrice: 11, fuelPrice: 2, repairPrice: 1 },
  { name: 'ANVIL DOCK',    x: 4300, y: 1960, orePrice: 20, fuelPrice: 4, repairPrice: 2 },
];

// Ship upgrades, two tiers each. `apply` names what trade.js changes.
export const UPGRADES = [
  { id: 'tank',    name: 'LONG TANK',    tier: 1, price: 120, blurb: 'Fuel capacity +60' },
  { id: 'tank',    name: 'LONG TANK II', tier: 2, price: 260, blurb: 'Fuel capacity +60 more' },
  { id: 'scanner', name: 'DEEP SCANNER', tier: 1, price: 100, blurb: 'Scan radius +45%' },
  { id: 'scanner', name: 'DEEP SCANNER II', tier: 2, price: 230, blurb: 'Scan radius +45% more' },
  { id: 'drive',   name: 'ION DRIVE',    tier: 1, price: 140, blurb: 'Thrust +35%, burn -15%' },
  { id: 'drive',   name: 'ION DRIVE II', tier: 2, price: 300, blurb: 'Thrust +35% more, burn -15%' },
];

// Twenty discoveries. `kind` drives the reward in scan.js; `line` is the log
// entry the survey writes when the site is found. Far sites pay more.
export const SITES = [
  { name: 'SS WAYFARER',        kind: 'derelict', x: 2380, y: 1780, score: 120, credits: 45,
    line: 'Derelict SS Wayfarer — salvage sold, log recovered.' },
  { name: 'THE QUIET CHOIR',    kind: 'ruins',    x: 1960, y: 1160, score: 180,
    line: 'Alien ruins. The stones hum in a chord nobody taught them.' },
  { name: 'DISTRESS BEACON',    kind: 'rescue',   x: 3220, y: 1820, score: 150,
    line: 'Distress beacon — survivors in a lifeboat, coming aboard.' },
  { name: 'ICE COMET VESPER',   kind: 'comet',    x: 3560, y: 1080, score: 110, fuel: 18,
    line: 'Comet Vesper — scooped meltwater ice into the tanks.' },
  { name: 'THE LISTENING POST', kind: 'ruins',    x: 4520, y: 1620, score: 200,
    line: 'A listening post, still tuned to a frequency of pure silence.' },
  { name: 'SS VANTABLACK',      kind: 'derelict', x: 4700, y: 2240, score: 170, credits: 80,
    line: 'SS Vantablack, blacker than the dark around her. Salvage rich.' },
  { name: 'CRYSTAL SPIRE',      kind: 'spire',    x: 4080, y: 3000, score: 160, credits: 65,
    line: 'A crystal spire singing in the solar wind. Samples cut.' },
  { name: 'THE ARK VAULT',      kind: 'vault',    x: 3160, y: 3720, score: 300,
    line: 'The Ark Vault — seed stock of a hundred dead worlds, intact.' },
  { name: 'SHRINE OF THE PALE SAINT', kind: 'shrine', x: 2620, y: 3060, score: 150,
    line: 'Shrine of the Pale Saint. Someone still leaves offerings here.' },
  { name: 'FUEL TANKER WRECK',  kind: 'tanker',   x: 1820, y: 2920, score: 130, fuel: 45,
    line: 'Fuel-tanker wreck — siphoned 45 units, still good.' },
  { name: 'CHOIR OF GLASS',     kind: 'ruins',    x: 1080, y: 3220, score: 190,
    line: 'Choir of Glass — a city of bells, every one of them cracked.' },
  { name: 'CRASHED LANDER',     kind: 'derelict', x: 1240, y: 1960, score: 100, credits: 35,
    line: 'Crashed lander, crew long gone. Flight recorder salvaged.' },
  { name: 'RICH ORE LODE',      kind: 'lode',     x: 4680, y: 3080, score: 120, ore: 12,
    line: 'A rich ore lode, glittering. Loaded what the hold would take.' },
  { name: 'ABANDONED MINING RIG', kind: 'rig',    x: 3680, y: 2440, score: 140, ore: 8, credits: 30,
    line: 'Abandoned mining rig — ore and a strongbox left behind.' },
  { name: 'ANCIENT PROBE',      kind: 'probe',    x: 2280, y: 2380, score: 130,
    line: 'Ancient probe. Its star chart marks a site we had not seen.' },
  { name: 'SIGNAL GHOST',       kind: 'ghost',    x: 3320, y: 760,  score: 160,
    line: 'A signal with no source, repeating our own callsign. Logged.' },
  { name: 'MONOLITH',           kind: 'monolith', x: 5160, y: 1560, score: 220,
    line: 'A monolith at the edge of the Reach. It does not reflect light.' },
  { name: 'ICE GEYSERS',        kind: 'geyser',   x: 1560, y: 3560, score: 120, fuel: 22,
    line: 'Ice geysers venting clean volatiles. Tanks topped.' },
  { name: 'FREIGHTER HUSK',     kind: 'derelict', x: 2900, y: 2620, score: 110, ore: 6, credits: 25,
    line: 'Freighter husk, hold half full. Took what was worth taking.' },
  { name: 'THE WIDOW HERSELF',  kind: 'vault',    x: 5220, y: 640,  score: 320,
    line: "The Widow's own tomb-ship, veiled in gold foil and grief." },
];

// Ore fields: park slow inside the ring and the scoops fill the hold.
export const ORE_FIELDS = [
  { x: 2060, y: 1860, r: 150, richness: 1 },
  { x: 3560, y: 1760, r: 150, richness: 1 },
  { x: 3020, y: 2960, r: 160, richness: 1 },
  { x: 4660, y: 3060, r: 170, richness: 2 },
];

// Asteroid belts: drifting rocks that bite. `count` rocks in a disc of radius r.
export const BELTS = [
  { x: 3220, y: 1120, r: 330, count: 26 },
  { x: 1920, y: 3080, r: 300, count: 22 },
  { x: 4560, y: 1280, r: 320, count: 28 },
];

export const HAZARD = {
  stormEveryMin: 52, stormEveryMax: 78,   // seconds between solar storms
  stormWarn: 3, stormLasts: 12, stormPush: 58,
  rockDamage: 7, hitCooldown: 0.85,
};

export const COLOURS = {
  ink: '#e8f1ff', dim: '#8fa8c8', faint: '#54688a',
  gold: '#ffd166', cyan: '#6ee7ff', green: '#7dffb0',
  red: '#ff6b6b', violet: '#c39bff', panel: 'rgba(8,14,28,0.82)',
  panelEdge: 'rgba(110,180,255,0.35)',
};
