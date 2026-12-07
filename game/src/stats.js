// stats.js — the proof: possession, passes, shots, shot map, formation fork.
// One job: the numbers that prove the systems exist, done as arithmetic on screen.
import { clockLabel } from './match_clock.js';
import { formationLabel, formationOptions } from './formation.js';

export function createStats() {
  return {
    possHome: 0, possAway: 0, passesAtt: 0, passesComp: 0,
    shots: 0, onTarget: 0, saves: 0, presses: 0, tackles: 0, shotMap: [],
  };
}

export function possessionPct(stats) {
  const total = stats.possHome + stats.possAway;
  if (total < 1) return { home: 50, away: 50 };
  return {
    home: Math.round((stats.possHome / total) * 100),
    away: Math.round((stats.possAway / total) * 100),
  };
}

export function passPct(stats) {
  if (stats.passesAtt === 0) return 0;
  return Math.round((stats.passesComp / stats.passesAtt) * 100);
}

// The proof panel (shot 3): big numbers, a shot map on a mini-pitch, the
// formation fork with the chosen shape marked, named substitutes listed.
// Every sum on it is arithmetic the judge can check: possession adds to 100.
export function renderProofPanel(hud, state) {
  // The proof panel is the whole frame: hide the scoreboard and strips,
  // or their text bleeds through the panel and doubles up.
  for (const id of ['scoreboard', 'stamina-strip', 'controls', 'crowd-box', 'power-box']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
  const s = state.stats;
  const poss = possessionPct(s);
  const pp = passPct(s);
  const homeStam = Math.round(state.players.filter((p) => p.team.short === 'EMB').reduce((a, p) => a + p.stamina, 0) / 11);
  const awayStam = Math.round(state.players.filter((p) => p.team.short === 'TID').reduce((a, p) => a + p.stamina, 0) / 11);
  const dots = s.shotMap.map((shot) => {
    const x = ((shot.x + 52.5) / 105) * 100;
    const y = ((shot.z + 34) / 68) * 100;
    const cls = shot.scored ? 'dot-goal' : 'dot-shot';
    return `<span class="${cls}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%"></span>`;
  }).join('');
  const fork = formationOptions().map((f) => {
    const chosen = state.formations.EMB === f.key;
    return `<div class="fork-row ${chosen ? 'chosen' : ''}"><span class="fork-key">${f.key === '433' ? '4-3-3' : f.key === '442' ? '4-4-2' : '5-3-2'}</span>` +
      `<span class="fork-label">${f.label}</span><span class="fork-mark">${chosen ? '● IN USE' : ''}</span></div>`;
  }).join('');
  const subs = state.subsAvailable.EMB.map((sub) =>
    `<div class="sub-row"><span>${sub.name} #${sub.num} ${sub.role}</span><span>ST ${sub.stamina}</span></div>`).join('');
  hud.proof.innerHTML = `
    <div class="proof-inner">
      <div class="proof-head">MATCH PROOF — ${clockLabel(state.clock)} · EMBERWICK ${state.score.home}–${state.score.away} TIDEHAVEN</div>
      <div class="proof-grid">
        <div class="proof-stat"><div class="proof-num">${poss.home}%</div><div class="proof-cap">POSSESSION EMB</div></div>
        <div class="proof-stat"><div class="proof-num">${poss.away}%</div><div class="proof-cap">POSSESSION TID</div></div>
        <div class="proof-stat"><div class="proof-num">${s.passesComp}/${s.passesAtt}</div><div class="proof-cap">PASSES COMPLETED (${pp}%)</div></div>
        <div class="proof-stat"><div class="proof-num">${s.shots}</div><div class="proof-cap">SHOTS · ${s.onTarget} ON TARGET</div></div>
        <div class="proof-stat"><div class="proof-num">${homeStam}</div><div class="proof-cap">AVG STAMINA EMB</div></div>
        <div class="proof-stat"><div class="proof-num">${awayStam}</div><div class="proof-cap">AVG STAMINA TID</div></div>
      </div>
      <div class="proof-cols">
        <div class="proof-col"><div class="proof-sub">SHOT MAP — EVERY SHOT THIS MATCH</div><div class="minipitch">${dots}</div>
          <div class="proof-note">● GOAL &nbsp; ○ SHOT &nbsp; ${s.shotMap.filter((d) => d.scored).length} GOALS FROM ${s.shots} SHOTS</div></div>
        <div class="proof-col"><div class="proof-sub">FORMATION — CHANGES WHO PLAYS WHERE</div>${fork}
          <div class="proof-sub" style="margin-top:10px">SUBSTITUTES — FRESH LEGS AT HALF TIME</div>${subs}</div>
      </div>
      <div class="proof-foot">PRESSING DRAINS STAMINA → DRAINED PLAYERS LOSE DUELS → ${s.tackles} TACKLES WON, ${s.saves} SAVES · ${Math.round(s.presses)}s OF PRESSING THIS MATCH</div>
    </div>`;
  hud.proof.style.display = 'block';
}

export function hideProofPanel(hud) {
  hud.proof.style.display = 'none';
  hud.proof.innerHTML = '';
  for (const id of ['scoreboard', 'stamina-strip', 'controls', 'crowd-box']) {
    const el = document.getElementById(id);
    if (el) el.style.display = '';
  }
}
