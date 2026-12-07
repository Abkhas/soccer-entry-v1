// input.js — keyboard + mouse: move, pass, shoot, sprint, aim, formation.
// One job: turn keys and pointer into intent the match engine reads.
const THREE = window.THREE;

export function createInput(state, renderer) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    aim: { x: 0, z: 0 },
  };
  const canvas = renderer.domElement;

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys.add(e.code);
    state.audio.unlock();
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'Digit1') state.requestFormation = '433';
    if (e.code === 'Digit2') state.requestFormation = '442';
    if (e.code === 'Digit3') state.requestFormation = '532';
    if (e.code === 'KeyP') state.paused = !state.paused;
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));

  // Mouse aim: raycast the pointer onto the pitch plane, so the player aims
  // passes and shots where they point, not where the ball is.
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const updateAim = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera({ x: nx, y: ny }, state.camera);
    const hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, hit)) {
      input.aim.x = Math.max(-52.5, Math.min(52.5, hit.x));
      input.aim.z = Math.max(-34, Math.min(34, hit.z));
      state.aim = input.aim;
    }
  };
  canvas.addEventListener('pointermove', (e) => updateAim(e.clientX, e.clientY));
  canvas.addEventListener('pointerdown', (e) => {
    state.audio.unlock();
    updateAim(e.clientX, e.clientY);
    input.mouse.down = true;
    if (e.button === 0) state.clickPass = true; // click: pass to the aimed receiver
    if (e.button === 2) state.clickShoot = true; // right-click: shoot at the aim
  });
  canvas.addEventListener('pointerup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// Read the current move vector from WASD / arrows, normalised.
export function moveVector(input) {
  let x = 0; let z = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) z -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) z += 1;
  const len = Math.hypot(x, z);
  if (len > 0) { x /= len; z /= len; }
  return { x, z };
}

export function isSprinting(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}
