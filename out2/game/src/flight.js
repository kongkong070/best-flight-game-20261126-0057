// Arcade flight model for Kancil One: throttle-driven speed, pitch and roll
// steering, stall when slow, ground collision against the terrain heightfield,
// and a runway landing check. All units metres, seconds, radians.

import * as THREE from 'three';
import { heightAt, RUNWAY } from './terrain.js';

export const MAX_SPEED = 92;   // m/s at full throttle (~331 km/h)
export const STALL_SPEED = 26; // below this she sinks and the nose drops
export const CRASH_SPEED = 14; // hitting ground faster than this (vertical) is a crash

export function createFlight() {
  return {
    pos: new THREE.Vector3(0, heightAt(0, RUNWAY.z + RUNWAY.length / 2 - 20) + 1.6, RUNWAY.z + RUNWAY.length / 2 - 20),
    yaw: 0, // facing north (-z), down the runway for take-off
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
    airborne: false,
    crashed: false,
    landed: false,
    verticalSpeed: 0,
    onGround: true,
  };
}

// Forward vector from yaw/pitch (roll is visual + turn coordination only).
export function forwardOf(f) {
  return new THREE.Vector3(
    -Math.sin(f.yaw) * Math.cos(f.pitch),
    Math.sin(f.pitch),
    -Math.cos(f.yaw) * Math.cos(f.pitch),
  );
}

export function updateFlight(f, input, dt) {
  if (f.crashed || f.landed) return;

  // Throttle.
  if (input.throttleUp) f.throttle = Math.min(1, f.throttle + dt * 0.8);
  if (input.throttleDown) f.throttle = Math.max(0, f.throttle - dt * 0.55);
  if (f.fuel <= 0) f.throttle = 0;

  // Pitch and roll toward the pilot's input.
  const targetPitch = input.pitch * 0.55;
  const targetRoll = input.roll * 1.05;
  f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 2.2);
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 2.6);

  // Coordinated turn: yaw follows roll.
  f.yaw -= Math.sin(f.roll) * dt * 0.8 * Math.min(1, f.speed / 40);

  // Speed chases throttle; drag grows with the square of speed.
  const targetSpeed = f.throttle * MAX_SPEED;
  const drag = 0.35 + (f.speed * f.speed) / (MAX_SPEED * MAX_SPEED) * 0.6;
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * drag);

  // Stall: slow flight sinks and the nose drops.
  let sink = 0;
  if (f.speed < STALL_SPEED && f.airborne) {
    const deficit = (STALL_SPEED - f.speed) / STALL_SPEED;
    sink = deficit * 14;
    f.pitch -= deficit * dt * 0.5;
  }

  const fwd = forwardOf(f);
  f.pos.addScaledVector(fwd, f.speed * dt);
  f.pos.y -= sink * dt;
  f.verticalSpeed = fwd.y * f.speed - sink;

  // Fuel burn scales gently with throttle: a full sortie is ~2.5 minutes, and
  // the tanks must last it with fuel to spare for the landing bonus.
  f.fuel = Math.max(0, f.fuel - (0.03 + f.throttle * 0.15) * dt);

  // Take-off: once fast and pitched up, leave the ground.
  if (!f.airborne && f.speed > 30 && f.pitch > 0.08) f.airborne = true;

  // Ground contact.
  const ground = heightAt(f.pos.x, f.pos.z);
  const clearance = f.pos.y - ground;
  const onRunway = Math.abs(f.pos.x - RUNWAY.x) < RUNWAY.width / 2 &&
    Math.abs(f.pos.z - RUNWAY.z) < RUNWAY.length / 2;
  if (clearance <= 1.6) {
    f.pos.y = ground + 1.6;
    const gentle = Math.abs(f.verticalSpeed) < CRASH_SPEED && Math.abs(f.pitch) < 0.22 && f.speed < 45;
    if (f.airborne && onRunway && gentle && f.speed > 12) {
      f.landed = true;
      f.onGround = true;
    } else if (f.airborne) {
      f.crashed = true;
    } else {
      f.onGround = true;
      if (f.speed > 55 && !onRunway) f.crashed = true; // fast roll over rough ground wrecks the gear
    }
  } else if (f.airborne) {
    f.onGround = false;
  }

  // World bounds: turn back gently instead of flying off the map.
  const r = Math.hypot(f.pos.x, f.pos.z);
  if (r > 1150) {
    f.yaw += dt * 0.8; // nudge back toward the centre
  }
}

export function resetFlight(f) {
  const fresh = createFlight();
  Object.assign(f, fresh);
}
