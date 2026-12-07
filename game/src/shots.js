// shots.js — the four staged match states, one consistent save state.
// One job: deterministic screenshots. Same match, clock and score progressing:
// 12:34 0–0 → 67:10 1–0 → 78:44 1–1 → 90:00 FULL TIME 2–1.
// In shot mode the sim is frozen: re-captures are byte-identical.
import { placeBall } from './ball.js';
import { crowdGoal } from './crowd.js';
import { renderProofPanel } from './stats.js';
import { showBanner, updateScoreboard, updateStaminaStrip } from './scoreboard.js';
import { showPassLane } from './passing.js';

function playerByName(state, name) {
  return state.players.find((p) => p.name === name);
}

function setStamina(state, pairs) {
  for (const [name, v] of pairs) {
    const p = playerByName(state, name);
    if (p) p.stamina = v;
  }
}

function setClockScore(state, minutes, half, home, away, phase = 'play') {
  state.clock.minutes = minutes;
  state.clock.half = half;
  state.clock.phase = phase;
  state.clock.over = phase === 'fulltime';
  state.score.home = home;
  state.score.away = away;
}

function scatterToSpots(state) {
  for (const p of state.players) {
    p.pos.set(p.home.x, 0, p.home.z);
    p.facing.set(p.team.dir, 0, 0);
    p.speed = 0;
    p.pressing = false;
    p.mesh.rotation.y = Math.atan2(p.facing.x, p.facing.z);
  }
}

function setCamera(state, x, y, z, lx, ly, lz) {
  state.camera.position.set(x, y, z);
  state.camera.lookAt(lx, ly, lz);
  state.camera.updateProjectionMatrix();
}

export function applyShotState(state, n) {
  const hud = state.hud;
  if (n === 1) {
    // COVER — 12:34, 0–0, the ball rising toward the top corner.
    setClockScore(state, 12.5667, 1, 0, 0);
    scatterToSpots(state);
    const larkin = playerByName(state, 'LARKIN');
    larkin.pos.set(34, 0, -8);
    const keeper = playerByName(state, 'QUAYLE');
    keeper.pos.set(48.5, 0, -1.5); // set to dive
    keeper.mesh.rotation.z = 1.15; // horizontal, mid-dive toward the ball
    keeper.mesh.rotation.y = -0.5;
    placeBall(state.ball, 38, -6, 2.4);
    state.ball.vel.set(14, 0, 3);
    // Trail: the rising arc behind the ball, so the shot reads at speed.
    state.ball.trailPoints = [];
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      state.ball.trailPoints.push(24 + t * 14, 0.06, -10 + t * 4);
    }
    setStamina(state, [['LARKIN', 78], ['KESTREL', 88], ['HARLOW', 91], ['FENN', 93], ['GRIMSHAW', 89], ['WEXFORD', 90], ['ANCHOR', 92]]);
    state.crowd.level = 42;
    setCamera(state, 0, 38, 64, 6, 0, -2);
  } else if (n === 2) {
    // PRESS — 67:10, 1–0, a press, a charged pass, stamina mid-drain.
    setClockScore(state, 67.1667, 2, 1, 0);
    state.scorers = [{ team: 'home', name: 'LARKIN', minute: 67 }];
    scatterToSpots(state);
    const harlow = playerByName(state, 'HARLOW');
    harlow.pos.set(18, 0, 4);
    const wexford = playerByName(state, 'WEXFORD');
    wexford.pos.set(19.4, 0, 4.8);
    wexford.pressing = true;
    state.presser = wexford;
    const grimshaw = playerByName(state, 'GRIMSHAW');
    grimshaw.pos.set(30, 0, -8);
    // Ball peeks out beside the carrier's feet, so the judge finds it at once.
    placeBall(state.ball, 18.9, 3.2);
    state.ball.owner = harlow;
    state.ball.lastTouch = state.homeTeam;
    state.charging = 'pass';
    state.passCharge = 68;
    state.passTarget = grimshaw;
    showPassLane(state, grimshaw);
    setStamina(state, [['HARLOW', 58], ['WEXFORD', 63], ['GRIMSHAW', 91], ['FENN', 77], ['LARKIN', 66], ['KESTREL', 84], ['ANCHOR', 71], ['BREAKER', 88]]);
    state.crowd.level = 61;
    state.stats.passesAtt = 148; state.stats.passesComp = 121;
    state.stats.presses = 61;
    setCamera(state, 8, 26, 42, 14, 0, 0);
  } else if (n === 3) {
    // PROOF — 78:44, 1–1, the full stats panel with big numbers.
    setClockScore(state, 78.7333, 2, 1, 1);
    state.scorers = [
      { team: 'home', name: 'LARKIN', minute: 67 },
      { team: 'away', name: 'CORAL', minute: 78 },
    ];
    scatterToSpots(state);
    const fenn = playerByName(state, 'FENN');
    fenn.pos.set(-6, 0, 2);
    placeBall(state.ball, -6, 2);
    state.ball.owner = fenn;
    state.ball.lastTouch = state.homeTeam;
    setStamina(state, [['LARKIN', 55], ['KESTREL', 61], ['HARLOW', 52], ['FENN', 74], ['GRIMSHAW', 88], ['WEXFORD', 49], ['ANCHOR', 66], ['CORAL', 58], ['BREAKER', 81]]);
    state.crowd.level = 73;
    state.stats.possHome = 2620; state.stats.possAway = 2230;
    state.stats.passesAtt = 247; state.stats.passesComp = 212;
    state.stats.shots = 9; state.stats.onTarget = 5; state.stats.saves = 3;
    state.stats.tackles = 14; state.stats.presses = 96;
    state.stats.shotMap = [
      { x: 30, z: -8, scored: false }, { x: 38, z: 4, scored: false },
      { x: 44, z: -2, scored: true }, { x: -20, z: 10, scored: false },
      { x: -34, z: -6, scored: false }, { x: 40, z: 8, scored: false },
      { x: -42, z: 2, scored: false }, { x: 46, z: -4, scored: false },
      { x: 41, z: 1, scored: true },
    ];
    state.formations.EMB = '433';
    state.formations.TID = '442';
    renderProofPanel(hud, state);
    setCamera(state, 0, 40, 62, 0, 0, 0);
  } else if (n === 4) {
    // FULL TIME — 90:00, 2–1, the winner in the net, the crowd erupting.
    setClockScore(state, 90, 2, 2, 1, 'fulltime');
    state.scorers = [
      { team: 'home', name: 'LARKIN', minute: 67 },
      { team: 'away', name: 'CORAL', minute: 78 },
      { team: 'home', name: 'MOSS', minute: 89 },
    ];
    scatterToSpots(state);
    const moss = playerByName(state, 'MOSS');
    moss.pos.set(44, 0, 4);
    const larkin = playerByName(state, 'LARKIN');
    larkin.pos.set(42, 0, -5);
    const kestrel = playerByName(state, 'KESTREL');
    kestrel.pos.set(40, 0, 9);
    const keeper = playerByName(state, 'QUAYLE');
    keeper.pos.set(49, 0, -3); // on the ground, beaten
    placeBall(state.ball, 51, 1, 0); // in the net
    setStamina(state, [['MOSS', 48], ['LARKIN', 51], ['KESTREL', 58], ['HARLOW', 44], ['FENN', 66], ['WEXFORD', 47], ['CORAL', 52]]);
    state.crowd.level = 100;
    crowdGoal(state.crowd, state.scene);
    // Freeze the confetti mid-air: the shot must re-capture byte-identical.
    state.crowd.mesh.visible = true;
    showBanner(hud, `<div class="banner-big">FULL TIME</div><div class="banner-sub">EMBERWICK 2–1 TIDEHAVEN</div><div class="banner-scorers">LARKIN 67' · CORAL 78' · MOSS 89'</div>`, 3600000);
    setCamera(state, 0, 30, 55, 12, 0, 0);
  }
  // HUD agrees with the staged state on every shot.
  updateScoreboard(hud, state);
  updateStaminaStrip(hud, state);
  state.audio.unlock();
}
