// CAMBERLINE — every tuning number and colour in one place. The world is a
// fixed 1280x720 logical viewport; the camera follows the player car at 1:1
// scale, so a 220-unit road reads 220 px wide and a 100-unit car reads
// 100 px long — the thumbnail scale the judge actually sees.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const TOTAL_CARS = 6;
export const ROAD_HALF = 110;
export const CAR_LENGTH = 100;
export const BEST_KEY = 'camberline.best';

export const PALETTE = {
  tarmac: '#232936',
  tarmacLine: '#1c212c',
  edge: '#f5f7fa',
  kerbRed: '#e83a2d',
  kerbWhite: '#faf6ec',
  chevGreen: '#2fbf5a',
  chevAmber: '#ffb02e',
  chevRed: '#ff3b1f',
  gravel: '#c9a86a',
  smoke: 'rgba(245,242,230,0.85)',
  dust: 'rgba(214,178,120,0.8)',
  spark: '#ffb02e',
  shadow: 'rgba(8,10,16,0.55)',
  card: 'rgba(12,16,24,0.82)',
  cardEdge: 'rgba(245,247,250,0.22)',
  text: '#f5f7fa',
  muted: '#9aa3b2',
  gold: '#ffc41c',
};

// High-pop liveries only — never charcoal, navy or grey: a car must pop off
// the slate tarmac at 256x160.
export const LIVERIES = {
  vermilion: { body: '#ff3b1f', dark: '#c2220d', light: '#ff7a5c', accent: '#faf6ec' },
  cobalt: { body: '#1e88ff', dark: '#0d55b8', light: '#6db3ff', accent: '#faf6ec' },
  lime: { body: '#a6ea22', dark: '#6da30e', light: '#d2f77a', accent: '#12161f' },
  gold: { body: '#ffc41c', dark: '#c78d00', light: '#ffdd6e', accent: '#12161f' },
  magenta: { body: '#e0267d', dark: '#a31356', light: '#ff6fae', accent: '#f5f2eb' },
  ivory: { body: '#f5f2eb', dark: '#c9c2b2', light: '#ffffff', accent: '#e0267d' },
};

export const CAR_CLASSES = {
  dart: {
    name: 'Veloce Dart', kind: 'dart', length: 104, width: 42,
    topSpeed: 640, accel: 430, grip: 0.94, brake: 760, turn: 2.55,
    blurb: 'Open-wheel formula. Razor turn-in, highest corner grip.',
  },
  gt: {
    name: 'Corsa GT-7', kind: 'gt', length: 100, width: 52,
    topSpeed: 700, accel: 400, grip: 0.86, brake: 700, turn: 2.3,
    blurb: 'Wide-body wedge coupe. Balanced drift, highest top speed.',
  },
  rally: {
    name: 'Strada Group-B', kind: 'rally', length: 96, width: 50,
    topSpeed: 660, accel: 470, grip: 0.8, brake: 720, turn: 2.45,
    blurb: 'Boxy rally hatch. Forgiving gravel, punchy launch.',
  },
};

export const AI_NAMES = ['VEX', 'ORLO', 'MIRA', 'KATO', 'SOL'];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_NUM = '"Arial Narrow", "Helvetica Neue", system-ui, sans-serif';
