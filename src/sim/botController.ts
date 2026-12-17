import type { PlayerCommand } from "./actions";
import { canAttack, type FighterSimData } from "./fighter/combat";

export interface BotAIState {
    reactionTimer: number;
    attackCooldown: number;
    backOffTimer: number;
    perceivedTargetPos: { x: number; z: number };
    lastAttackStep: number;
}

export function createBotAIState(initialTargetPos: { x: number; z: number }): BotAIState {
    return {
        reactionTimer: 0.25,
        attackCooldown: 0.35,
        backOffTimer: 0,
        perceivedTargetPos: { x: initialTargetPos.x, z: initialTargetPos.z },
        lastAttackStep: 0,
    };
}

export function resetBotAI(ai: BotAIState, targetPos: { x: number; z: number }): void {
    ai.reactionTimer = 0.25;
    ai.attackCooldown = 0.35;
    ai.backOffTimer = 0;
    ai.perceivedTargetPos.x = targetPos.x;
    ai.perceivedTargetPos.z = targetPos.z;
    ai.lastAttackStep = 0;
}

export function stepBotController(
    tick: number,
    dt: number,
    ai: BotAIState,
    bot: FighterSimData,
    player: FighterSimData,
    matchActive: boolean
): PlayerCommand {
    const emptyCommand: PlayerCommand = {
        tick,
        moveX: 0,
        moveZ: 0,
        lookDeltaX: 0,
        lookDeltaY: 0,
        sprint: false,
        jumpPressed: false,
        dashPressed: false,
        block: false,
        m1Pressed: false,
        skillPressed: null,
        awakenPressed: false,
        domainPressed: false,
    };

    if (!matchActive || bot.state === "KO" || bot.state === "Hitstun") {
        return emptyCommand;
    }

    if (ai.lastAttackStep === 3 && bot.attackStep === 0 && Math.random() < 0.55) {
        ai.backOffTimer = Math.max(ai.backOffTimer, 0.55);
    }
    ai.lastAttackStep = bot.attackStep;

    if (bot.hp > 0 && bot.hp <= 60 && ai.backOffTimer <= 0 && Math.random() < dt * 0.6) {
        ai.backOffTimer = 0.45;
    }

    ai.reactionTimer -= dt;
    if (ai.reactionTimer <= 0) {
        ai.reactionTimer = 0.24;
        ai.perceivedTargetPos.x = player.pos.x;
        ai.perceivedTargetPos.z = player.pos.z;
    }

    if (ai.attackCooldown > 0) {
        ai.attackCooldown = Math.max(0, ai.attackCooldown - dt);
    }
    if (ai.backOffTimer > 0) {
        ai.backOffTimer = Math.max(0, ai.backOffTimer - dt);
    }

    const dx = ai.perceivedTargetPos.x - bot.pos.x;
    const dz = ai.perceivedTargetPos.z - bot.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.001) {
        bot.yaw = Math.atan2(dx, dz);
    }

    const punchReach = 1.9;
    let moveX = 0;
    let moveZ = 0;
    let m1Pressed = false;

    if (ai.backOffTimer > 0 && dist > 0.001) {
        moveX = -(dx / dist);
        moveZ = -(dz / dist);
    } else if (dist > punchReach && dist > 0.001) {
        moveX = dx / dist;
        moveZ = dz / dist;
    } else if (canAttack(bot) && ai.attackCooldown <= 0) {
        m1Pressed = true;
        ai.attackCooldown = 0.42;
    } else if (bot.state === "Attacking" && (bot.attackStep === 1 || bot.attackStep === 2)) {
        if (dist <= punchReach + 0.5 && Math.random() < dt * 7) {
            m1Pressed = true;
        }
    }

    return {
        ...emptyCommand,
        moveX,
        moveZ,
        m1Pressed,
    };
}
