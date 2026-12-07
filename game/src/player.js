// player.js — the players: kit figures, movement, facing, control ring.
// One job: turn a roster row into a moving figure on the pitch.
const THREE = window.THREE;
import { createStamina, speedFactor, drainStamina, recoverStamina } from './stamina.js';
import { SPEEDS } from './config.js';

export function createPlayer(scene, team, def, index, homeSpot, mirror) {
  const kit = team.kit;
  const isKeeper = def.role === 'GK';
  const group = new THREE.Group();
  // Body: kit shirt, shorts, socks, head. Readable kits at thumbnail.
  const shirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.5, 0.85, 10),
    new THREE.MeshLambertMaterial({ color: isKeeper ? (team.short === 'EMB' ? 0xffc93c : 0xff7a1a) : kit }),
  );
  shirt.position.y = 1.05; shirt.castShadow = true; group.add(shirt);
  const shorts = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.44, 0.4, 10),
    new THREE.MeshLambertMaterial({ color: team.shorts }),
  );
  shorts.position.y = 0.5; group.add(shorts);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 12, 10),
    new THREE.MeshLambertMaterial({ color: [0xe8b98a, 0xc98d5f, 0x8a5a3b, 0xf0c8a0][index % 4] }),
  );
  head.position.y = 1.78; head.castShadow = true; group.add(head);
  // Legs: two socks, so the figure reads as running, not sliding.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.5, 8),
      new THREE.MeshLambertMaterial({ color: team.socks }),
    );
    leg.position.set(s * 0.18, 0.25, 0);
    group.add(leg);
  }
  // Arms: short kit-coloured stubs.
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 0.55, 8),
      new THREE.MeshLambertMaterial({ color: kit }),
    );
    arm.position.set(s * 0.55, 1.15, 0);
    arm.rotation.z = s * 0.25;
    group.add(arm);
  }
  // Control ring: yellow, only on the player the human drives.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.9, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd21a, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.visible = false;
  group.add(ring);

  const spot = { x: mirror ? -homeSpot[0] : homeSpot[0], z: mirror ? -homeSpot[1] : homeSpot[1] };
  const player = {
    name: def.name, num: def.num, role: def.role, team,
    pos: new THREE.Vector3(spot.x, 0, spot.z),
    home: spot, facing: new THREE.Vector3(mirror ? -1 : 1, 0, 0),
    stamina: createStamina(def.role), mesh: group, ring,
    pressing: false, controlled: false, speed: 0,
  };
  group.position.copy(player.pos);
  scene.add(group);
  return player;
}

// Move a player toward a target at up to `topSpeed`, facing the run.
// Returns the distance left. Drains or recovers stamina by activity.
export function movePlayerToward(player, tx, tz, topSpeed, dt, activity) {
  const dx = tx - player.pos.x;
  const dz = tz - player.pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    player.speed = 0;
    recoverStamina(player, dt);
    return 0;
  }
  const step = Math.min(dist, topSpeed * speedFactor(player.stamina) * dt);
  player.pos.x += (dx / dist) * step;
  player.pos.z += (dz / dist) * step;
  player.facing.set(dx / dist, 0, dz / dist);
  player.speed = step / dt;
  player.mesh.rotation.y = Math.atan2(player.facing.x, player.facing.z);
  drainStamina(player, activity, dt);
  return dist - step;
}

export function syncPlayerMesh(player) {
  player.mesh.position.set(player.pos.x, 0, player.pos.z);
  // Bob while running: the figure reads as moving, not gliding.
  const bob = player.speed > 0.5 ? Math.abs(Math.sin(performance.now() / 90 + player.num)) * 0.06 : 0;
  player.mesh.position.y = bob;
  player.ring.visible = player.controlled;
}

export function topSpeedFor(player, sprinting) {
  if (player.role === 'GK') return SPEEDS.keeper;
  return sprinting ? SPEEDS.sprint : SPEEDS.run;
}
