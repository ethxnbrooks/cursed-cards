// src/sim/events.ts
// STRICT RULE: Never import @babylonjs/* or touch DOM in this folder.

export type SkillSlotIndex = 1 | 2 | 3 | 4;

export interface SimEventMap {
  hpChanged: { hp: number; maxHp: number };
  staminaChanged: { stamina: number; maxStamina: number; guardBroken: boolean };
  ceChanged: { ce: number; maxCe: number };
  cooldownChanged: {
    slot: SkillSlotIndex;
    remainingSec: number;
    durationSec: number;
  };
  botHpChanged: { botHp: number; botMaxHp: number };
  timerChanged: { remainingSec: number };
  promptsChanged: { awakenReady: boolean; domainReady: boolean };
  ko: { winnerId: string; loserId: string; team: "player" | "bot" };
}

export type SimEventName = keyof SimEventMap;
export type SimEventListener<K extends SimEventName> = (payload: SimEventMap[K]) => void;

export class SimEventBus {
  private readonly listeners = new Map<SimEventName, Set<SimEventListener<any>>>();

  public on<K extends SimEventName>(event: K, listener: SimEventListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);

    // Return unsubscribe function
    return () => {
      set?.delete(listener);
    };
  }

  public emit<K extends SimEventName>(event: K, payload: SimEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      listener(payload);
    }
  }
}