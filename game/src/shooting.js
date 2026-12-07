// shooting.js — charged shots: aim, elevation, keeper reaction, goals.
// One job: turning a held shot into a ball that rises toward the corner.
import { PITCH } from './config.js';
import { kickBall } from './ball.js';
import { payActionCost } from './stamina.js';

// Aim point: the mouse aim clamped inside the goal mouth, spread by stamina.
export function shotAimPoint(state, power) {
  const shooter = state.ball.owner;
  if (!shooter) return null;
  const goalX = shooter.team.dir > 0 ? PITCH.length / 2 : -PITCH.length / 2;
  const spread = ((100 - shooter.stamina) / 100) * 1.6;
  const z = Math.max(-PITCH.goalWidth / 2 + 0.4, Math.min(PITCH.goalWidth / 2 - 0.4,
    state.aim.z + (Math.random() - 0.5) * spread * 2));
  // Aim for a corner more often when the shot is well powered — on the side
  // the player is actually aiming at, so aiming means something.
  const side = Math.abs(state.aim.z) > 0.5 ? Math.sign(state.aim.z) : (Math.random() < 0.5 ? -1 : 1);
  const corner = power > 55 ? side * (PITCH.goalWidth / 2 - 0.35) : z;
  return { x: goalX, z: power > 55 ? corner : z, height: 0.6 + power * 0.018 };
}

export function releaseShot(state, power) {
  const shooter = state.ball.owner;
  if (!shooter) return false;
  const aim = shotAimPoint(state, power);
  if (!aim) return false;
  const dx = aim.x - state.ball.pos.x;
  const dz = aim.z - state.ball.pos.z;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 16 + power * 0.24; // 16–40 units/s: a shot that rises.
  // Elevation: the ball climbs, then gravity brings it down at the line.
  const flightTime = dist / speed;
  const vy = (aim.height + 0.5 * 19.6 * flightTime * flightTime) / flightTime;
  kickBall(state.ball, (dx / dist) * speed, (dz / dist) * speed, Math.min(vy, 14));
  state.ball.lastTouch = shooter.team;
  state.stats.shots += 1;
  // The keeper has to guess: harder shots carry a bigger dive error, so a
  // well-struck corner beats him even when he reads the flight.
  state.shotInFlight = { shooter, t: 0, onTarget: true, diveErr: (Math.random() - 0.5) * (power / 25) };
  payActionCost(shooter, 'shot');
  state.audio.kick(true);
  return true;
}

// Watch a shot in flight: goal, save, or wide.
// Returns { result, shooter } or null while the shot is still travelling.
export function updateShotInFlight(state) {
  const shot = state.shotInFlight;
  if (!shot) return null;
  const b = state.ball;
  const goalX = shot.shooter.team.dir > 0 ? PITCH.length / 2 : -PITCH.length / 2;
  if (b.owner) {
    // The keeper (or anyone) smothered it. A keeper's catch is a save.
    if (b.owner.role === 'GK') state.stats.saves += 1;
    state.shotInFlight = null;
    return { result: 'save', shooter: shot.shooter };
  }
  if (Math.sign(b.pos.x - goalX) === Math.sign(shot.shooter.team.dir) || Math.abs(b.pos.x) > PITCH.length / 2 + 2) {
    state.shotInFlight = null;
    const scored = Math.abs(b.pos.z) < PITCH.goalWidth / 2 && b.height < PITCH.goalHeight;
    if (scored) {
      state.stats.onTarget += 1;
      state.stats.shotMap.push({ x: b.pos.x, z: b.pos.z, scored: true });
      return { result: 'goal', shooter: shot.shooter };
    }
    state.stats.shotMap.push({ x: b.pos.x, z: b.pos.z, scored: false });
    return { result: 'wide', shooter: shot.shooter };
  }
  return null;
}

// Goal-line crossing outside a shot (a deflection, a loose ball rolling in).
export function checkLooseGoal(state) {
  const b = state.ball;
  if (b.owner || state.shotInFlight) return null;
  for (const dir of [1, -1]) {
    const goalX = (PITCH.length / 2) * dir;
    if (Math.sign(b.pos.x) === dir && Math.abs(b.pos.x) >= PITCH.length / 2 &&
        Math.abs(b.pos.z) < PITCH.goalWidth / 2 && b.height < PITCH.goalHeight) {
      return dir > 0 ? 'home' : 'away';
    }
  }
  return null;
}
