// src/sim/fighter/stamina.test.ts
import { describe, expect, it } from 'vitest';
import { createDashState, isInvulnerable, stepDash, tryStartDash } from './dash.ts';
import {
  applyBlockedHit,
  createStaminaState,
  DEFAULT_STAMINA_CONFIG,
  spendStamina,
  stepStamina,
} from './stamina.ts';

describe('Fighter Stamina & Dash (pure sim)', () => {
  it('drains stamina while sprinting and stops sprinting at 0', () => {
    const stamina = createStaminaState(DEFAULT_STAMINA_CONFIG);

    // 2 seconds at 22/sec = 44 drain -> 56 remaining
    for (let i = 0; i < 120; i++) {
      stepStamina(stamina, 1 / 60, { sprinting: true, blocking: false });
    }
    expect(stamina.current).toBeCloseTo(56, 1);
    expect(stamina.current).toBeGreaterThanOrEqual(0);
    expect(stamina.current).toBeLessThanOrEqual(stamina.max);

    // Drain past 0
    for (let i = 0; i < 300; i++) {
      stepStamina(stamina, 1 / 60, { sprinting: true, blocking: false });
    }
    expect(stamina.current).toBe(0);
  });

  it('waits ~1s idle regen delay before regenerating stamina', () => {
    const stamina = createStaminaState(DEFAULT_STAMINA_CONFIG);
    spendStamina(stamina, 40);
    expect(stamina.current).toBe(60);

    // 0.9s of idle time -> still in 1.0s regen delay
    for (let i = 0; i < 54; i++) {
      stepStamina(stamina, 1 / 60, { sprinting: false, blocking: false });
    }
    expect(stamina.current).toBeCloseTo(60, 4);

    // After 1.0s delay passes, continuing to tick increases stamina
    for (let i = 0; i < 36; i++) {
      stepStamina(stamina, 1 / 60, { sprinting: false, blocking: false });
    }
    expect(stamina.current).toBeGreaterThan(60);
    expect(stamina.current).toBeLessThanOrEqual(stamina.max);
  });

  it('refuses dash when stamina is too low and activates burst + i-frames when affordable', () => {
    const stamina = createStaminaState(DEFAULT_STAMINA_CONFIG);
    const dash = createDashState();

    // Drain down to 10 (below dashCost 25)
    spendStamina(stamina, 90);
    expect(stamina.current).toBe(10);

    const startedLow = tryStartDash(dash, stamina, { x: 1, z: 0 }, 0);
    expect(startedLow).toBe(false);
    expect(isInvulnerable(dash)).toBe(false);
    expect(stamina.current).toBe(10);

    // Refill and dash
    stamina.current = 100;
    stamina.regenCooldownRemaining = 0;
    const startedOk = tryStartDash(dash, stamina, { x: 0, z: 1 }, 0);
    expect(startedOk).toBe(true);
    expect(stamina.current).toBe(75);
    expect(isInvulnerable(dash)).toBe(true);

    const burst = stepDash(dash, 1 / 60);
    expect(burst.dashing).toBe(true);
    expect(Math.hypot(burst.vx, burst.vz)).toBeGreaterThan(0);
  });

  it('clamps stamina between 0 and max and triggers guard break on block depletion', () => {
    const stamina = createStaminaState(DEFAULT_STAMINA_CONFIG);

    // Cannot exceed max
    stepStamina(stamina, 1, { sprinting: false, blocking: false });
    expect(stamina.current).toBe(100);

    // Heavy blocked hits deplete stamina -> guard break
    stamina.current = 30;
    const res = applyBlockedHit(stamina, 35);
    expect(res.guardBroken).toBe(true);
    expect(stamina.guardBroken).toBe(true);
    expect(stamina.current).toBe(0);
  });
});