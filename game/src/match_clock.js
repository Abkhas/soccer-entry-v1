// match_clock.js — the match clock: halves, halftime, full time.
// One job: turn real seconds into a football clock that reaches 90:00.
import { HALF_MINUTES, MATCH_END, CLOCK_RATE } from './config.js';

export function createMatchClock() {
  return { minutes: 0, half: 1, phase: 'kickoff', phaseT: 0, over: false };
}

export function clockLabel(clock) {
  const total = Math.min(clock.minutes, MATCH_END);
  const m = Math.floor(total);
  const s = Math.floor((total - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function halfLabel(clock) {
  if (clock.phase === 'fulltime') return 'FULL TIME';
  if (clock.phase === 'halftime') return 'HALF TIME';
  return clock.half === 1 ? '1ST HALF' : '2ND HALF';
}

// Advance the clock by real seconds. Returns an event name or null:
// 'halftime' at 45:00, 'fulltime' at 90:00. The clock never runs past 90:00.
export function advanceClock(clock, dtSeconds) {
  if (clock.over) return null;
  if (clock.phase !== 'play') return null;
  clock.minutes += dtSeconds * CLOCK_RATE;
  if (clock.half === 1 && clock.minutes >= HALF_MINUTES) {
    clock.minutes = HALF_MINUTES;
    clock.phase = 'halftime';
    clock.phaseT = 0;
    return 'halftime';
  }
  if (clock.minutes >= MATCH_END) {
    clock.minutes = MATCH_END;
    clock.phase = 'fulltime';
    clock.phaseT = 0;
    clock.over = true;
    return 'fulltime';
  }
  return null;
}

export function startSecondHalf(clock) {
  clock.half = 2;
  clock.phase = 'kickoff';
  clock.phaseT = 0;
}
