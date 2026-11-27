// Ridge Runner — Volcano Circuit: bootstrap, game loop and sortie state machine.
// States: title -> flying -> (landed | crashed | out of fuel) -> restart.
// ?demo=1 starts the game at once with the autopilot flying the course, which
// is also how the maker takes screenshots of real gameplay.

import * as THREE from 'three';
import { buildTerrain, heightAt, RUNWAY } from './terrain.js';
import { buildSky, driftClouds } from './sky.js';
import { buildPlane } from './plane.js';
import { createFlight, updateFlight, resetFlight, forwardOf, MAX_SPEED } from './flight.js';
import { buildRings, checkRings, resetRings, highlightNext } from './rings.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createHud, showScreen, hideScreen } from './hud.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.5, 7000);

const terrain = buildTerrain(scene);
const sky = buildSky(scene);
const { group: planeMesh, prop } = buildPlane();
scene.add(planeMesh);
const rings = buildRings(scene);
const flight = createFlight();
const input = createInput();
const audio = createAudio();
const hud = createHud();

let state = 'title'; // title | flying | landed | crashed | fuelout
let score = 0;
let ringsPassed = 0;
let nextRing = 0;
let elapsed = 0;
let stallWarned = false;
let demo = new URLSearchParams(window.location.search).has('demo');

const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();

function objectiveText() {
  if (nextRing < rings.length) return `Ring ${nextRing + 1} of ${rings.length} — follow the green ring.`;
  return 'All rings cleared — land on the runway, heading 000.';
}

function startFlight() {
  resetFlight(flight);
  resetRings(rings);
  highlightNext(rings, 0);
  landPhase = 0;
  score = 0;
  ringsPassed = 0;
  nextRing = 0;
  elapsed = 0;
  stallWarned = false;
  state = 'flying';
  hideScreen();
  hud.clearFlash();
  hud.flash('THROTTLE UP — SHIFT', 'Fly through the green ring');
  audio.unlock();
}

function endFlight(kind) {
  if (kind === 'landed') {
    state = 'landed';
    const fuelBonus = Math.round(flight.fuel) * 2;
    const timeBonus = Math.max(0, 600 - Math.round(elapsed)) ;
    score += 500 + fuelBonus + timeBonus;
    audio.land();
    showScreen(
      'WHEELS DOWN — LANDED!',
      'Kancil One is home on the runway at Merapi Ridge',
      `Score <b>${score}</b> &nbsp;·&nbsp; Rings ${ringsPassed}/8 &nbsp;·&nbsp; Time ${Math.round(elapsed)}s<br>` +
      `Landing +500 &nbsp;·&nbsp; Fuel bonus +${fuelBonus} &nbsp;·&nbsp; Time bonus +${timeBonus}`,
      'FLY AGAIN',
      startFlight,
    );
  } else if (kind === 'crashed') {
    state = 'crashed';
    audio.crash();
    showScreen(
      'CRASHED',
      'Kancil One came down in the ridge — the sortie is over',
      `Score <b>${score}</b> &nbsp;·&nbsp; Rings ${ringsPassed}/8 &nbsp;·&nbsp; Time ${Math.round(elapsed)}s<br>` +
      `Tip: keep speed above ${Math.round(26 * 3.6)} km/h, flare gently, and watch the ridge ahead.`,
      'TRY AGAIN',
      startFlight,
    );
  } else {
    state = 'fuelout';
    audio.crash();
    showScreen(
      'OUT OF FUEL',
      'The tanks ran dry over the ridge — glide her down or try again',
      `Score <b>${score}</b> &nbsp;·&nbsp; Rings ${ringsPassed}/8 &nbsp;·&nbsp; Time ${Math.round(elapsed)}s<br>` +
      `Tip: ease the throttle on the straights — fuel left counts double on landing.`,
      'TRY AGAIN',
      startFlight,
    );
  }
}

// Autopilot: steers toward the next ring (or the runway), manages throttle and
// flares for landing. A real feature (P key), also used for demos.
// Landing pattern after the last ring: downwind leg high south of the field,
// then a long final down the runway heading north (000).
let landPhase = 0;

function autopilot(dt) {
  let target;
  if (nextRing < rings.length) {
    target = rings[nextRing].center;
  } else if (landPhase === 0) {
    target = new THREE.Vector3(RUNWAY.x, 150, 520);
    if (flight.pos.distanceTo(target) < 70) landPhase = 1;
  } else {
    target = new THREE.Vector3(RUNWAY.x, 8, -40);
  }
  const to = new THREE.Vector3().subVectors(target, flight.pos);
  const dist = to.length();
  const desiredYaw = Math.atan2(-to.x, -to.z);
  let dyaw = desiredYaw - flight.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  const desiredPitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
  const pitchErr = desiredPitch - flight.pitch;
  // Roll sign: a right turn (toward negative yaw, east) needs positive roll,
  // because yaw decreases as sin(roll) in the flight model.
  input.roll = Math.max(-1, Math.min(1, -dyaw * 2.2));
  input.pitch = Math.max(-0.7, Math.min(0.7, pitchErr * 2.0));
  // Terrain floor: never let the ridge sneak up — climb out if ground is near.
  // (Only on the ring course and the downwind leg: on final a low AGL is the
  // landing itself, and the flare handles the last metres.)
  const agl = flight.pos.y - heightAt(flight.pos.x, flight.pos.z);
  if (agl < 35 && flight.airborne && (nextRing < rings.length || landPhase === 0)) {
    input.pitch = Math.max(input.pitch, 0.4);
    input.throttleUp = true;
    input.throttleDown = false;
  }
  // Rotate for take-off: hold the nose up until she is airborne.
  if (!flight.airborne) input.pitch = 0.3;
  const wantSpeed = nextRing < rings.length ? 62 : (landPhase === 0 ? 50 : 34);
  input.throttleUp = flight.speed < wantSpeed && flight.fuel > 5;
  input.throttleDown = flight.speed > wantSpeed + 6;
  // Flare: level out low over the runway.
  if (nextRing >= rings.length && landPhase === 1 && dist < 260 && flight.pos.y < 40) {
    input.pitch = Math.max(0.05, flight.pitch * 0.5);
  }
  return dist;
}

input.onStart = () => { if (state === 'title') startFlight(); };
input.onRestart = () => { if (state !== 'flying') startFlight(); };
input.onToggleAutopilot = () => {
  input.autopilot = !input.autopilot;
  hud.flash(input.autopilot ? 'AUTOPILOT ON' : 'AUTOPILOT OFF', input.autopilot ? 'Press P to take the stick' : '');
};
input.onToggleMute = () => {
  input.muted = !input.muted;
  audio.setMuted(input.muted);
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function placePlaneAndCamera(dt) {
  planeMesh.position.copy(flight.pos);
  planeMesh.rotation.set(0, 0, 0);
  planeMesh.rotateY(flight.yaw);
  planeMesh.rotateX(-flight.pitch);
  planeMesh.rotateZ(flight.roll);
  prop.rotation.z += dt * (4 + flight.throttle * 40);

  // Chase camera: behind and above, smoothed, with a touch of mouse look.
  const fwd = forwardOf(flight);
  const back = new THREE.Vector3().copy(fwd).multiplyScalar(-1);
  const desired = new THREE.Vector3().copy(flight.pos)
    .addScaledVector(back, 16)
    .add(new THREE.Vector3(0, 5.5, 0));
  camPos.lerp(desired, Math.min(1, dt * 5));
  camera.position.copy(camPos);
  camTarget.lerp(
    new THREE.Vector3().copy(flight.pos).addScaledVector(fwd, 30).add(new THREE.Vector3(input.mouseX * 6, -input.mouseY * 3, 0)),
    Math.min(1, dt * 8),
  );
  camera.lookAt(camTarget);
  camera.rotation.z += flight.roll * 0.25; // bank the view with the plane
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state === 'flying') {
    elapsed += dt;
    if (input.autopilot) autopilot(dt);
    updateFlight(flight, input, dt);

    const passed = checkRings(rings, flight.pos, nextRing);
    if (passed >= 0) {
      ringsPassed++;
      nextRing++;
      score += 100;
      audio.ring();
      highlightNext(rings, nextRing);
      if (nextRing >= rings.length) {
        hud.flash('ALL RINGS CLEARED!', 'Bring her home — land on the runway, heading 000');
      } else {
        hud.flash(`RING ${ringsPassed}/8  +100`, `Next ring is green — ${objectiveText()}`);
      }
    }

    if (flight.speed < 26 && flight.airborne && !stallWarned) {
      stallWarned = true;
      hud.flash('STALL WARNING', 'Nose down, throttle up!');
      audio.stall();
    }
    if (flight.speed > 32) stallWarned = false;

    if (flight.crashed) endFlight('crashed');
    else if (flight.landed) endFlight('landed');
    else if (flight.fuel <= 0 && flight.airborne && flight.pos.y < heightAt(flight.pos.x, flight.pos.z) + 3) endFlight('fuelout');
    else if (flight.fuel <= 0 && !flight.airborne) endFlight('fuelout');

    audio.update(flight.throttle, flight.speed / MAX_SPEED, true);
  } else if (state === 'title') {
    // Attract mode: slow orbit around the parked plane on the runway.
    const t = now / 1000;
    const ang = t * 0.08;
    camera.position.set(
      flight.pos.x + Math.sin(ang) * 45,
      flight.pos.y + 22 + Math.sin(t * 0.05) * 2,
      flight.pos.z + Math.cos(ang) * 45,
    );
    camera.lookAt(flight.pos.x, flight.pos.y + 1, flight.pos.z);
    planeMesh.position.copy(flight.pos);
    planeMesh.rotation.set(0, flight.yaw, 0);
    audio.update(0, 0, false);
  }

  // Volcano smoke puffs rise and drift.
  for (let i = 0; i < terrain.smoke.length; i++) {
    const p = terrain.smoke[i];
    p.position.y += dt * 2.2;
    p.position.x += dt * 1.4;
    if (p.position.y > 430) {
      p.position.y = 250;
      p.position.x = -620;
    }
  }
  driftClouds(sky.clouds, dt, now / 1000);

  if (state !== 'title') placePlaneAndCamera(dt);
  hud.update(flight, ringsPassed, score, elapsed, objectiveText(), dt);
  renderer.render(scene, camera);
}

showScreen(
  'RIDGE RUNNER',
  'Volcano Circuit — a flight game over Merapi Ridge',
  'Fly the ridge, thread all <b>8 rings</b>, then bring her home and land on the runway ' +
  'before the fuel runs dry. Watch your speed: too slow and she stalls, too fast into ' +
  'the ground and the sortie is over.',
  'FLY THE CIRCUIT',
  startFlight,
);
document.getElementById('fly-btn').addEventListener('click', () => audio.unlock());

// Debug handle for playtesting (read-only state snapshot).
window.__ridge = {
  flight,
  heightAt,
  get state() { return state; },
  get nextRing() { return nextRing; },
  get ringsPassed() { return ringsPassed; },
  get score() { return score; },
};

if (demo) {
  input.autopilot = true;
  startFlight();
}

requestAnimationFrame(loop);
