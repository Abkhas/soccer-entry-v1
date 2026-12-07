// stamina.js — per-player stamina: drain, recovery, and what it costs.
// One job: stamina numbers. Sprinting and pressing drain it; drained
// players are slower and misplace passes; halftime restores it.
import { STAMINA } from './config.js';

export function createStamina(role) {
  // Forwards start a touch lower — they have been pressing all half.
  const base = role === 'FW' ? 88 : role === 'MF' ? 92 : 95;
  return base;
}

// Speed multiplier from stamina: a drained player (ST 40) runs at ~73%.
export function speedFactor(stamina) {
  return 0.55 + 0.45 * (stamina / 100);
}

// Pass error in pitch units from stamina: a drained passer misplaces it.
export function passError(stamina) {
  return ((100 - stamina) / 100) * 2.5;
}

export function drainStamina(player, activity, dt) {
  const rate =
    activity === 'sprint' ? STAMINA.sprintDrain :
    activity === 'press' ? STAMINA.pressDrain :
    activity === 'move' ? STAMINA.moveDrain : 0;
  player.stamina = Math.max(0, player.stamina - rate * dt);
}

export function recoverStamina(player, dt) {
  player.stamina = Math.min(100, player.stamina + STAMINA.idleRecovery * dt);
}

export function halftimeRecovery(players) {
  for (const p of players) {
    p.stamina = Math.min(100, p.stamina + STAMINA.halftimeRecovery);
  }
}

export function payActionCost(player, action) {
  const cost = action === 'tackle' ? STAMINA.tackleCost : action === 'shot' ? STAMINA.shotCost : STAMINA.passCost;
  player.stamina = Math.max(0, player.stamina - cost);
}
