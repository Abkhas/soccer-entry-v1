// passing.js — charged passes: power meter, lane to the receiver, completion.
// One job: turning a held SPACE into a ball that travels to a teammate.
const THREE = window.THREE;
import { passError, payActionCost } from './stamina.js';

export function createPassLane(scene) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd21a, transparent: true, opacity: 0.9 }));
  line.frustumCulled = false;
  line.visible = false;
  scene.add(line);
  // Receiver marker: a small pulsing ring at the aimed teammate's feet.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.0, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd21a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.visible = false;
  scene.add(ring);
  return { line, ring };
}

// Best receiver: the teammate nearest the mouse aim point, preferring one
// ahead of the passer (a pass should move the team forward, not backward).
export function pickReceiver(state) {
  const passer = state.ball.owner;
  if (!passer) return null;
  let best = null; let bestScore = Infinity;
  for (const p of state.players) {
    if (p.team !== passer.team || p === passer) continue;
    const dAim = Math.hypot(p.pos.x - state.aim.x, p.pos.z - state.aim.z);
    const dPass = Math.hypot(p.pos.x - passer.pos.x, p.pos.z - passer.pos.z);
    const forward = (p.pos.x - passer.pos.x) * passer.team.dir;
    const score = dAim + dPass * 0.15 - Math.max(0, forward) * 0.4;
    if (score < bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export function showPassLane(state, receiver) {
  const lane = state.passLane;
  const passer = state.ball.owner;
  if (!passer || !receiver) { lane.line.visible = false; lane.ring.visible = false; return; }
  const pos = lane.line.geometry.attributes.position;
  pos.setXYZ(0, passer.pos.x, 0.25, passer.pos.z);
  pos.setXYZ(1, receiver.pos.x, 0.25, receiver.pos.z);
  pos.needsUpdate = true;
  lane.line.visible = true;
  lane.ring.visible = true;
  lane.ring.position.set(receiver.pos.x, 0.05, receiver.pos.z);
  // Frozen in shot mode, so the staged frame re-captures byte-identical.
  const pulse = state.shotMode ? 1 : 0.85 + Math.sin(performance.now() / 120) * 0.15;
  lane.ring.scale.set(pulse, pulse, pulse);
}

export function hidePassLane(state) {
  state.passLane.line.visible = false;
  state.passLane.ring.visible = false;
}

// Release a charged pass: power sets the speed, stamina sets the error.
export function releasePass(state, power) {
  const passer = state.ball.owner;
  const receiver = state.passTarget;
  if (!passer || !receiver) return false;
  const err = passError(passer.stamina);
  const tx = receiver.pos.x + receiver.facing.x * 2 + (Math.random() - 0.5) * err * 2;
  const tz = receiver.pos.z + receiver.facing.z * 2 + (Math.random() - 0.5) * err * 2;
  const dx = tx - state.ball.pos.x;
  const dz = tz - state.ball.pos.z;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 9 + power * 0.22; // 9–31 units/s: a pass that travels.
  state.ball.vel.set((dx / dist) * speed, 0, (dz / dist) * speed);
  state.ball.owner = null;
  state.ball.lastTouch = passer.team;
  state.stats.passesAtt += 1;
  state.passPending = { receiver, t: 0 };
  payActionCost(passer, 'pass');
  state.audio.kick();
  return true;
}

// A pass completes when the intended receiver (or any teammate) takes it
// within 1.6 s; otherwise it is a turnover.
export function updatePassPending(state, dt) {
  const pending = state.passPending;
  if (!pending) return;
  pending.t += dt;
  const b = state.ball;
  if (b.owner === pending.receiver) {
    state.stats.passesComp += 1;
    state.passPending = null;
    return;
  }
  if (b.owner) { state.passPending = null; return; } // intercepted or loose
  if (pending.t > 1.6) state.passPending = null;
}
