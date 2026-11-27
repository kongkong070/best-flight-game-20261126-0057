// The Volcano Circuit: eight glowing rings strung over the ridge — climb out
// from the runway, sweep the lake, circle the volcano and come home to land.

import * as THREE from 'three';
import { heightAt } from './terrain.js';

const COURSE = [
  { x: 0, z: -120, y: 95 },
  { x: 180, z: -330, y: 110 },
  { x: 430, z: -430, y: 90 },   // over the lake
  { x: 120, z: -640, y: 150 },
  { x: -380, z: -720, y: 215 }, // volcano shoulder
  { x: -700, z: -420, y: 170 },
  { x: -420, z: -80, y: 120 },
  { x: -120, z: 140, y: 70 },   // final approach, low over the threshold
];

export function buildRings(scene) {
  // Clamp every ring's height above its own ground first, so both the ring
  // position and the lookAt target use the same (flyable) heights.
  const placed = COURSE.map((c) => ({ x: c.x, z: c.z, y: Math.max(c.y, heightAt(c.x, c.z) + 48) }));
  const rings = [];
  const mat = new THREE.MeshBasicMaterial({ color: 0xffc21c, transparent: true, opacity: 0.95 });
  const matNext = new THREE.MeshBasicMaterial({ color: 0x37e08a, transparent: true, opacity: 0.95 });
  for (let i = 0; i < placed.length; i++) {
    const c = placed[i];
    const y = c.y;
    const group = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(13, 1.1, 10, 36), i === 0 ? matNext : mat);
    group.add(torus);
    // A small beacon light on top of each ring.
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    beacon.position.y = 14.5;
    group.add(beacon);
    // Face the ring toward the previous waypoint so the pilot flies through it.
    const prev = i === 0 ? { x: 0, z: 490, y: 40 } : placed[i - 1];
    group.position.set(c.x, y, c.z);
    group.lookAt(prev.x, prev.y, prev.z);
    group.userData.index = i;
    scene.add(group);
    rings.push({ group, center: new THREE.Vector3(c.x, y, c.z), passed: false });
  }
  return rings;
}

// Returns the index of the ring just passed, or -1.
export function checkRings(rings, pos, nextIndex) {
  if (nextIndex >= rings.length) return -1;
  const ring = rings[nextIndex];
  const d = pos.distanceTo(ring.center);
  if (d < 12.5) {
    ring.passed = true;
    return nextIndex;
  }
  return -1;
}

export function resetRings(rings) {
  for (const r of rings) {
    r.passed = false;
    r.group.children[0].material = new THREE.MeshBasicMaterial({ color: 0xffc21c, transparent: true, opacity: 0.95 });
  }
}

export function highlightNext(rings, nextIndex) {
  rings.forEach((r, i) => {
    const mat = r.group.children[0].material;
    mat.color.setHex(i === nextIndex ? 0x37e08a : i < nextIndex ? 0x8899aa : 0xffc21c);
    mat.opacity = i < nextIndex ? 0.35 : 0.95;
  });
}
