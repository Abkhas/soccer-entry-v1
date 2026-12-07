// crowd.js — the crowd: noise meter, goal eruption, confetti, camera flashes.
// One job: the stands react to the ball crossing the line.
const THREE = window.THREE;

export function createCrowdFx(scene) {
  // Confetti: 400 instanced coloured squares, fired on a goal.
  const geo = new THREE.PlaneGeometry(0.22, 0.3);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const count = 400;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  // Camera flashes: white dots scattered through the stands, blinking on goals.
  const flashGeo = new THREE.BufferGeometry();
  const flashPos = new Float32Array(120 * 3);
  for (let i = 0; i < 120; i++) {
    flashPos[i * 3] = -60 + ((i * 137) % 120);
    flashPos[i * 3 + 1] = 3 + ((i * 71) % 7);
    flashPos[i * 3 + 2] = ((i * 53) % 2 ? 1 : -1) * (36 + ((i * 29) % 18));
  }
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
  const flashes = new THREE.Points(flashGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 0.9, transparent: true, opacity: 0, sizeAttenuation: true,
  }));
  flashes.frustumCulled = false;
  scene.add(flashes);
  return { mesh, flashes, pieces: [], level: 25, flashT: 0, roar: 0 };
}

export function crowdTick(crowd, dt) {
  // The meter drifts back toward a murmuring 25 when nothing happens.
  crowd.level += (25 - crowd.level) * 0.12 * dt;
  crowd.level = Math.max(0, Math.min(100, crowd.level));
  if (crowd.flashT > 0) {
    crowd.flashT -= dt;
    crowd.flashes.material.opacity = crowd.flashT > 0 ? 0.85 : 0;
  }
  // Confetti falls and flutters.
  if (crowd.mesh.visible) {
    const dummy = new THREE.Object3D();
    let alive = false;
    for (let i = 0; i < crowd.pieces.length; i++) {
      const p = crowd.pieces[i];
      p.y -= 6 * dt;
      p.rot += dt * 3;
      p.x += Math.sin(p.rot) * 0.4 * dt;
      if (p.y > 0) {
        alive = true;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rot, p.rot * 0.7, 0);
        dummy.updateMatrix();
        crowd.mesh.setMatrixAt(i, dummy.matrix);
      }
    }
    crowd.mesh.instanceMatrix.needsUpdate = true;
    if (!alive) crowd.mesh.visible = false;
  }
}

export function crowdGoal(crowd, scene) {
  crowd.level = 100;
  crowd.roar = 1;
  crowd.flashT = 2.5;
  // Confetti over both ends: red and teal, the two clubs' colours.
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0xd8382a, 0x0f6f6a, 0xffc93c, 0xffffff];
  crowd.pieces = [];
  for (let i = 0; i < 400; i++) {
    const p = {
      x: -45 + ((i * 37) % 90), y: 14 + ((i * 13) % 10), z: -25 + ((i * 29) % 50),
      rot: (i * 0.7) % 6,
    };
    crowd.pieces.push(p);
    dummy.position.set(p.x, p.y, p.z);
    dummy.updateMatrix();
    crowd.mesh.setMatrixAt(i, dummy.matrix);
    crowd.mesh.setColorAt(i, color.setHex(palette[i % palette.length]));
  }
  crowd.mesh.instanceMatrix.needsUpdate = true;
  if (crowd.mesh.instanceColor) crowd.mesh.instanceColor.needsUpdate = true;
  crowd.mesh.visible = true;
}

export function crowdShot(crowd) { crowd.level = Math.min(100, crowd.level + 8); }
export function crowdPass(crowd) { crowd.level = Math.min(100, crowd.level + 1.5); }
export function crowdSave(crowd) { crowd.level = Math.min(100, crowd.level + 12); crowd.flashT = 1.2; }
