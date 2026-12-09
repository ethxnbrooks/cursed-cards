// src/sim/loop.ts
// STRICT RULE: Never import @babylonjs/* in this folder.

export const TICK_RATE = 60;
export const FIXED_DT = 1 / TICK_RATE;
const MAX_FRAME_TIME = 0.25;

export type TickCallback = (dt: number, totalTicks: number) => void;

export function createSimLoop(onTick: TickCallback) {
  let accumulator = 0;
  let totalTicks = 0;
  let ticksThisSecond = 0;
  let measuredTps = 0;
  let tpsTimer = 0;

  return {
    advance(frameTimeSeconds: number) {
      const clampedFrameTime = Math.min(Math.max(frameTimeSeconds, 0), MAX_FRAME_TIME);

      accumulator += clampedFrameTime;
      tpsTimer += clampedFrameTime;

      while (accumulator >= FIXED_DT) {
        onTick(FIXED_DT, totalTicks);
        accumulator -= FIXED_DT;
        totalTicks++;
        ticksThisSecond++;
      }

      if (tpsTimer >= 1.0) {
        measuredTps = Math.round(ticksThisSecond / tpsTimer);
        ticksThisSecond = 0;
        tpsTimer = 0;
      }
    },

    getStats() {
      return {
        totalTicks,
        tps: measuredTps,
        alpha: accumulator / FIXED_DT,
      };
    },
  };
}