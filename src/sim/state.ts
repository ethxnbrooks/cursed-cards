import type { PlayerCommand } from './actions.ts';

export interface Vec3State {
    x: number;
    y: number;
    z: number;
}
export interface SimState {
  tick: number;
  simTime: number;
  lastCommand: PlayerCommand | null;
  player: {
    pos: Vec3State;
    speed: number;
    sprintMultiplier: number;
    yaw: number; // capsule facing angle (Radians)
  };
  camera: {
    yaw: number; // horizontal orbit angle (Radians)
    pitch: number; // vertical orbit angle (Radians)
    distance: number;
    heightOffset: number;
    sensitivity: number;
  };
}

const MIN_PITCH = -0.35;
const MAX_PITCH = 1.15;

export function createInitialState(): SimState {
  return {
    tick: 0,
    simTime: 0,
    lastCommand: null,
    player: {
        pos: { x: 0, y: 1, z: 0 }, //capsule height ~2, center at y=1 on y=0 ground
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
  state.camera.yaw -= command.lookDeltaX  * state.camera.sensitivity;
  state.camera.pitch = Math.min(
    MAX_PITCH,
    Math.max(MIN_PITCH, state.camera.pitch + command.lookDeltaY * state.camera.sensitivity)
  );

  // 2. Horizontal "away from camera" direction in the XZ plane
  // When cam.yaw = 0, away-from-camera is (0,0,1) (into +Z)
  const awayX = Math.sin(state.camera.yaw);
  const awayZ = Math.cos(state.camera.yaw);

  // Right vector in XZ pplane (perpendicular to away direction)
  const rightX = Math.cos(state.camera.yaw);
  const rightZ = -Math.sin(state.camera.yaw);

  // 3. Combine WASD input.
  let wishX = awayX * command.moveZ + rightX * command.moveX;
  let wishZ = awayZ * command.moveZ + rightZ * command.moveX;

  const mag = Math.hypot(wishX, wishZ);
  if (mag > 0) {

    wishX /= mag;
    wishZ /= mag;

    const moveSpeed = 
       state.player.speed * (command.sprint ? state.player.sprintMultiplier : 1);
    
    state.player.pos.x += wishX * moveSpeed * dt;
    state.player.pos.z += wishZ * moveSpeed * dt;
    
    // Face movement direction
    state.player.yaw = Math.atan2(wishX, wishZ);
  }
}