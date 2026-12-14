// src/sim/state.ts
// STRICT RULE: Never import @babylonjs/* in this folder.

import type { PlayerCommand } from './actions.ts';
import {
  createDashState,
  stepDash,
  tryStartDash,
  type DashState,
} from './fighter/dash.ts';
import {
  createStaminaState,
  stepStamina,
  type StaminaState,
} from './fighter/stamina.ts';

export interface Vec3State {
  x: number;
  y: number;
  z: number;
}

export interface SimState {
  stamina: StaminaState;
  dash: DashState;
  tick: number;
  simTime: number;
  lastCommand: PlayerCommand | null;
  player: {
    pos: Vec3State;
    speed: number;
    sprintMultiplier: number;
    yaw: number; // capsule facing angle (radians)
  };
  camera: {
    yaw: number; // horizontal orbit angle (radians)
    pitch: number; // vertical orbit angle (radians)
    distance: number;
    heightOffset: number;
    sensitivity: number;
  };
}

const MIN_PITCH = -0.35;
const MAX_PITCH = 1.15;

export function createInitialState(): SimState {
  return {
    stamina: createStaminaState(),
    dash: createDashState(),
    tick: 0,
    simTime: 0,
    lastCommand: null,
    player: {
      pos: { x: 0, y: 1, z: 0 }, // capsule height ~2, center at y=1 on y=0 ground
      speed: 6, // units/sec
      sprintMultiplier: 1.6,
      yaw: 0,
    },
    camera: {
      yaw: 0,
      pitch: 0.35,
      distance: 8,
      heightOffset: 1.3,
      sensitivity: 0.003,
    },
  };
}

export function stepSimulation(state: SimState, dt: number, command: PlayerCommand): void {
  state.tick += 1;
  state.simTime += dt;
  state.lastCommand = command;

  // 1. Orbit camera from mouse deltas
  state.camera.yaw -= command.lookDeltaX * state.camera.sensitivity;
  state.camera.pitch = Math.min(
    MAX_PITCH,
    Math.max(MIN_PITCH, state.camera.pitch + command.lookDeltaY * state.camera.sensitivity)
  );

  // 2. Horizontal "away from camera" direction in the XZ plane
  // When cam.yaw = 0, away-from-camera is (0, 0, 1) (into +Z)
  const awayX = Math.sin(state.camera.yaw);
  const awayZ = Math.cos(state.camera.yaw);

  // Right vector in XZ plane (perpendicular to away direction)
  const rightX = Math.cos(state.camera.yaw);
  const rightZ = -Math.sin(state.camera.yaw);

  // 3. Combine WASD input into desired direction
  const rawX = awayX * command.moveZ + rightX * command.moveX;
  const rawZ = awayZ * command.moveZ + rightZ * command.moveX;
  const rawMag = Math.hypot(rawX, rawZ);

  const wishDir =
    rawMag > 0 ? { x: rawX / rawMag, z: rawZ / rawMag } : { x: 0, z: 0 };

  // 4. Try starting dash on press (costs stamina, sets burst + i-frame flag)
  if (command.dashPressed) {
    const dashed = tryStartDash(state.dash, state.stamina, wishDir, state.player.yaw);
    if (dashed) {
      state.player.yaw = Math.atan2(state.dash.dirX, state.dash.dirZ);
    }
  }

  // 5. Step dash burst & stamina (sprint only allowed if stamina > 0 and not guard-broken)
  const dashStep = stepDash(state.dash, dt);
  const canSprint =
    command.sprint &&
    !state.stamina.guardBroken &&
    state.stamina.current > 0 &&
    !dashStep.dashing;

  const isBlocking =
    command.block && !state.stamina.guardBroken && !dashStep.dashing;

  stepStamina(state.stamina, dt, {
    sprinting: canSprint && rawMag > 0,
    blocking: isBlocking,
  });

  // 6. Apply movement (dash burst overrides normal walk/sprint velocity while active)
  if (dashStep.dashing) {
    state.player.pos.x += dashStep.vx * dt;
    state.player.pos.z += dashStep.vz * dt;
  } else if (rawMag > 0) {
    const moveSpeed =
      state.player.speed * (canSprint ? state.player.sprintMultiplier : 1);

    state.player.pos.x += wishDir.x * moveSpeed * dt;
    state.player.pos.z += wishDir.z * moveSpeed * dt;
    state.player.yaw = Math.atan2(wishDir.x, wishDir.z);
  }
}