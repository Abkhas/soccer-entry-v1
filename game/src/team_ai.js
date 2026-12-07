// team_ai.js — the other 21 players: positioning, pressing, defensive line, keeper.
// One job: make both teams play football without the human touching them.
import { movePlayerToward, topSpeedFor } from './player.js';
import { drainStamina } from './stamina.js';
import { releasePass, pickReceiver } from './passing.js';
import { releaseShot } from './shooting.js';
import { PITCH } from './config.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// The AI ball carrier: dribble at the goal, shoot when close, pass when a
// teammate is open. Without this the away team would never attack.
function updateBallCarrierAI(state, carrier, dt) {
  if (carrier.role === 'GK') {
    // A keeper who smothered it distributes at once, to the nearest defender.
    let best = null; let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== carrier.team || p.role !== 'DF') continue;
      const d = Math.hypot(p.pos.x - carrier.pos.x, p.pos.z - carrier.pos.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      state.aim = { x: best.pos.x, z: best.pos.z };
      state.passTarget = best;
      releasePass(state, 40);
    }
    return;
  }
  const goalX = carrier.team.dir > 0 ? PITCH.length / 2 : -PITCH.length / 2;
  const distGoal = Math.abs(goalX - state.ball.pos.x);
  if (distGoal < 22 && Math.random() < dt * 0.6) {
    state.aim = { x: goalX, z: (Math.random() - 0.5) * 5 };
    releaseShot(state, 55 + Math.random() * 35);
    return;
  }
  if (Math.random() < dt * 0.12) {
    state.aim = { x: carrier.pos.x + carrier.team.dir * 20, z: (Math.random() - 0.5) * 30 };
    state.passTarget = pickReceiver(state);
    if (state.passTarget) releasePass(state, 45 + Math.random() * 25);
    return;
  }
  const tz = clamp(state.ball.pos.z * 0.7, -28, 28);
  movePlayerToward(carrier, goalX - carrier.team.dir * 2, tz, topSpeedFor(carrier, false), dt, 'move');
}

// Where a player stands when the ball is elsewhere: home spot shifted
// toward the ball, so the team keeps its shape and tracks back.
function shapeTarget(player, ball, attacking) {
  const shift = attacking ? 0.35 : 0.22;
  const tx = player.home.x + (ball.pos.x - player.home.x) * shift;
  const tz = player.home.z + (ball.pos.z - player.home.z) * shift;
  return {
    x: clamp(tx, -PITCH.length / 2 + 2, PITCH.length / 2 - 2),
    z: clamp(tz, -PITCH.width / 2 + 2, PITCH.width / 2 - 2),
  };
}

export function updateTeamAI(state, dt) {
  const { ball, players } = state;
  const ballTeam = ball.owner ? ball.owner.team : ball.lastTouch;
  // The AI carrier plays the ball; everyone else takes a shape.
  if (ball.owner && !ball.owner.controlled) updateBallCarrierAI(state, ball.owner, dt);
  for (const p of players) {
    if (p.controlled) continue;
    if (p.role === 'GK') { updateKeeper(state, p, dt); continue; }
    if (ball.owner === p) continue; // the carrier is driven above
    const myBall = ballTeam === p.team;
    const distBall = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
    if (!myBall && distBall < 7 && p.stamina > 12) {
      // PRESSING: the nearest defender hunts the carrier. It costs stamina.
      p.pressing = true;
      movePlayerToward(p, ball.pos.x, ball.pos.z, topSpeedFor(p, true), dt, 'press');
      state.stats.presses += dt;
      if (distBall < 1.3 && ball.owner && ball.owner.team !== p.team) {
        tryTackle(state, p);
      }
    } else {
      p.pressing = false;
      const t = shapeTarget(p, ball, myBall);
      // Teammates of the carrier make runs into space ahead of the ball.
      const run = myBall && ball.owner && ball.owner !== p && distBall > 4;
      const tx = run ? t.x + p.facing.x * 6 : t.x;
      const tz = run ? t.z + (p.home.z > 0 ? 4 : -4) : t.z;
      movePlayerToward(p, tx, tz, topSpeedFor(p, false) * 0.85, dt, 'move');
    }
  }
  // Only one presser at a time reads clearly: the closest defender presses,
  // the next one holds the line.
  let best = null; let bestD = 7;
  for (const p of players) {
    if (p.pressing) {
      const d = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
      if (d < bestD) { bestD = d; best = p; }
    }
  }
  for (const p of players) if (p.pressing && p !== best) p.pressing = false;
  state.presser = best;
}

// A tackle: the presser wins the ball loose if the carrier is tired or
// the presser is fresh. Pressing hard now is paid for late.
function tryTackle(state, presser) {
  const carrier = state.ball.owner;
  if (!carrier) return;
  const edge = (presser.stamina - carrier.stamina) / 100;
  const chance = 0.35 + edge * 0.5;
  if (Math.random() < chance * 0.016) {
    state.ball.owner = null;
    state.ball.vel.set((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6);
    state.ball.lastTouch = presser.team;
    state.stats.tackles += 1;
    drainStamina(presser, 'press', 0.5);
    state.events.push({ type: 'tackle', text: `${presser.name} WINS IT BACK`, t: 0 });
  }
}

// The keeper: holds the line, shuffles with the ball, dives at shots.
function updateKeeper(state, keeper, dt) {
  const { ball } = state;
  const goalX = keeper.team.short === 'EMB' ? -PITCH.length / 2 : PITCH.length / 2;
  // The keeper reacts late: he only starts his dive when the ball is close,
  // so a well-placed shot from inside the box beats him to the corner.
  const shotComing = !ball.owner && ball.vel.length() > 12 &&
    Math.sign(ball.vel.x) === Math.sign(goalX - ball.pos.x) &&
    Math.abs(ball.pos.x - goalX) < 14;
  if (shotComing) {
    // Dive toward the ball's line: intercept where it crosses the goal line,
    // plus the dive error — a hard shot is misread, and the keeper guesses.
    const t = (goalX - ball.pos.x) / (ball.vel.x || 0.001);
    const iz = ball.pos.z + ball.vel.z * t + (state.shotInFlight?.diveErr ?? 0);
    movePlayerToward(keeper, goalX - Math.sign(goalX) * 1.2, clamp(iz, -3.4, 3.4), topSpeedFor(keeper, true), dt, 'sprint');
    // A save needs the keeper to actually get a hand to it: within a metre
    // of the ball as it crosses. A well-placed corner beats him.
    // (The save is counted once, by updateShotInFlight when it sees the catch.)
    if (Math.abs(ball.pos.x - goalX) < 2.2 && Math.abs(ball.pos.z - keeper.pos.z) < 1.0 && ball.height < 2.2) {
      // SAVED: the keeper smothers it. (The save itself is counted once, by
      // updateShotInFlight when it sees the keeper take the ball.)
      ball.vel.set(0, 0, 0); ball.vy = 0; ball.height = 0.4;
      ball.owner = keeper;
      state.events.push({ type: 'save', text: `${keeper.name} SAVES!`, t: 0 });
    }
    return;
  }
  // Hold the line: shuffle across the mouth with the ball's angle — but stay
  // near the centre, or every corner shot is covered before it arrives.
  const tx = goalX - Math.sign(goalX) * 1.6;
  const tz = clamp(ball.pos.z * 0.25, -2, 2);
  movePlayerToward(keeper, tx, tz, topSpeedFor(keeper, false), dt, 'move');
}
