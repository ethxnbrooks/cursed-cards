// STRICT RULE: Never import @babylonjs/* in this folder

export type GameAction =
| 'MoveForward'
| 'MoveBackward'
| 'MoveLeft'
| 'MoveRight'
| 'Sprint'
| 'Jump'
| 'Dash'
| 'Block'
| 'M1'
| 'Skill1'
| 'Skill2'
| 'Skill3'
| 'Skill4'
| 'Awaken'
| 'Domain'

export type ActionMap = Record<GameAction, string[]>;

// Defaullt bindings
export const DEFAULT_ACTION_MAP: ActionMap = {
    MoveForward: ['KeyW', 'ArrowUp'],
    MoveBackward: ['KeyS', 'ArrowDown'],
    MoveLeft: ['KeyA', 'ArrowLeft'],
    MoveRight: ['KeyD', 'ArrowRight'],
    Sprint: ['ShiftLeft', 'ShiftRight'],
    Jump: ['Space'],
    Dash: ['KeyQ', 'KeyK', 'AltLeft'],
    Block: ['KeyF', 'MouseRight'],
    M1: ['MouseLeft'],
    Skill1: ['Digit1'],
    Skill2: ['Digit2'],
    Skill3: ['Digit3'],
    Skill4: ['Digit4'],
    Awaken: ['KeyG'],
    Domain: ['KeyR'],
};

export interface InputSnapshot {
    /** Held state each tick */
    held: Record<GameAction, boolean>;
    /** Edge-triggered releases that occured since the prev tick */
    pressed: Record<GameAction, boolean>;
    /** Edge-triggered releases that occurred since the prev tick */
    released: Record<GameAction, boolean>;
    /** Pointer delta (x,y) accumulated since the prev tick */
    lookDelta: { x: number; y: number };
    /** Whether pointer lock is currently active */
    pointerLocked: boolean;
}

export interface PlayerCommand {
    tick: number;
    moveX: number; // -1 (left) to +1 (right)
    moveZ: number; // -1 (back) to +1 (forward)
    lookDeltaX: number;
    lookDeltaY: number;
    sprint: boolean;
    block: boolean;
    jumpPressed: boolean;
    dashPressed: boolean;
    m1Pressed: boolean;
    skillPressed: 1 | 2 | 3 | 4 | null;
    awakenPressed: boolean;
    domainPressed: boolean;
}