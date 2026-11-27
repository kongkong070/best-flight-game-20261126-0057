// Terrain of Merapi Ridge: a heightfield with a volcano, a lake, a valley runway,
// scattered pine forest and a small airfield village. One height function drives
// both the mesh and the flight model's ground collisions, so they can never disagree.

import * as THREE from 'three';
import { fbm, hash2 } from './noise.js';

export const WORLD = 2400;            // terrain spans -1200..1200 m on x and z
export const RUNWAY = {
  x: 0, z: 120, length: 420, width: 34, heading: 0, // runs north-south along z
  thresholdZ: 120 + 210, // southern end: approach from the south, heading north (000)
};

const VOLCANO = { x: -620, z: -720, radius: 420, height: 260 };
const LAKE = { x: 560, z: -420, rx: 260, rz: 180, level: 3 };

function ridgeBase(x, z) {
  // Rolling foothills, rising toward the north-west volcano.
  const n = fbm(x * 0.0016 + 7.3, z * 0.0016 + 2.9, 11, 4);
  let h = 8 + n * 55;
  h += fbm(x * 0.00045, z * 0.00045, 77, 3) * 90; // big swells
  return h;
}

function volcanoBump(x, z) {
  const dx = x - VOLCANO.x;
  const dz = z - VOLCANO.z;
  const d = Math.sqrt(dx * dx + dz * dz) / VOLCANO.radius;
  if (d >= 1) return 0;
  const cone = Math.pow(1 - d, 1.6);
  const crater = d < 0.16 ? -26 * (1 - d / 0.16) : 0;
  return cone * VOLCANO.height + crater;
}

function lakeDip(x, z) {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dz = (z - LAKE.z) / LAKE.rz;
  const d = dx * dx + dz * dz;
  if (d >= 1) return 0;
  return (LAKE.level - 14) * (1 - d);
}

// Flatten a strip for the runway and a pad for the airfield.
function runwayFlat(x, z) {
  const along = Math.abs(z - RUNWAY.z);
  const across = Math.abs(x - RUNWAY.x);
  if (along > RUNWAY.length / 2 + 60 || across > RUNWAY.width / 2 + 70) return null;
  const t = Math.max(along / (RUNWAY.length / 2 + 60), across / (RUNWAY.width / 2 + 70));
  return { flat: 6, blend: t < 0.55 ? 0 : (t - 0.55) / 0.45 };
}

export function heightAt(x, z) {
  let h = ridgeBase(x, z) + volcanoBump(x, z) + lakeDip(x, z);
  const flat = runwayFlat(x, z);
  if (flat) h = flat.flat + (h - flat.flat) * flat.blend;
  return h;
}

function paintColor(h, x, z, out) {
  // Snow cap on the volcano, rock on steep high ground, grass, sand by the lake.
  const dx = (x - LAKE.x) / LAKE.rx;
  const dz = (z - LAKE.z) / LAKE.rz;
  const lakeD = dx * dx + dz * dz;
  if (lakeD < 1.15) { out.setRGB(0.76, 0.72, 0.5); return; } // beach ring
  if (h > 190) { out.setRGB(0.93, 0.93, 0.96); return; } // snow
  if (h > 120) { out.setRGB(0.42, 0.38, 0.36); return; } // rock
  const g = 0.32 + fbm(x * 0.01, z * 0.01, 5, 2) * 0.16;
  out.setRGB(0.22, g, 0.16);
}

export function buildTerrain(scene) {
  const SEG = 180;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    paintColor(h, x, z, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // Lake water.
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshPhongMaterial({ color: 0x2e7fb8, transparent: true, opacity: 0.82, shininess: 120 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, LAKE.level, LAKE.z);
  water.scale.set(LAKE.rx, LAKE.rz, 1);
  scene.add(water);

  // Runway: dark asphalt strip with white centre line and threshold bars.
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.width, RUNWAY.length),
    new THREE.MeshLambertMaterial({ color: 0x2b2e33 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, 6.4, RUNWAY.z);
  strip.receiveShadow = true;
  scene.add(strip);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
  for (let dz = -RUNWAY.length / 2 + 20; dz < RUNWAY.length / 2 - 10; dz += 40) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 18), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, 6.5, RUNWAY.z + dz);
    scene.add(dash);
  }
  for (const dz of [-RUNWAY.length / 2 + 8, RUNWAY.length / 2 - 8]) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(RUNWAY.width - 6, 5), lineMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(RUNWAY.x, 6.5, RUNWAY.z + dz);
    scene.add(bar);
  }

  // Pine forest: instanced cones on trunks, kept off the runway and lake.
  const treeCount = 420;
  const trunkGeo = new THREE.CylinderGeometry(0.7, 1.1, 7, 5);
  const coneGeo = new THREE.ConeGeometry(5.5, 17, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a3d24 });
  const coneMat = new THREE.MeshLambertMaterial({ color: 0x1d5c2e });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, treeCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  let placed = 0;
  let guard = 0;
  while (placed < treeCount && guard++ < 6000) {
    const x = (hash2(placed, 3, 31) - 0.5) * (WORLD - 120);
    const z = (hash2(placed, 7, 57) - 0.5) * (WORLD - 120);
    const h = heightAt(x, z);
    if (h > 110 || h < 4) continue; // no trees on rock, snow or beach
    if (Math.abs(x - RUNWAY.x) < 70 && Math.abs(z - RUNWAY.z) < RUNWAY.length / 2 + 80) continue;
    const sc = 0.8 + hash2(placed, 11, 13) * 0.9;
    s.set(sc, sc, sc);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash2(placed, 17, 19) * Math.PI * 2);
    m.compose(new THREE.Vector3(x, h + 3.2 * sc, z), q, s);
    trunks.setMatrixAt(placed, m);
    m.compose(new THREE.Vector3(x, h + (7 + 8.5) * sc, z), q, s);
    cones.setMatrixAt(placed, m);
    placed++;
  }
  trunks.count = placed;
  cones.count = placed;
  scene.add(trunks);
  scene.add(cones);

  // Airfield village: a dozen small houses with red roofs beside the runway.
  const houseMat = new THREE.MeshLambertMaterial({ color: 0xe8dcc0 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xa83a22 });
  for (let i = 0; i < 12; i++) {
    const hx = 60 + (i % 4) * 26;
    const hz = RUNWAY.z - 120 + Math.floor(i / 4) * 42;
    const h = heightAt(hx, hz);
    const house = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 12), houseMat);
    walls.position.y = 4;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 5, 4), roofMat);
    roof.position.y = 10.5;
    roof.rotation.y = Math.PI / 4;
    house.add(walls, roof);
    house.position.set(hx, h, hz);
    scene.add(house);
  }

  // Volcano smoke: a slow grey plume above the crater.
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a3, transparent: true, opacity: 0.5 });
  const smoke = [];
  for (let i = 0; i < 7; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(16 + i * 5, 8, 6), smokeMat);
    puff.position.set(VOLCANO.x + i * 6, 250 + i * 22, VOLCANO.z - i * 4);
    puff.scale.y = 0.7;
    scene.add(puff);
    smoke.push(puff);
  }
  return { smoke, volcano: VOLCANO, lake: LAKE };
}
