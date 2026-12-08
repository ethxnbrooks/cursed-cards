export interface SimState {
    tick: number;
    simTime: number;
}

export function createInitialState() {
    return {
        tick: 0,
        simTime: 0,
        // Reminder: Add pure game entities/position here later
    };
}

export function stepSimulation(state: SimState, dt: number): void {
    state.tick+= 1;
    state.simTime += dt;
}