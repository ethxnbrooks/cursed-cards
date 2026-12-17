// src/sim/state.ts
// STRICT RULE: Never import @babylonjs/* or touch DOM in this folder.

import type { PlayerCommand } from './actions.ts';
import type { SimEventBus, SkillSlotIndex } from './events.ts';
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

export interface CooldownEntry {
  remaining: number;
  duration: number;
}

export type SkillCooldownMap = Record<SkillSlotIndex, CooldownEntry>;

export interface SimState {
  stamina: StaminaState;
  dash: DashState;
  hp: number;
  maxHp: number;
  ce: number;
  maxCe: number;
  ceRegenPerSec: number;
  cooldowns: SkillCooldownMap;
  botHp: number;
  botMaxHp: number;
  timerSec: number;
  awakenReady: boolean;
  domainReady: boolean;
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
    invertY: boolean;
  };
}

const MIN_PITCH = -0.25;
const MAX_PITCH = 1.05;

const SKILL_COOLDOWN_DURATIONS: Record<SkillSlotIndex, number> = {
  1: 3.0,
  2: 5.0,
  3: 8.0,
  4: 12.0,
};

const SKILL_CE_COSTS: Record<SkillSlotIndex, number> = {
  1: 15,
  2: 20,
  3: 30,
  4: 40,
};

function clamp(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

function createInitialCooldowns(): SkillCooldownMap {
  return {
    1: { remaining: 0, duration: SKILL_COOLDOWN_DURATIONS[1] },
    2: { remaining: 0, duration: SKILL_COOLDOWN_DURATIONS[2] },
    3: { remaining: 0, duration: SKILL_COOLDOWN_DURATIONS[3] },
    4: { remaining: 0, duration: SKILL_COOLDOWN_DURATIONS[4] },
  };
}

export function emitInitialHudState(state: SimState, bus: SimEventBus): void {
  bus.emit('hpChanged', { hp: state.hp, maxHp: state.maxHp });
  bus.emit('staminaChanged', {
    stamina: state.stamina.current,
    maxStamina: state.stamina.max,
    guardBroken: state.stamina.guardBroken,
  });
  bus.emit('ceChanged', { ce: state.ce, maxCe: state.maxCe });
  bus.emit('botHpChanged', { botHp: state.botHp, botMaxHp: state.botMaxHp });
  bus.emit('timerChanged', { remainingSec: state.timerSec });
  bus.emit('promptsChanged', {
    awakenReady: state.awakenReady,
    domainReady: state.domainReady,
  });

  for (const slot of [1, 2, 3, 4] as SkillSlotIndex[]) {
    const cd = state.cooldowns[slot];
    bus.emit('cooldownChanged', {
      slot,
      remainingSec: cd.remaining,
      durationSec: cd.duration,
    });
  }
}

export function createInitialState(bus?: SimEventBus): SimState {
  const state: SimState = {
    stamina: createStaminaState(),
    dash: createDashState(),
    hp: 200,
    maxHp: 200,
    ce: 100,
    maxCe: 100,
    ceRegenPerSec: 8,
    cooldowns: createInitialCooldowns(),
    botHp: 200,
    botMaxHp: 200,
    timerSec: 120,
    awakenReady: false,
    domainReady: false,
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
      pitch: 0.28,
      distance: 7.5,
      heightOffset: 1.45,
      sensitivity: 0.003,
      invertY: false,
    },
  };

  if (bus) {
    emitInitialHudState(state, bus);
  }

  return state;
}

export function stepSimulation(
  state: SimState,
  dt: number,
  command: PlayerCommand,
  bus?: SimEventBus
): void {
  const prevHp = state.hp;
  const prevStamina = state.stamina.current;
  const prevGuardBroken = state.stamina.guardBroken;
  const prevCe = state.ce;
  const prevBotHp = state.botHp;
  const prevTimerCeil = Math.ceil(state.timerSec);
  const prevAwakenReady = state.awakenReady;
  const prevDomainReady = state.domainReady;
  const prevRemaining: Record<SkillSlotIndex, number> = {
    1: state.cooldowns[1].remaining,
    2: state.cooldowns[2].remaining,
    3: state.cooldowns[3].remaining,
    4: state.cooldowns[4].remaining,
  };

  state.tick += 1;
  state.simTime += dt;
  state.lastCommand = command;

  // 1. Orbit camera from mouse deltas (Roblox-style yaw + clamped pitch)
  const pitchSign = state.camera.invertY ? -1 : 1;
  state.camera.yaw += command.lookDeltaX * state.camera.sensitivity;
  state.camera.pitch = Math.min(
    MAX_PITCH,
    Math.max(
      MIN_PITCH,
      state.camera.pitch + command.lookDeltaY * state.camera.sensitivity * pitchSign
    )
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

  // 7. CE passive regeneration & skill slot cooldowns
  state.ce = clamp(state.ce + state.ceRegenPerSec * dt, 0, state.maxCe);

  for (const slot of [1, 2, 3, 4] as SkillSlotIndex[]) {
    const cd = state.cooldowns[slot];
    if (cd.remaining > 0) {
      cd.remaining = Math.max(0, cd.remaining - dt);
    }
  }

  if (command.skillPressed) {
    const slot = command.skillPressed;
    const cd = state.cooldowns[slot];
    const cost = SKILL_CE_COSTS[slot];
    if (cd.remaining <= 0 && state.ce >= cost) {
      state.ce = clamp(state.ce - cost, 0, state.maxCe);
      cd.remaining = cd.duration;
    }
  }

  // 8. Awaken / Domain readiness & match timer countdown
  state.awakenReady = state.ce >= 60;
  state.domainReady = state.ce >= state.maxCe;

  if (command.awakenPressed && state.awakenReady) {
    state.awakenReady = false;
  }
  if (command.domainPressed && state.domainReady) {
    state.ce = 0;
    state.domainReady = false;
  }

  state.hp = clamp(state.hp, 0, state.maxHp);
  state.botHp = clamp(state.botHp, 0, state.botMaxHp);
  state.timerSec = Math.max(0, state.timerSec - dt);

  // 9. Emit HUD events only when values change
  if (bus) {
    if (state.hp !== prevHp) {
      bus.emit('hpChanged', { hp: state.hp, maxHp: state.maxHp });
    }

    if (
      state.stamina.current !== prevStamina ||
      state.stamina.guardBroken !== prevGuardBroken
    ) {
      bus.emit('staminaChanged', {
        stamina: state.stamina.current,
        maxStamina: state.stamina.max,
        guardBroken: state.stamina.guardBroken,
      });
    }

    if (state.ce !== prevCe) {
      bus.emit('ceChanged', { ce: state.ce, maxCe: state.maxCe });
    }

    if (state.botHp !== prevBotHp) {
      bus.emit('botHpChanged', { botHp: state.botHp, botMaxHp: state.botMaxHp });
    }

    const nextTimerCeil = Math.ceil(state.timerSec);
    if (nextTimerCeil !== prevTimerCeil) {
      bus.emit('timerChanged', { remainingSec: state.timerSec });
    }

    if (
      state.awakenReady !== prevAwakenReady ||
      state.domainReady !== prevDomainReady
    ) {
      bus.emit('promptsChanged', {
        awakenReady: state.awakenReady,
        domainReady: state.domainReady,
      });
    }

    for (const slot of [1, 2, 3, 4] as SkillSlotIndex[]) {
      const currRem = state.cooldowns[slot].remaining;
      if (currRem !== prevRemaining[slot]) {
        bus.emit('cooldownChanged', {
          slot,
          remainingSec: currRem,
          durationSec: state.cooldowns[slot].duration,
        });
      }
    }
  }
}
