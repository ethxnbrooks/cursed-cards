// STRICT RULE: Never import @babylon.js/* in this folder.

import type { GameAction, InputSnapshot, PlayerCommand } from './actions.ts';

function isHeld(snap: InputSnapshot, action: GameAction): boolean {
    return Boolean(snap.held[action]);
}

function wasPressed(snap: InputSnapshot, action: GameAction): boolean {
    return Boolean(snap.pressed[action]);
}

export function buildPlayerCommand(tick: number, snap: InputSnapshot): PlayerCommand {
    const right = (isHeld(snap, 'MoveRight') ? 1 : 0) - (isHeld(snap, 'MoveLeft') ? 1 : 0);
    const forward = (isHeld(snap, 'MoveForward') ? 1:0) - (isHeld(snap, 'MoveBackward') ? 1 : 0);

    let skillPressed: 1 | 2 | 3 | 4 | null = null;
    if (wasPressed(snap, 'Skill1')) skillPressed = 1;
    else if (wasPressed(snap,'Skill2')) skillPressed = 2;
    else if (wasPressed(snap,'Skill3')) skillPressed = 3;
    else if (wasPressed(snap,'Skill4')) skillPressed = 4;

    return {
        tick,
        moveX: right,
        moveZ: forward,
        lookDeltaX: snap.lookDelta.x,
        lookDeltaY: snap.lookDelta.y,
        sprint: isHeld(snap,'Sprint'),
        block: isHeld(snap,'Block'),
        jumpPressed: wasPressed(snap,'Jump'),
        dashPressed: wasPressed(snap,'Dash'),
        m1Pressed: wasPressed(snap,'M1'),
        skillPressed,
        awakenPressed: wasPressed(snap,'Awaken'),
        domainPressed: wasPressed(snap,'Domain'),
    };
}