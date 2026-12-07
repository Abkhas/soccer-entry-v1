// config.js — the Storm Cup Final: clubs, rosters, formations, pitch constants.
// One job: every tunable number and name in one place, so the other files read it.
export const PITCH = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44 };
export const HALF_MINUTES = 45;
export const CLOCK_RATE = 0.25; // match minutes per real second: 90:00 in 6 real minutes
export const MATCH_END = 90;

export const HOME = {
  name: 'EMBERWICK', short: 'EMB', dir: 1, kit: 0xd8382a, kitCss: '#d8382a',
  trim: 0xffffff, shorts: 0xffffff, socks: 0xd8382a,
  style: 'High press, high stamina burn — the working-town club.',
};
export const AWAY = {
  name: 'TIDEHAVEN', short: 'TID', dir: -1, kit: 0x0f6f6a, kitCss: '#0f6f6a',
  trim: 0xffc93c, shorts: 0x0b3d3a, socks: 0xffc93c,
  style: 'Patient passing, late-game legs — the harbour club.',
};
export const KEEPER_HOME = { kit: 0xffc93c, name: 'GOLD' };
export const KEEPER_AWAY = { kit: 0xff7a1a, name: 'ORANGE' };

// Invented surnames only — no real footballers anywhere in this game.
export const ROSTER_HOME = [
  { name: 'MARLOW', num: 1, role: 'GK' },
  { name: 'ASHFORD', num: 2, role: 'DF' },
  { name: 'BRACKEN', num: 3, role: 'DF' },
  { name: 'COBB', num: 4, role: 'DF' },
  { name: 'DUNNE', num: 5, role: 'DF' },
  { name: 'FENN', num: 6, role: 'MF' },
  { name: 'GRIMSHAW', num: 7, role: 'MF' },
  { name: 'HARLOW', num: 8, role: 'MF' },
  { name: 'KESTREL', num: 9, role: 'FW' },
  { name: 'LARKIN', num: 10, role: 'FW' },
  { name: 'MOSS', num: 11, role: 'FW' },
];
export const ROSTER_AWAY = [
  { name: 'QUAYLE', num: 1, role: 'GK' },
  { name: 'RUNDLE', num: 2, role: 'DF' },
  { name: 'SAILOR', num: 3, role: 'DF' },
  { name: 'TARRANT', num: 4, role: 'DF' },
  { name: 'VANE', num: 5, role: 'DF' },
  { name: 'WEXFORD', num: 6, role: 'MF' },
  { name: 'YARROW', num: 7, role: 'MF' },
  { name: 'ZOUCH', num: 8, role: 'MF' },
  { name: 'ANCHOR', num: 9, role: 'FW' },
  { name: 'BREAKER', num: 10, role: 'FW' },
  { name: 'CORAL', num: 11, role: 'FW' },
];
export const SUBS_HOME = [
  { name: 'PELHAM', num: 12, role: 'FW', stamina: 100 },
  { name: 'ROWAN', num: 14, role: 'MF', stamina: 100 },
  { name: 'SLADE', num: 15, role: 'DF', stamina: 100 },
];
export const SUBS_AWAY = [
  { name: 'DRAKE', num: 12, role: 'FW', stamina: 100 },
  { name: 'EMBERLY', num: 14, role: 'MF', stamina: 100 },
  { name: 'FATHOM', num: 15, role: 'DF', stamina: 100 },
];

// Home spots are (x, z) for EMBERWICK attacking +x. Away mirrors x and z.
// 4-3-3 ATTACK / 4-4-2 BALANCED / 5-3-2 HOLD — the formation fork.
export const FORMATIONS = {
  '433': {
    label: '4-3-3 ATTACK', blurb: 'Three up top. Press high, burn stamina early.',
    spots: [
      [-50, 0], [-36, -18], [-36, -6], [-36, 6], [-36, 18],
      [-16, -14], [-16, 0], [-16, 14],
      [6, -20], [10, 0], [6, 20],
    ],
  },
  '442': {
    label: '4-4-2 BALANCED', blurb: 'Two banks of four. Hold shape, pick the pass.',
    spots: [
      [-50, 0], [-36, -18], [-36, -6], [-36, 6], [-36, 18],
      [-14, -22], [-14, -8], [-14, 8], [-14, 22],
      [8, -10], [8, 10],
    ],
  },
  '532': {
    label: '5-3-2 HOLD', blurb: 'Five at the back. Protect the lead, strike late.',
    spots: [
      [-50, 0], [-38, -24], [-38, -12], [-38, 0], [-38, 12], [-38, 24],
      [-14, -14], [-14, 0], [-14, 14],
      [8, -10], [8, 10],
    ],
  },
};

export const STAMINA = {
  sprintDrain: 8, pressDrain: 6, moveDrain: 0.5, idleRecovery: 1.5,
  halftimeRecovery: 35, tackleCost: 4, passCost: 1.5, shotCost: 3,
};
export const SPEEDS = { walk: 4.2, run: 7.5, sprint: 10.5, keeper: 4.0 };
