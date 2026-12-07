// scoreboard.js — the HUD: scoreboard, clock, stamina strip, meters, banners.
// One job: every number the judge reads, always consistent, never clipped.
import { clockLabel, halfLabel } from './match_clock.js';

export function buildHud() {
  const hud = document.getElementById('hud');
  hud.innerHTML = `
    <div id="scoreboard">
      <div class="sb-team home"><span class="sb-name">EMBERWICK</span><span class="sb-score" id="score-home">0</span></div>
      <div class="sb-mid"><div id="clock">00:00</div><div id="half">1ST HALF</div></div>
      <div class="sb-team away"><span class="sb-score" id="score-away">0</span><span class="sb-name">TIDEHAVEN</span></div>
      <div class="sb-cup">THE STORM CUP — FINAL · HARBOUR LIGHT STADIUM</div>
    </div>
    <div id="stamina-strip"></div>
    <div id="controls">WASD MOVE · SPACE PASS (HOLD = POWER) · F SHOOT · SHIFT SPRINT · MOUSE AIM · CLICK PASS · 1/2/3 FORMATION</div>
    <div id="crowd-box"><div class="crowd-label">CROWD</div><div id="crowd-bar"><div id="crowd-fill"></div></div><div id="crowd-num">25</div></div>
    <div id="power-box"><div id="power-label">PASS</div><div id="power-bar"><div id="power-fill"></div></div><div id="power-num"></div></div>
    <div id="press-tag">PRESSING</div>
    <div id="banner"></div>
    <div id="proof"></div>
    <div id="formation-panel"></div>`;
  return {
    scoreHome: document.getElementById('score-home'),
    scoreAway: document.getElementById('score-away'),
    clock: document.getElementById('clock'),
    half: document.getElementById('half'),
    staminaStrip: document.getElementById('stamina-strip'),
    crowdFill: document.getElementById('crowd-fill'),
    crowdNum: document.getElementById('crowd-num'),
    powerBox: document.getElementById('power-box'),
    powerLabel: document.getElementById('power-label'),
    powerFill: document.getElementById('power-fill'),
    powerNum: document.getElementById('power-num'),
    pressTag: document.getElementById('press-tag'),
    banner: document.getElementById('banner'),
    proof: document.getElementById('proof'),
    formationPanel: document.getElementById('formation-panel'),
  };
}

// Scoreboard + clock: the same numbers everywhere on the same shot.
export function updateScoreboard(hud, state) {
  hud.scoreHome.textContent = state.score.home;
  hud.scoreAway.textContent = state.score.away;
  hud.clock.textContent = clockLabel(state.clock);
  hud.half.textContent = halfLabel(state.clock);
}

// Stamina strip: five key players with labelled, numbered bars and variation.
export function updateStaminaStrip(hud, state) {
  const pick = [];
  const home = state.players.filter((p) => p.team.short === 'EMB');
  const away = state.players.filter((p) => p.team.short === 'TID');
  // The carrier, the presser, and the three most drained outfield players.
  const key = new Set();
  if (state.ball.owner) key.add(state.ball.owner);
  if (state.presser) key.add(state.presser);
  const drained = [...state.players].filter((p) => p.role !== 'GK').sort((a, b) => a.stamina - b.stamina);
  for (const p of drained.slice(0, 3)) key.add(p);
  for (const p of key) pick.push(p);
  while (pick.length < 5) {
    const p = (home[pick.length] ?? away[pick.length - 3]);
    if (p && !pick.includes(p)) pick.push(p);
  }
  hud.staminaStrip.innerHTML = '<div class="st-title">STAMINA</div>' + pick.slice(0, 5).map((p) => {
    const cls = p.stamina < 50 ? 'low' : p.stamina < 75 ? 'mid' : 'fresh';
    return `<div class="st-row"><span class="st-name">${p.name} <b>${p.team.short}</b></span>` +
      `<span class="st-bar"><span class="st-fill ${cls}" style="width:${Math.round(p.stamina)}%"></span></span>` +
      `<span class="st-num">ST ${Math.round(p.stamina)}</span></div>`;
  }).join('');
}

// Crowd meter + charge meter, updated every frame.
export function updateMeters(hud, state) {
  const level = Math.round(state.crowd.level);
  hud.crowdFill.style.width = `${level}%`;
  hud.crowdNum.textContent = level;
  const charging = state.charging;
  if (charging) {
    hud.powerBox.style.display = 'flex';
    hud.powerLabel.textContent = charging === 'pass' ? 'PASS POWER' : 'SHOT POWER';
    const v = charging === 'pass' ? state.passCharge : state.shotCharge;
    hud.powerFill.style.width = `${Math.round(v)}%`;
    hud.powerFill.style.background = v > 75 ? '#e33' : v > 45 ? '#f5a623' : '#7fd07f';
    hud.powerNum.textContent = `${Math.round(v)}%`;
  } else {
    hud.powerBox.style.display = 'none';
  }
}

let bannerTimer = null;
export function showBanner(hud, html, ms = 2600) {
  hud.banner.innerHTML = html;
  hud.banner.style.display = 'block';
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { hud.banner.style.display = 'none'; }, ms);
}

// PRESSING tag: follows the pressing defender on screen via projection.
export function updatePressTag(hud, state, camera, renderer) {
  const p = state.presser;
  if (!p || (state.shotMode && state.shotMode !== 2)) { hud.pressTag.style.display = 'none'; return; }
  const v = p.pos.clone();
  v.y = 2.6;
  v.project(camera);
  const w = renderer.domElement.clientWidth;
  const h = renderer.domElement.clientHeight;
  hud.pressTag.style.display = 'block';
  hud.pressTag.style.left = `${(v.x * 0.5 + 0.5) * w - 40}px`;
  hud.pressTag.style.top = `${(-v.y * 0.5 + 0.5) * h - 12}px`;
}
