// main.js — boot, game loop, wiring only.
// One job: own the state, run the loop, and let the one-job files do the work.
const THREE = window.THREE;
import { HOME, AWAY, ROSTER_HOME, ROSTER_AWAY, SUBS_HOME, SUBS_AWAY, FORMATIONS, PITCH } from './config.js';
import { createMatchClock, advanceClock, startSecondHalf, clockLabel } from './match_clock.js';
import { createPitch } from './pitch.js';
import { createBall, placeBall, updateBall, syncBallVisuals, kickBall } from './ball.js';
import { createPlayer, movePlayerToward, syncPlayerMesh, topSpeedFor } from './player.js';
import { updateTeamAI } from './team_ai.js';
import { createPassLane, pickReceiver, showPassLane, hidePassLane, releasePass, updatePassPending } from './passing.js';
import { releaseShot, updateShotInFlight, checkLooseGoal } from './shooting.js';
import { applyFormation, applyHalftime, formationOptions } from './formation.js';
import { createCrowdFx, crowdTick, crowdGoal, crowdShot, crowdSave } from './crowd.js';
import { buildHud, updateScoreboard, updateStaminaStrip, updateMeters, showBanner, updatePressTag } from './scoreboard.js';
import { createStats } from './stats.js';
import { createAudio } from './audio.js';
import { createInput, moveVector, isSprinting } from './input.js';
import { applyShotState } from './shots.js';

const params = new URLSearchParams(location.search);
const shotMode = Number(params.get('shot') || 0);

// --- Renderer, scene, lights -------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8ec9ee); // bright daytime sky
scene.fog = new THREE.Fog(0x8ec9ee, 120, 220);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400);
camera.position.set(0, 40, 62);
camera.lookAt(0, 0, 0);
scene.add(new THREE.AmbientLight(0xffffff, 0.75));
const sun = new THREE.DirectionalLight(0xfff2d0, 1.1);
sun.position.set(40, 60, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
sun.shadow.camera.top = 50; sun.shadow.camera.bottom = -50;
scene.add(sun);

// --- State -------------------------------------------------------------------
const state = {
  scene, camera, renderer, shotMode,
  clock: createMatchClock(),
  score: { home: 0, away: 0 },
  scorers: [],
  players: [],
  ball: null, passLane: null, crowd: null, stats: createStats(),
  audio: createAudio(),
  homeTeam: HOME, awayTeam: AWAY,
  formations: { EMB: '433', TID: '442' },
  subsAvailable: { EMB: SUBS_HOME, TID: SUBS_AWAY },
  subsUsed: { EMB: 0, TID: 0 },
  aim: { x: 0, z: 0 },
  charging: null, passCharge: 0, shotCharge: 0, passTarget: null, passPending: null,
  shotInFlight: null, presser: null, controlled: null,
  clickPass: false, clickShoot: false, requestFormation: null, paused: false,
  events: [],
  hud: null, input: null,
};

// Debug hook for the local playtest only: lets the CDP playtest read and
// drive match state (clock, ball, players). Never used by the game itself.
window.__stormcup = state;

createPitch(scene);
state.ball = createBall(scene);
state.passLane = createPassLane(scene);
state.crowd = createCrowdFx(scene);
state.hud = buildHud();
state.input = createInput(state, renderer);

// Players: 11 a side, home spots from the 4-3-3, away mirrored.
ROSTER_HOME.forEach((def, i) => {
  state.players.push(createPlayer(scene, HOME, def, i, FORMATIONS['433'].spots[i], false));
});
ROSTER_AWAY.forEach((def, i) => {
  state.players.push(createPlayer(scene, AWAY, def, i, FORMATIONS['433'].spots[i], true));
});

function nearestHomeToBall() {
  let best = null; let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== HOME) continue;
    const d = Math.hypot(state.ball.pos.x - p.pos.x, state.ball.pos.z - p.pos.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function setControlled(p) {
  for (const q of state.players) q.controlled = false;
  state.controlled = p;
  if (p) p.controlled = true;
}

function resetKickoff(kickTeam) {
  for (const p of state.players) {
    p.pos.set(p.home.x, 0, p.home.z);
    p.facing.set(p.team.dir, 0, 0);
    p.speed = 0;
    p.pressing = false;
    p.mesh.rotation.y = Math.atan2(p.facing.x, p.facing.z);
  }
  placeBall(state.ball, 0, 0);
  const taker = state.players.find((p) => p.team === kickTeam && p.name === (kickTeam === HOME ? 'FENN' : 'WEXFORD'));
  state.ball.owner = taker;
  state.ball.lastTouch = kickTeam;
  // Glue the ball to the taker's feet at once, so "nearest to the ball"
  // means the taker — not a forward standing near the centre spot.
  state.ball.pos.set(taker.pos.x + taker.facing.x * 0.9, 0.42, taker.pos.z + taker.facing.z * 0.9);
  state.clock.phase = 'kickoff';
  state.clock.phaseT = 0;
  state.passPending = null;
  state.shotInFlight = null;
  setControlled(kickTeam === HOME ? taker : nearestHomeToBall());
}

function onGoal(scoringTeam, scorerName) {
  state.score[scoringTeam === HOME ? 'home' : 'away'] += 1;
  const minute = Math.max(1, Math.round(state.clock.minutes));
  state.scorers.push({ team: scoringTeam === HOME ? 'home' : 'away', name: scorerName, minute });
  crowdGoal(state.crowd, scene);
  state.audio.cheer();
  state.audio.whistle();
  const sc = state.score;
  showBanner(state.hud,
    `<div class="banner-big">GOAL!</div><div class="banner-sub">${scorerName} — EMBERWICK ${sc.home}–${sc.away} TIDEHAVEN</div>`);
  state.clock.phase = 'goal';
  state.clock.phaseT = 0;
  state.ball.owner = null;
  state.ball.vel.set(0, 0, 0);
}

function restartAfterGoal() {
  const conceded = state.scorers[state.scorers.length - 1].team === 'home' ? AWAY : HOME;
  resetKickoff(conceded);
}

function outOfBoundsRestart() {
  const b = state.ball;
  if (b.owner) return;
  const last = b.lastTouch || HOME;
  const other = last === HOME ? AWAY : HOME;
  // Goal kick / throw-in, simplified: the other team restarts from the spot.
  const x = Math.max(-50, Math.min(50, b.pos.x));
  const z = Math.max(-32, Math.min(32, b.pos.z));
  let near = null; let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== other) continue;
    const d = Math.hypot(p.pos.x - x, p.pos.z - z);
    if (d < bestD) { bestD = d; near = p; }
  }
  if (!near) return;
  near.pos.set(x, 0, z);
  placeBall(state.ball, x, z);
  state.ball.owner = near;
  state.ball.lastTouch = other;
  state.clock.phase = 'setpiece';
  state.clock.phaseT = 0;
}

function showHalftimePanel() {
  const hud = state.hud;
  const opts = formationOptions().map((f) => {
    const chosen = state.formations.EMB === f.key;
    return `<button class="fmt-btn ${chosen ? 'chosen' : ''}" data-fmt="${f.key}">${f.label}<span>${f.blurb}</span></button>`;
  }).join('');
  hud.formationPanel.innerHTML = `
    <div class="fmt-inner">
      <div class="fmt-head">HALF TIME — EMBERWICK ${state.score.home}–${state.score.away} TIDEHAVEN</div>
      <div class="fmt-sub">Change shape. Fresh legs come on for the most drained player.</div>
      <div class="fmt-row">${opts}</div>
      <button class="fmt-go" id="fmt-go">START 2ND HALF ▸</button>
    </div>`;
  hud.formationPanel.style.display = 'block';
  hud.formationPanel.querySelectorAll('.fmt-btn').forEach((btn) => {
    btn.addEventListener('click', () => { state.requestFormation = btn.dataset.fmt; });
  });
  document.getElementById('fmt-go').addEventListener('click', () => {
    hud.formationPanel.style.display = 'none';
    startSecondHalf(state.clock);
    applyHalftime(state);
    resetKickoff(AWAY);
  });
}

function showFullTime() {
  const sc = state.score;
  const list = state.scorers.map((s) => `${s.name} ${s.minute}'`).join(' · ');
  showBanner(state.hud,
    `<div class="banner-big">FULL TIME</div><div class="banner-sub">EMBERWICK ${sc.home}–${sc.away} TIDEHAVEN</div><div class="banner-scorers">${list || 'NO GOALS'}</div>`,
    3600000);
  state.audio.whistle(true);
  state.crowd.level = 100;
}

// --- Shot mode: frozen staged state -----------------------------------------
if (shotMode >= 1 && shotMode <= 4) {
  applyShotState(state, shotMode);
  const controlled = shotMode === 2 ? state.players.find((p) => p.name === 'HARLOW') : null;
  if (controlled) setControlled(controlled);
  for (const p of state.players) syncPlayerMesh(p);
  syncBallVisuals(state.ball, 0);
  updateMeters(state.hud, state);
  updatePressTag(state.hud, state, camera, renderer);
  document.getElementById('status').textContent =
    `SHOT ${shotMode} SCORE ${state.score.home}-${state.score.away} CLOCK ${clockLabel(state.clock)} PHASE ${state.clock.phase}`;
  const renderStatic = () => { renderer.render(scene, camera); requestAnimationFrame(renderStatic); };
  renderStatic();
} else {
  // --- Live match ------------------------------------------------------------
  resetKickoff(HOME);
  state.clock.phase = 'play';
  let last = performance.now();
  const statusEl = document.getElementById('status');

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (state.paused) { renderer.render(scene, camera); return; }
    const clock = state.clock;

    // Phase timers: goal celebration, kickoff, set-piece.
    if (clock.phase === 'goal' || clock.phase === 'kickoff' || clock.phase === 'setpiece') {
      clock.phaseT += dt;
      const hold = clock.phase === 'goal' ? 3.0 : 1.4;
      if (clock.phaseT >= hold) {
        if (clock.phase === 'goal') restartAfterGoal();
        else clock.phase = 'play';
      }
    }

    if (clock.phase === 'play') {
      const ev = advanceClock(clock, dt);
      if (ev === 'halftime') {
        state.audio.whistle();
        showHalftimePanel();
        resetKickoff(AWAY);
        state.clock.phase = 'halftime';
      } else if (ev === 'fulltime') {
        showFullTime();
      }
    }

    // Formation requests (keys 1/2/3 or halftime buttons).
    if (state.requestFormation) {
      if (clock.phase === 'halftime' || clock.phase === 'kickoff') {
        applyFormation(state, HOME, state.requestFormation);
        if (clock.phase === 'halftime') showHalftimePanel();
      }
      state.requestFormation = null;
    }

    // Possession clock.
    if (clock.phase === 'play' && state.ball.owner) {
      if (state.ball.owner.team === HOME) state.stats.possHome += dt;
      else state.stats.possAway += dt;
    }

    // --- Human control ------------------------------------------------------
    const ctrl = state.controlled;
    if (clock.phase === 'play' && ctrl) {
      const mv = moveVector(state.input);
      const sprint = isSprinting(state.input);
      if (mv.x !== 0 || mv.z !== 0) {
        movePlayerToward(ctrl, ctrl.pos.x + mv.x * 10, ctrl.pos.z + mv.z * 10,
          topSpeedFor(ctrl, sprint), dt, sprint ? 'sprint' : 'move');
        ctrl.facing.set(mv.x, 0, mv.z);
      } else if (state.ball.owner !== ctrl) {
        movePlayerToward(ctrl, state.ball.pos.x, state.ball.pos.z, topSpeedFor(ctrl, false) * 0.9, dt, 'move');
      }
      // Auto-switch control to the nearest home player when the ball is loose
      // or the opponents have it — and to the owner the moment we win it.
      if (state.ball.owner && state.ball.owner.team === HOME && state.ball.owner !== ctrl) {
        setControlled(state.ball.owner);
      } else if (!state.ball.owner || state.ball.owner.team !== HOME) {
        const near = nearestHomeToBall();
        if (near !== ctrl && Math.hypot(state.ball.pos.x - near.pos.x, state.ball.pos.z - near.pos.z) <
            Math.hypot(state.ball.pos.x - ctrl.pos.x, state.ball.pos.z - ctrl.pos.z) - 2) {
          setControlled(near);
        }
      }
      // Charging a pass or a shot.
      const hasBall = state.ball.owner === ctrl;
      if (hasBall && state.input.keys.has('Space') && !state.charging) {
        state.charging = 'pass'; state.passCharge = 0;
      }
      if (hasBall && state.input.keys.has('KeyF') && !state.charging) {
        state.charging = 'shot'; state.shotCharge = 0;
      }
      if (state.charging === 'pass') {
        if (!state.input.keys.has('Space')) {
          releasePass(state, state.passCharge);
          state.charging = null;
          hidePassLane(state);
        } else {
          state.passCharge = Math.min(100, state.passCharge + dt * 90);
          state.passTarget = pickReceiver(state);
          showPassLane(state, state.passTarget);
        }
      }
      if (state.charging === 'shot') {
        if (!state.input.keys.has('KeyF')) {
          releaseShot(state, state.shotCharge);
          state.charging = null;
        } else {
          state.shotCharge = Math.min(100, state.shotCharge + dt * 90);
        }
      }
      if (state.clickPass && hasBall) {
        state.passTarget = pickReceiver(state);
        releasePass(state, 55);
        hidePassLane(state);
      }
      if (state.clickShoot && hasBall) {
        releaseShot(state, 70);
      }
    }
    state.clickPass = false;
    state.clickShoot = false;

    // --- AI, ball, goals ----------------------------------------------------
    if (clock.phase === 'play') updateTeamAI(state, dt);
    updateBall(state.ball, dt);
    updatePassPending(state, dt);

    // Ball control: a loose ball is taken by the first player who reaches it.
    if (!state.ball.owner && clock.phase === 'play') {
      for (const p of state.players) {
        if (Math.hypot(state.ball.pos.x - p.pos.x, state.ball.pos.z - p.pos.z) < 1.1 && state.ball.height < 1.2) {
          // A keeper dives AT his line: he cannot cut out a shot still
          // five units out, however close the ball's path comes to him.
          const goalX = p.team.short === 'EMB' ? -PITCH.length / 2 : PITCH.length / 2;
          if (state.shotInFlight && p.role === 'GK' && Math.abs(state.ball.pos.x - goalX) > 3) continue;
          if (state.shotInFlight && p.role === 'GK' && state.ball.vel.length() > 18) {
            // PARRIED: a powerful shot is too hot to hold — the keeper palms
            // it away and the rebound stays live. That is a save, not a catch.
            state.ball.vel.set(-state.ball.vel.x * 0.45, 0, (Math.random() - 0.5) * 14);
            state.ball.vy = 3;
            state.stats.saves += 1;
            state.shotInFlight = null;
            crowdSave(state.crowd);
            break;
          }
          state.ball.owner = p;
          state.ball.lastTouch = p.team;
          if (p.team === HOME) setControlled(p);
          break;
        }
      }
    }

    const shotResult = updateShotInFlight(state);
    if (shotResult?.result === 'goal') {
      onGoal(shotResult.shooter.team, shotResult.shooter.name);
    } else if (shotResult?.result === 'save') {
      crowdSave(state.crowd);
    } else if (shotResult?.result === 'wide') {
      outOfBoundsRestart();
    }
    // A loose ball rolling over the line is a goal — but only while the
    // match is actually playing. During the goal celebration the ball sits
    // in the net, and checking it there would score once per frame.
    const looseGoal = clock.phase === 'play' ? checkLooseGoal(state) : null;
    if (looseGoal) {
      const team = looseGoal === 'home' ? HOME : AWAY;
      const scorer = state.ball.lastTouch === team
        ? (state.players.find((p) => p.team === team && p.role === 'FW')?.name ?? '—') : '—';
      onGoal(team, scorer);
    }
    // Out of bounds (not a goal): restart.
    if (!state.ball.owner && clock.phase === 'play' &&
        (Math.abs(state.ball.pos.x) > PITCH.length / 2 + 0.5 || Math.abs(state.ball.pos.z) > PITCH.width / 2 + 0.5)) {
      outOfBoundsRestart();
    }

    // Crowd + HUD.
    if (shotResult === null && state.ball.owner === null && state.ball.vel.length() > 12) crowdShot(state.crowd);
    crowdTick(state.crowd, dt);
    for (const p of state.players) syncPlayerMesh(p);
    updateScoreboard(state.hud, state);
    updateStaminaStrip(state.hud, state);
    updateMeters(state.hud, state);
    updatePressTag(state.hud, state, camera, renderer);
    statusEl.textContent =
      `SCORE ${state.score.home}-${state.score.away} CLOCK ${clockLabel(clock)} PHASE ${clock.phase} ` +
      `BALL ${state.ball.owner ? state.ball.owner.name : 'LOOSE'} CROWD ${Math.round(state.crowd.level)}`;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
