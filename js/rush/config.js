// Lavender Rush · tuning, scoring and biome palettes.
// The leaderboard ceiling in api/scores.js (rushCeiling) is derived from these numbers:
// keep the two in step if you change speeds or points.

export const LANE = 2.3;              // distance between lane centres
export const LANES = [-LANE, 0, LANE];
export const GRAVITY = 46;
export const JUMP_V = 15.2;           // first jump
export const JUMP2_V = 13.4;          // double jump
export const SLAM_V = -34;
export const SLIDE_TIME = 0.62;
export const BOLT_SPEED = 70;
export const BOLT_COOLDOWN = 0.24;

export const SPEED = {
  start: 15,
  perLevel: 1.6,      // added each level
  perBoss: 1.4,       // added after each boss
  max: 38,
  boost: 1.55,        // coffee boost multiplier
};
export const LEVEL_LEN = 520;         // world units per level
export const BOSS_EVERY = 3;          // a boss after every 3rd level

export const POINTS = {
  distance: 0.5,      // per world unit
  heart: 10,          // times the chain multiplier (x1..x5)
  chainStep: 5,       // hearts per multiplier step
  chainMax: 5,
  chainGrace: 2.4,    // seconds without a heart before the chain resets
  mochi: 100,
  golden: 1000,
  goldenRun: 250,     // each golden Mochi in a golden run
  skill: 25,
  wallBreak: 50,
  pop: 20,            // spam cloud / phone popped by a bolt
  smash: 30,          // obstacle smashed during Spotlight or coffee boost
  bossHit: 10,
  bossWin: 2000,      // times the boss cycle (1, 2, 3...)
  levelUp: 150,       // times the new level
  portal: 500,
};

export const EXTRAS = {
  scroll:    { pts: 60, label: 'certificate' },
  mic:       { pts: 40, label: 'on the mic' },
  coffee:    { pts: 30, label: 'coffee' },
  pen:       { pts: 40, label: 'fresh draft' },
  polaroid:  { pts: 60, label: 'memory' },
  megaphone: { pts: 50, label: 'campaign' },
};

export const POWERS = {
  shield: { time: 14, label: 'Club badge', cls: 'p-shield' },
  magnet: { time: 9, label: 'Viral post', cls: 'p-magnet' },
  x2:     { time: 9, label: 'Best Intern x2', cls: 'p-x2' },
  boost:  { time: 4.2, label: 'Coffee boost', cls: 'p-boost' },
};
export const SPOTLIGHT_TIME = 6.5;
export const METER = { clean: 9, slide: 9, close: 13, wall: 11, pop: 5, mochi: 4 };

// rank titles for the run over card, in Anika's voice
export const RANKS = [
  [0, 'first draft'],
  [800, 'caption writer'],
  [2500, 'rising storyteller'],
  [6000, 'brand builder'],
  [12000, 'campaign queen'],
  [22000, 'main character'],
  [40000, 'forever purple'],
];

// ---------- biomes ----------
// sky: [zenith, mid, horizon], fog, sun colour, ground colours, path style
export const BIOMES = [
  {
    id: 'dhaka', name: 'Dhaka dusk', note: 'rickshaw bells and tea stalls',
    sky: ['#3a2a6e', '#a774b8', '#ffb38f'], fog: '#d9a0b8', sun: '#ffd7a8', sunPos: [0.35, 0.12],
    hemi: ['#f3d9ff', '#6b4a7a'], ground: '#8a6f9e', ground2: '#7a6290', path: '#5f4f80', pathLine: '#ffe7c2', edge: '#ffd2a1',
    sides: [true, true], ocean: false,
  },
  {
    id: 'campus', name: 'Campus, golden hour', note: 'one more class, then freedom',
    sky: ['#5d4596', '#e79fbe', '#ffd69a'], fog: '#efc2c4', sun: '#ffe2a6', sunPos: [-0.25, 0.14],
    hemi: ['#fff0d8', '#6e7a5a'], ground: '#b7c79c', ground2: '#a6ba8b', path: '#c98f86', pathLine: '#fff3e2', edge: '#e8b9a5',
    sides: [true, true], ocean: false,
  },
  {
    id: 'desk', name: 'Cozy desk world', note: 'fairy lights, coffee, deadlines',
    sky: ['#40305e', '#b77fa6', '#ffd3a3'], fog: '#c99ab2', sun: '#ffd49a', sunPos: [0.1, 0.22],
    hemi: ['#ffe6cc', '#5a3f4a'], ground: '#b48a6c', ground2: '#a47b5f', path: '#fdf6ea', pathLine: '#a7b8ea', edge: '#f2a7c3',
    sides: [true, true], ocean: false,
  },
  {
    id: 'beach', name: 'Purple ocean beach', note: 'golden hour, salty air',
    sky: ['#4f3a8f', '#f08fb0', '#ffcf8a'], fog: '#e6a7c3', sun: '#ffe0a0', sunPos: [0.42, 0.07],
    hemi: ['#ffe9d6', '#7a5a8e'], ground: '#f2d3ac', ground2: '#ebc699', path: '#c99c76', pathLine: '#fff1dc', edge: '#f7e2c8',
    sides: [true, false], ocean: true,
  },
  {
    id: 'night', name: 'Notebook night sky', note: 'paper stars and quiet wishes',
    sky: ['#0f0a26', '#33266a', '#8a66c4'], fog: '#3e2f72', sun: '#e8ddff', sunPos: [-0.3, 0.3],
    hemi: ['#c9b8ff', '#2a1e4a'], ground: '#2d2356', ground2: '#271d4c', path: '#f6f1ff', pathLine: '#b9a7f2', edge: '#cbb8ef',
    sides: [false, false], ocean: true,
  },
];
export const BIOME_LEVELS = 2; // biome changes every 2 levels

export const BOSSES = [
  { id: 'deadline', name: 'The Deadline Monster', sub: 'tick tock, it wants your weekend', color: '#ff8fa8', hp: 40 },
  { id: 'golem', name: "The Writer's Block Golem", sub: 'shoot words at the glowing core', color: '#cbb8ef', hp: 32 },
  { id: 'storm', name: 'The Algorithm Storm', sub: 'it hides lanes and spams bolts', color: '#9b7cf0', hp: 42 },
  { id: 'pitch', name: 'The Final Pitch', sub: 'dodge the slides, win the client', color: '#ffd27a', hp: 48 },
];

export const TIPS = [
  ['Heart chain', 'every 5 purple hearts in a row raise the multiplier, up to x5'],
  ['Spotlight', 'clean jumps, smooth slides, close calls and wall breaks fill the meter'],
  ['Walls', 'shoot heart bolts at writer\'s block, no reply and deadline walls'],
  ['Slam', 'press down in the air to slam to the ground fast'],
  ['Mochi', 'the pink hearts with a little sprout are worth +100'],
  ['Close call', 'switch lanes at the very last moment for bonus points'],
];
