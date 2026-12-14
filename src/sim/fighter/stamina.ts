export interface StaminaConfig {
    maxStamina: number;
    sprintDrainPerSec: number;
    dashCost: number;
    blockDrainPerSec: number;
    blockedHitCost: number;
    regenDelaySec: number;
    regenPerSec: number;
    guardBreakStunSec: number;
}

export const DEFAULT_STAMINA_CONFIG: StaminaConfig = {
    maxStamina: 100,
    sprintDrainPerSec: 22,
    dashCost: 25,
    blockDrainPerSec: 12,
    blockedHitCost: 20,
    regenDelaySec: 1.0,
    regenPerSec: 18,
    guardBreakStunSec: 1.2,
};

export interface StaminaState {
    current: number;
    max: number;
    regenCooldownRemaining: number;
    guardBroken: boolean;
    guardBreakRemaining: number;
}

export function createStaminaState(
    config: StaminaConfig = DEFAULT_STAMINA_CONFIG
): StaminaState {
    return {
        current: config.maxStamina,
        max: config.maxStamina,
        regenCooldownRemaining: 0,
        guardBroken: false,
        guardBreakRemaining: 0,
    };
}

export function clampStamina(value: number, max: number): number {
    if (value <= 0) return 0;
    if (value >= max) return max;
    return value;
}

function triggerGuardBreak(
    state: StaminaState,
    config: StaminaConfig = DEFAULT_STAMINA_CONFIG
): void {
    state.current = 0,
    state.guardBroken = true;
    state.guardBreakRemaining = config.guardBreakStunSec;
    state.regenCooldownRemaining = config.regenDelaySec;
}

export function spendStamina(
    state: StaminaState,
    amount: number,
    config:StaminaConfig  = DEFAULT_STAMINA_CONFIG,
    options?: { fromBlock?: boolean }
): boolean {
    if (amount <= 0) return true;
    if (state.current < amount) {
        return false;
    }

    state.current = clampStamina(state.current - amount, state.max);
    state.regenCooldownRemaining = config.regenDelaySec;

    if (state.current <= 0) {
        state.current = 0;
        if (options?.fromBlock) {
            triggerGuardBreak(state, config);
        }
    }

    return true;
}

export function applyBlockedHit(
  state: StaminaState,
  hitCost: number = DEFAULT_STAMINA_CONFIG.blockedHitCost,
  config: StaminaConfig = DEFAULT_STAMINA_CONFIG
): { blocked: boolean; guardBroken: boolean } {
  if (state.guardBroken || state.current <= 0) {
    triggerGuardBreak(state, config);
    return { blocked: false, guardBroken: true };
  }

  const next = state.current - hitCost;
  state.regenCooldownRemaining = config.regenDelaySec;

  if (next <= 0) {
    triggerGuardBreak(state, config);
    return { blocked: false, guardBroken: true };
  }

  state.current = clampStamina(next, state.max);
  return { blocked: true, guardBroken: false };
}

export function stepStamina(
    state: StaminaState,
    dt: number,
    active: { sprinting: boolean; blocking: boolean },
    config: StaminaConfig = DEFAULT_STAMINA_CONFIG
): void {
    state.max = config.maxStamina;

    if (state.guardBroken) {
        state.guardBreakRemaining = Math.max(0, state.guardBreakRemaining - dt);
        if (state.guardBreakRemaining <= 0) {
            state.guardBroken = false;
        }
    }

    let spentThisTick = false;

    if (active.sprinting && state.current > 0 && !state.guardBroken) {
        const drain = config.sprintDrainPerSec * dt;
        state.current = clampStamina(state.current - drain, state.max);
        spentThisTick = true;
        if (state.current <= 0) {
            state.current = 0;
        }
    }

    if (active.blocking && state.current > 0 && !state.guardBroken) {
        const drain = config.blockDrainPerSec * dt;
        const next = state.current - drain;
        spentThisTick = true;
        if (next <= 0) {
            triggerGuardBreak(state, config);
            return;
        }
        state.current = clampStamina(next, state.max);
    }

    if (spentThisTick) {
        state.regenCooldownRemaining = config.regenDelaySec;
        return;
    }

    if (state.regenCooldownRemaining > 0) {
        state.regenCooldownRemaining = Math.max(0, state.regenCooldownRemaining - dt);
        state.current = clampStamina(state.current, state.max);
        return;
    }
    
    if (state.current < state.max) {
        state.current = clampStamina(
            state.current + config.regenPerSec * dt,
            state.max
        );
    } else {
        state.current = clampStamina(state.current, state.max);
    }
}