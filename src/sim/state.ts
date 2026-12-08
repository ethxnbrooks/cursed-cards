import type { PlayerCommand } from './actions.ts';

export interface SimState {
  tick: number;
  simTime: number;
  lastCommand: PlayerCommand | null;
}

export function createInitialState(): SimState {
  return {
    tick: 0,
    simTime: 0,
    lastCommand: null,
  };
}

export function stepSimulation(state: SimState, dt: number, command: PlayerCommand): void {
  state.tick += 1;
  state.simTime += dt;
  state.lastCommand = command;
}