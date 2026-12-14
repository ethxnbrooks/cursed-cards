// src/sim/fighter/dash.ts
// STRICT RULE: Never import @babylonjs/* in this folder.

import {
  DEFAULT_STAMINA_CONFIG,
  spendStamina,
  type StaminaConfig,
  type StaminaState,
} from './stamina.ts';

export interface DashConfig {
  dashSpeed: number;
  dashDurationSec: number;
  iFrameDurationSec: number;
}

export const DEFAULT_DASH_CONFIG: DashConfig = {
  dashSpeed: 18,
  dashDurationSec: 0.2,
  iFrameDurationSec: 0.22,
};

export interface DashState {
  activeTimer: number;
  iFrameTimer: number;
  dirX: number;
  dirZ: number;
}

export function createDashState(): DashState {
  return {
    activeTimer: 0,
    iFrameTimer: 0,
    dirX: 0,
    dirZ: 1,
  };
}

export function isInvulnerable(dash: DashState): boolean {
  return dash.iFrameTimer > 0;
}

export function isDashing(dash: DashState): boolean {
  return dash.activeTimer > 0;
}

export function tryStartDash(
  dash: DashState,
  stamina: StaminaState,
  wishDir: { x: number; z: number },
  fallbackYaw: number,
  dashConfig: DashConfig = DEFAULT_DASH_CONFIG,
  staminaConfig: StaminaConfig = DEFAULT_STAMINA_CONFIG
): boolean {
  if (stamina.guardBroken) return false;
  if (stamina.current < staminaConfig.dashCost) return false;

  const spent = spendStamina(stamina, staminaConfig.dashCost, staminaConfig, {
    fromBlock: false,
  });
  if (!spent) return false;

  const mag = Math.hypot(wishDir.x, wishDir.z);
  if (mag > 0.0001) {
    dash.dirX = wishDir.x / mag;
    dash.dirZ = wishDir.z / mag;
  } else {
    dash.dirX = Math.sin(fallbackYaw);
    dash.dirZ = Math.cos(fallbackYaw);
  }

  dash.activeTimer = dashConfig.dashDurationSec;
  dash.iFrameTimer = Math.max(dash.iFrameTimer, dashConfig.iFrameDurationSec);
  return true;
}

export function stepDash(dash: DashState, dt: number): { vx: number; vz: number; dashing: boolean } {
  if (dash.iFrameTimer > 0) {
    dash.iFrameTimer = Math.max(0, dash.iFrameTimer - dt);
  }

  if (dash.activeTimer > 0) {
    dash.activeTimer = Math.max(0, dash.activeTimer - dt);
    return {
      vx: dash.dirX * DEFAULT_DASH_CONFIG.dashSpeed,
      vz: dash.dirZ * DEFAULT_DASH_CONFIG.dashSpeed,
      dashing: true,
    };
  }

  return { vx: 0, vz: 0, dashing: false };
}