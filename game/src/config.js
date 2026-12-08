// config.js — constants, teams and tuning for Pocket Derby Soccer.
// Original game: Ember Foxes (red/orange) vs Azure Sharks (blue).
// All values are tuned for a 1280x720 canvas and a 90-second match.

export const VIEW = { w: 1280, h: 720 };

// The pitch (playable area) leaves room for the stands at top/bottom.
export const PITCH = { x: 60, y: 96, w: 1160, h: 528 };

export const GOAL = { depth: 34, mouth: 190 }; // goal box depth + mouth height

export const MATCH_SECONDS = 90;

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'FOX',
    color: '#ff5a3c',
    dark: '#c22e12',
    trim: '#ffd166',
    home: 'left',
  },
  {
    id: 1,
    name: 'Azure Sharks',
    short: 'SHK',
    color: '#2f7bff',
    dark: '#1748b5',
    trim: '#7dd3fc',
    home: 'right',
  },
];

// Physics / gameplay tuning.
export const TUNE = {
  playerRadius: 17,
  playerSpeed: 278, // px per second (outfield)
  playerAccel: 2400,
  sprintMult: 1.35,
  gkSpeed: 255,
  ballRadius: 11,
  ballFriction: 0.35, // per-second damping factor (applied as exp)
  ballBounce: 0.62,
  kickPower: 560, // velocity added on a dribble touch
  shootPower: 880,
  aiShootPower: 720,
  shootCooldown: 0.45,
  goalPause: 2.4, // seconds of celebration after a goal
  kickoffPause: 1.0,
  aiReaction: 0.12,
};

// Keyboard layout shown on the menu and help strip.
export const CONTROLS = {
  p1: { up: 'W', down: 'S', left: 'A', right: 'D', shoot: 'SPACE', sprint: 'SHIFT' },
  p2: { up: '↑', down: '↓', left: '←', right: '→', shoot: 'ENTER', sprint: 'R-SHIFT' },
};
