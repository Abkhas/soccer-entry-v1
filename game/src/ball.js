// ball.js — the ball: physics, elevation, ground shadow, motion trail.
// One job: the ball's movement and how it reads at speed.
const THREE = window.THREE;

export function createBall(scene) {
  // White ball with dark patches, drawn on a canvas texture — reads at speed.
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1c1c22';
  const patches = [[20, 16], [64, 10], [104, 20], [40, 44], [90, 46], [64, 32], [8, 40], [116, 42]];
  for (const [x, y] of patches) {
    g.beginPath(); g.moveTo(x, y - 7);
    for (let i = 1; i <= 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
    }
    g.closePath(); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 20, 14),
    new THREE.MeshLambertMaterial({ map: tex }),
  );
  ball.castShadow = true;
  scene.add(ball);

  // Ground shadow: separates from the ball as it rises — the shot-rise proof.
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  scene.add(shadow);

  // Motion trail: a fading line plus white beads along it, so the ball's
  // path reads at speed (a bare WebGL line is one pixel wide and invisible).
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(18 * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
  trail.frustumCulled = false;
  scene.add(trail);
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.17, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
    18,
  );
  beads.frustumCulled = false;
  scene.add(beads);

  return {
    mesh: ball, shadow, trail, trailPos, beads,
    pos: new THREE.Vector3(0, 0.42, 0), vel: new THREE.Vector3(0, 0, 0),
    height: 0, vy: 0, owner: null, lastTouch: null, trailPoints: [],
  };
}

export function placeBall(ball, x, z, height = 0) {
  ball.pos.set(x, 0.42, z);
  ball.vel.set(0, 0, 0);
  ball.height = height; ball.vy = 0;
  ball.owner = null;
  ball.trailPoints = [];
}

export function kickBall(ball, vx, vz, vy = 0) {
  ball.vel.set(vx, 0, vz);
  ball.vy = vy;
  ball.owner = null;
}

export function updateBall(ball, dt) {
  if (ball.owner) {
    // Glued to the owner's feet, a step ahead of their run.
    const o = ball.owner;
    ball.pos.x = o.pos.x + o.facing.x * 0.9;
    ball.pos.z = o.pos.z + o.facing.z * 0.9;
    ball.height = 0; ball.vy = 0;
    ball.vel.set(0, 0, 0);
  } else {
    ball.pos.x += ball.vel.x * dt;
    ball.pos.z += ball.vel.z * dt;
    // Rolling friction.
    const f = Math.max(0, 1 - 1.1 * dt);
    ball.vel.x *= f; ball.vel.z *= f;
    if (ball.vel.lengthSq() < 0.04) ball.vel.set(0, 0, 0);
    // Elevation: gravity pulls the ball back down; it bounces once, softly.
    if (ball.height > 0 || ball.vy > 0) {
      ball.vy -= 19.6 * dt;
      ball.height += ball.vy * dt;
      if (ball.height <= 0) {
        ball.height = 0;
        ball.vy = Math.abs(ball.vy) > 3 ? -ball.vy * 0.35 : 0;
      }
    }
  }
  // Trail: record ground positions while the ball is moving fast.
  const speed = ball.vel.length();
  if (speed > 4) {
    ball.trailPoints.push(ball.pos.x, 0.06, ball.pos.z);
    if (ball.trailPoints.length > 18 * 3) ball.trailPoints.splice(0, 3);
  } else if (ball.trailPoints.length > 0) {
    ball.trailPoints.splice(0, 3);
  }
  syncBallVisuals(ball, dt);
}

// Visuals only: mesh, shadow, trail from the current state. No mutation,
// so the frozen shot states can call it every frame and stay identical.
// Rotation advances only with dt, so dt = 0 in shot mode keeps the frame fixed.
export function syncBallVisuals(ball, dt = 0) {
  for (let i = 0; i < 18 * 3; i++) {
    if (i < ball.trailPoints.length) ball.trailPos[i] = ball.trailPoints[i];
    else ball.trailPos[i] = i % 3 === 0 ? ball.pos.x : i % 3 === 1 ? 0.06 : ball.pos.z;
  }
  ball.trail.geometry.attributes.position.needsUpdate = true;
  // Beads: one white dot per trail point, shrinking with age.
  const dummy = syncBallVisuals._dummy || (syncBallVisuals._dummy = new THREE.Object3D());
  const n = Math.floor(ball.trailPoints.length / 3);
  for (let i = 0; i < 18; i++) {
    if (i < n) {
      const age = (i + 1) / Math.max(1, n); // newest point = full size
      dummy.position.set(ball.trailPoints[i * 3], 0.15 + ball.height * (i / Math.max(1, n)) * 0.4, ball.trailPoints[i * 3 + 2]);
      const s = 0.4 + age * 0.6;
      dummy.scale.set(s, s, s);
    } else {
      dummy.position.set(0, -10, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
    }
    dummy.updateMatrix();
    ball.beads.setMatrixAt(i, dummy.matrix);
  }
  ball.beads.instanceMatrix.needsUpdate = true;
  ball.mesh.position.set(ball.pos.x, 0.42 + ball.height, ball.pos.z);
  ball.mesh.rotation.x += ball.vel.length() * dt * 0.6;
  ball.mesh.rotation.z += ball.vel.length() * dt * 0.4;
  ball.shadow.position.set(ball.pos.x, 0.03, ball.pos.z);
  const shrink = Math.max(0.45, 1 - ball.height * 0.12);
  ball.shadow.scale.set(shrink, shrink, shrink);
  ball.shadow.material.opacity = 0.32 * shrink;
}
