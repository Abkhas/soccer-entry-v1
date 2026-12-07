// pitch.js — the place: bright daytime pitch, goals, stadium bowl, crowd, skyline.
// One job: build every static mesh of Harbour Light Stadium and the crowd that fills it.
const THREE = window.THREE;
import { PITCH } from './config.js';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function createPitch(scene) {
  const group = new THREE.Group();
  const { length: L, width: W } = PITCH;

  // Mowing stripes: 14 alternating bright greens, so the pitch reads at thumbnail.
  for (let i = 0; i < 14; i++) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(L / 14, W),
      new THREE.MeshLambertMaterial({ color: i % 2 ? 0x37a437 : 0x42b742 }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(-L / 2 + (L / 14) * (i + 0.5), 0, 0);
    strip.receiveShadow = true;
    group.add(strip);
  }

  // White markings, drawn as thin flat boxes just above the grass.
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const stripe = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), lineMat);
    m.position.set(x, 0.02, z);
    group.add(m);
  };
  stripe(0.18, W, 0, 0); // halfway line
  stripe(L, 0.18, 0, -W / 2); stripe(L, 0.18, 0, W / 2); // touchlines
  stripe(0.18, W, -L / 2, 0); stripe(0.18, W, L / 2, 0); // goal lines
  // Centre circle + spot.
  const circle = new THREE.Mesh(new THREE.RingGeometry(9.12, 9.3, 48), lineMat);
  circle.rotation.x = -Math.PI / 2; circle.position.y = 0.02; group.add(circle);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), lineMat);
  spot.rotation.x = -Math.PI / 2; spot.position.y = 0.02; group.add(spot);
  // Penalty boxes (16.5 deep, 40.32 wide), goal areas (5.5 deep, 18.32 wide), penalty spots.
  for (const s of [-1, 1]) {
    const bx = (s * (L / 2 - 16.5 / 2));
    stripe(16.5, 0.18, bx, -20.16); stripe(16.5, 0.18, bx, 20.16);
    stripe(0.18, 40.32, s * (L / 2 - 16.5), 0);
    const gx = (s * (L / 2 - 5.5 / 2));
    stripe(5.5, 0.18, gx, -9.16); stripe(5.5, 0.18, gx, 9.16);
    stripe(0.18, 18.32, s * (L / 2 - 5.5), 0);
    const ps = new THREE.Mesh(new THREE.CircleGeometry(0.25, 12), lineMat);
    ps.rotation.x = -Math.PI / 2; ps.position.set(s * (L / 2 - 11), 0.02, 0); group.add(ps);
    // Corner arcs.
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 12, 1, 0, Math.PI / 2), lineMat);
    arc.rotation.x = -Math.PI / 2; arc.position.set(s * L / 2, 0.02, -W / 2);
    arc.rotation.z = s > 0 ? Math.PI / 2 : 0; group.add(arc);
    const arc2 = arc.clone();
    arc2.position.set(s * L / 2, 0.02, W / 2);
    arc2.rotation.z = s > 0 ? Math.PI : -Math.PI / 2; group.add(arc2);
  }

  // Goals: white posts + crossbar + grid net.
  const netTex = canvasTexture(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1;
    for (let i = 0; i <= 64; i += 8) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke();
    }
  });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
  netTex.repeat.set(6, 2);
  const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const postMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const gx = s * L / 2;
    for (const pz of [-PITCH.goalWidth / 2, PITCH.goalWidth / 2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, PITCH.goalHeight, 8), postMat);
      post.position.set(gx, PITCH.goalHeight / 2, pz);
      group.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, PITCH.goalWidth + 0.28, 8), postMat);
    bar.rotation.x = Math.PI / 2; bar.position.set(gx, PITCH.goalHeight, 0); group.add(bar);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalWidth, PITCH.goalHeight), netMat);
    back.position.set(gx + s * 1.6, PITCH.goalHeight / 2, 0); back.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(back);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalWidth, 1.6), netMat);
    top.rotation.x = -Math.PI / 2; top.rotation.z = s > 0 ? Math.PI / 2 : 0;
    top.position.set(gx + s * 0.8, PITCH.goalHeight, 0); group.add(top);
    for (const pz of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(1.6, PITCH.goalHeight), netMat);
      side.position.set(gx + s * 0.8, PITCH.goalHeight / 2, pz * PITCH.goalWidth / 2);
      side.rotation.y = pz > 0 ? Math.PI : 0; group.add(side);
    }
  }

  // Stadium bowl: four stepped stands, crowd figures on the steps.
  const standMat = new THREE.MeshLambertMaterial({ color: 0x8a94a6 });
  const standMat2 = new THREE.MeshLambertMaterial({ color: 0x7a8494 });
  const crowd = buildCrowd(group);
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(L + 24, 2.2, 5), tier % 2 ? standMat : standMat2);
      stand.position.set(0, 1.1 + tier * 2.2, side * (W / 2 + 7 + tier * 5));
      group.add(stand);
    }
    for (let tier = 0; tier < 3; tier++) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, W + 10), tier % 2 ? standMat : standMat2);
      stand.position.set(side * (L / 2 + 7 + tier * 5), 1.1 + tier * 2.2, 0);
      group.add(stand);
    }
  }

  // Floodlight masts at the four corners.
  const mastMat = new THREE.MeshLambertMaterial({ color: 0x5a6472 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6c9 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 26, 8), mastMat);
    mast.position.set(sx * (L / 2 + 14), 13, sz * (W / 2 + 14));
    group.add(mast);
    const head = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 0.6), lampMat);
    head.position.set(sx * (L / 2 + 14), 26.5, sz * (W / 2 + 14));
    head.lookAt(0, 0, 0);
    group.add(head);
  }

  // Skyline behind the far (north) stand: town + harbour, tall enough to
  // clear the stands, so the frame reads as a place and not just a green box.
  const townColors = [0xc9a06a, 0x9fb4c7, 0xb78d7a, 0x8fa98f, 0xd0c49a];
  for (let i = 0; i < 18; i++) {
    const h = 10 + ((i * 37) % 13);
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(5 + ((i * 13) % 5), h, 5),
      new THREE.MeshLambertMaterial({ color: townColors[i % townColors.length] }),
    );
    b.position.set(-64 + i * 7.4, h / 2, -62 - ((i * 7) % 5));
    group.add(b);
  }
  const light = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 20, 10),
    new THREE.MeshLambertMaterial({ color: 0xf2ead8 }));
  light.position.set(-72, 10, -62); group.add(light);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.7, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lamp.position.set(-72, 20.8, -62); group.add(lamp);

  // Clouds: flat white puffs, bright daytime sky.
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  const cloudSpots = [[-40, 42, -60], [10, 48, -70], [55, 44, 55], [-70, 46, 30], [30, 50, 70]];
  for (const [x, y, z] of cloudSpots) {
    const c = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + i, 8, 6), cloudMat);
      puff.scale.y = 0.45; puff.position.set(i * 4 - 4, 0, (i % 2) * 2);
      c.add(puff);
    }
    c.position.set(x, y, z);
    group.add(c);
  }

  scene.add(group);
  return { group, crowd };
}

// Crowd: ~3,600 instanced figures in a noisy palette, so the stands read as
// people at thumbnail, not a flat wall. Returns the mesh for the roar pulse.
function buildCrowd(group) {
  const palette = [0xd8382a, 0x0f6f6a, 0xffffff, 0xffc93c, 0x2b4a8f, 0xe8e0d0, 0x7a3b8f, 0x3a7a2b, 0xf2f2f2, 0x222831];
  const geo = new THREE.BoxGeometry(0.55, 1.0, 0.4);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const count = 3600;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let n = 0;
  const { length: L, width: W } = PITCH;
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      for (let i = 0; i < 300 && n < count; i++, n++) {
        const along = -L / 2 - 8 + ((n * 7919) % 1000) / 1000 * (L + 16);
        dummy.position.set(along, 2.4 + tier * 2.2, side * (W / 2 + 7 + tier * 5) + (side > 0 ? -1 : 1) * 1.2);
        dummy.rotation.y = side > 0 ? Math.PI : 0;
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, color.setHex(palette[(n * 31) % palette.length]));
      }
    }
    for (let tier = 0; tier < 3; tier++) {
      for (let i = 0; i < 150 && n < count; i++, n++) {
        const along = -W / 2 - 2 + ((n * 104729) % 1000) / 1000 * (W + 4);
        dummy.position.set(side * (L / 2 + 7 + tier * 5) + (side > 0 ? -1 : 1) * 1.2, 2.4 + tier * 2.2, along);
        dummy.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, color.setHex(palette[(n * 17) % palette.length]));
      }
    }
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  return mesh;
}
