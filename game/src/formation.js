// formation.js — the formation fork: shapes and substitutions.
// One job: the choice that changes WHICH players are on the pitch and where.
import { FORMATIONS, SUBS_HOME, SUBS_AWAY } from './config.js';
import { halftimeRecovery } from './stamina.js';

export function formationLabel(key) {
  return FORMATIONS[key].label;
}

export function formationBlurb(key) {
  return FORMATIONS[key].blurb;
}

// Re-shape the team: move every outfield player to the new shape's home spot.
// The keeper never moves. This is the fork the proof screen shows.
export function applyFormation(state, team, key) {
  const shape = FORMATIONS[key];
  if (!shape) return false;
  state.formations[team.short] = key;
  let i = 0;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const spot = shape.spots[i + 1]; // spots[0] is the keeper
    if (!spot) continue;
    const mirror = team.short === 'TID';
    p.home = { x: mirror ? -spot[0] : spot[0], z: mirror ? -spot[1] : spot[1] };
    i++;
  }
  return true;
}

// Halftime substitution: swap the most drained outfield player for the
// freshest named substitute. Returns the swap, or null when no sub is left.
export function halftimeSubstitute(state, team) {
  const subs = team.short === 'EMB' ? SUBS_HOME : SUBS_AWAY;
  const used = state.subsUsed[team.short] ?? 0;
  if (used >= subs.length) return null;
  let worst = null;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK') continue;
    if (!worst || p.stamina < worst.stamina) worst = p;
  }
  if (!worst || worst.stamina > 55) return null; // nobody tired enough to change
  const sub = subs[used];
  state.subsUsed[team.short] = used + 1;
  const oldName = worst.name;
  worst.name = sub.name;
  worst.num = sub.num;
  worst.stamina = sub.stamina;
  state.events.push({ type: 'sub', text: `SUB: ${sub.name} ON — ${oldName} OFF`, t: 0 });
  return { on: sub.name, off: oldName };
}

export function applyHalftime(state) {
  halftimeRecovery(state.players);
  const homeSub = halftimeSubstitute(state, state.homeTeam);
  const awaySub = halftimeSubstitute(state, state.awayTeam);
  return { homeSub, awaySub };
}

export function formationOptions() {
  return Object.entries(FORMATIONS).map(([key, f]) => ({ key, label: f.label, blurb: f.blurb }));
}
