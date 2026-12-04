// config.js — the fixed numbers and fiction of STARFALL SURVEY.
// One survey ship, the SS Kestrel, charts the Vireo Reach: six star systems
// strung out from Helios Gate. Every burn costs fuel, the mission clock never
// stops, and the further out you go, the stranger what you find gets.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3600;
export const WORLD_H = 2600;

export const GAME_NAME = 'STARFALL SURVEY';
export const SHIP_NAME = 'SS Kestrel';
export const HOME_NAME = 'Helios Gate';
export const SECTOR_NAME = 'the Vireo Reach';

// --- ship ---
export const THRUST_ACCEL = 150; // px per second squared
export const TURN_RATE = 3.4; // radians per second
export const MAX_SPEED = 430; // px per second
export const DRAG = 0.12; // velocity retained per second (exponential)
export const BRAKE_RATE = 2.2; // how fast S / brake kills velocity

// --- resources ---
export const START_FUEL = 100;
export const FUEL_BURN = 1.5; // per second of thrust
export const FUEL_CACHE_BONUS = 45; // fuel found in the tanker wreck
export const REFUEL_RATE = 25; // per second while docked at Helios Gate
export const START_TIME = 360; // mission seconds on the clock

// --- scanning ---
export const SCAN_RANGE = 460;
export const SCAN_COST = 2; // fuel per scan
export const SCAN_COOLDOWN = 2.5; // seconds
export const CHART_RANGE = 230; // must be this close to a star to chart it
export const PLANET_SCAN_RANGE = 380; // scan charts planets this close

// --- mining ---
export const MINE_RANGE = 130;
export const MINE_SPEED = 12; // ore per second while parked on a vein
export const MINE_MAX_SPEED = 120; // must be slower than this to mine

// --- scoring ---
export const SCORE_SYSTEM = 150;
export const SCORE_PLANET = 25;
export const SCORE_SITE = 100;
export const SCORE_ORE = 10; // per unit of ore mined
export const SCORE_TIME_BONUS = 2; // per mission second left at the win
export const SCORE_FUEL_BONUS = 1; // per fuel unit left at the win

// --- home station ---
export const STATION = { x: 320, y: 1300, dockRange: 110, dockSpeed: 60 };

// --- the six systems of the Vireo Reach, in survey order ---
// Each system: a star, its planets on orbit rings, and two sites worth finding.
export const SYSTEMS = [
  {
    id: 'meridian',
    name: 'MERIDIAN',
    x: 950,
    y: 850,
    starColor: '#ffd27a',
    starSize: 26,
    planets: [
      { name: 'Pell', orbit: 150, size: 15, color: '#c98a4b', angle: 0.6, speed: 0.05, bands: true },
      { name: 'Sarn', orbit: 235, size: 10, color: '#7fb069', angle: 2.8, speed: -0.035, bands: false },
    ],
    sites: [
      { kind: 'derelict', name: 'SS Wayfarer', dx: -270, dy: 180, flavor: 'A colony ship, dark for 41 years. Her log ends mid-sentence.' },
      { kind: 'ruins', name: 'The Quiet Choir', dx: 250, dy: -210, flavor: 'Stone arches in a perfect ring. Nothing here ever speaks — but something hums.' },
    ],
  },
  {
    id: 'tallow',
    name: 'TALLOW',
    x: 1500,
    y: 1750,
    starColor: '#ff9d5c',
    starSize: 30,
    planets: [
      { name: 'Ivo', orbit: 160, size: 13, color: '#d9c27a', angle: 1.9, speed: 0.042, bands: false },
      { name: 'Kelda', orbit: 240, size: 18, color: '#5c8fd6', angle: 4.4, speed: -0.03, bands: true },
      { name: 'Rook', orbit: 310, size: 8, color: '#9a9a9a', angle: 5.5, speed: 0.06, bands: false },
    ],
    sites: [
      { kind: 'distress', name: 'Beacon K-7', dx: 290, dy: 120, flavor: 'A distress beacon, still broadcasting. No ship. No crew. Just the signal.' },
      { kind: 'comet', name: 'Comet Asha', dx: -230, dy: -270, flavor: 'A comet with a tail of frozen methane — and something metal inside the ice.' },
    ],
  },
  {
    id: 'vesk',
    name: 'VESK',
    x: 1950,
    y: 650,
    starColor: '#9fd8ff',
    starSize: 24,
    planets: [
      { name: 'Marrow', orbit: 140, size: 16, color: '#b0563a', angle: 3.3, speed: 0.055, bands: true },
      { name: 'Tess', orbit: 225, size: 11, color: '#e8e3d3', angle: 0.2, speed: -0.04, bands: false },
    ],
    sites: [
      { kind: 'monolith', name: 'The Listening Stone', dx: 210, dy: 250, flavor: 'A black slab, ten kilometres tall. Your instruments insist it is listening.' },
      { kind: 'cache', name: 'Tanker FT-9', dx: -290, dy: -130, flavor: 'A fuel tanker, cracked open — but her reserve tanks are intact. +45 fuel.' },
    ],
  },
  {
    id: 'orpheus',
    name: 'ORPHEUS',
    x: 2450,
    y: 1650,
    starColor: '#ffb3d9',
    starSize: 28,
    planets: [
      { name: 'Lumen', orbit: 155, size: 14, color: '#f2e394', angle: 2.2, speed: 0.048, bands: false },
      { name: 'Ash', orbit: 245, size: 19, color: '#6e6e7a', angle: 5.0, speed: -0.028, bands: true },
    ],
    sites: [
      { kind: 'ruins', name: 'Choir of Glass', dx: -250, dy: 210, flavor: 'Glass spires that ring like bells when the solar wind hits them.' },
      { kind: 'ore', name: 'Lode O-1', dx: 260, dy: -190, flavor: 'A nickel-iron motherlode, rich enough to pay for this whole survey. +10 ore.' },
    ],
  },
  {
    id: 'nyx',
    name: 'NYX DEEP',
    x: 3050,
    y: 750,
    starColor: '#c9a7ff',
    starSize: 26,
    planets: [
      { name: 'Vant', orbit: 150, size: 12, color: '#3a3f5c', angle: 4.1, speed: 0.052, bands: false },
      { name: 'Sable', orbit: 230, size: 17, color: '#8a6fb0', angle: 1.1, speed: -0.033, bands: true },
    ],
    sites: [
      { kind: 'derelict', name: 'SS Vantablack', dx: 270, dy: -190, flavor: 'A science vessel, hull scorched black. Her telescope still points at the Hollow Star.' },
      { kind: 'distress', name: 'Mayday LV-88', dx: -210, dy: 270, flavor: 'A lifeboat beacon. One survivor’s voice, looped: “Tell them the dark is not empty.”' },
    ],
  },
  {
    id: 'hollow',
    name: 'THE HOLLOW STAR',
    x: 3350,
    y: 1950,
    starColor: '#8affd1',
    starSize: 32,
    planets: [
      { name: 'Echo', orbit: 165, size: 13, color: '#7ad6c2', angle: 0.9, speed: 0.045, bands: false },
      { name: 'Null', orbit: 250, size: 9, color: '#4a4a55', angle: 3.8, speed: -0.05, bands: false },
    ],
    sites: [
      { kind: 'monolith', name: 'The Hollow Choir', dx: -270, dy: -210, flavor: 'Twelve slabs, arranged like a choir. They are singing. You can feel it in your teeth.' },
      { kind: 'comet', name: 'Comet Null', dx: 250, dy: 230, flavor: 'A comet that leaves no tail — it drinks the light instead of reflecting it.' },
    ],
  },
];

// --- ore veins: asteroid fields you park on to mine ---
export const VEINS = [
  { x: 1200, y: 1220, r: 95, ore: 30 },
  { x: 2200, y: 1120, r: 95, ore: 30 },
  { x: 2900, y: 1420, r: 95, ore: 30 },
];

// --- flavour for the log when a system is charted ---
export const CHART_LINES = [
  'System charted. The map grows.',
  'Beacon locked. Another star on the charts.',
  'Survey complete for this system. Onward.',
];
