export type FighterTeam = "player" | "bot";
export type FighterState = "Idle" | "Moving" | "Attacking" | "Hitstun" | "KO";

export interface M1MoveSpec {
    step: 1 | 2 | 3;
    damage: number;
    startupSec: number;
    activeSec: number;
    recoverySec: number;
    reach: number;
    knockback: number;
    hitstunSec: number;
    comboWindowStartSec: number;
}

export const M1_COMBO: readonly M1MoveSpec[] = [
    {
        step: 1,
        damage: 14,
        startupSec: 0.08,
        activeSec: 0.12,
        recoverySec: 0.22,
        reach: 2.2,
        knockback: 3.5,
        hitstunSec: 0.28,
        comboWindowStartSec: 0.16,
    },
    {
        step: 2,
        damage: 16,
        startupSec: 0.09,
        activeSec: 0.12,
        recoverySec: 0.24,
        reach: 2.3,
        knockback: 4.5,
        hitstunSec: 0.32,
        comboWindowStartSec: 0.18,
    },
    {
        step: 3,
        damage: 28,
        startupSec: 0.14,
        activeSec: 0.15,
        recoverySec: 0.38,
        reach: 2.6,
        knockback: 11.0,
        hitstunSec: 0.52,
        comboWindowStartSec: 99,
    },
];


export interface FighterSimData {
    id: string;
    team: FighterTeam;
    hp: number;
    maxHp: number;
    atk: number;
    def: number;
    state: FighterState;

    pos: { x: number; y: number; z: number };
    yaw: number;

    attackStep: 0 | 1 | 2 | 3;
    attackTimer: number;
    hasHitThisSwing: boolean;
    queuedNextHit: boolean;
    hitstunTimer: number;
    hitFlashTimer: number;

    pendingKnockback: { x: number; z: number };
}

export function createFighter(
    id: string,
    team: FighterTeam,
    spawn: { x: number; y: number; z: number },
    yaw = 0
): FighterSimData {
    return {
        id,
        team,
        hp: 200,
        maxHp: 200,
        atk: 100,
        def: 100,
        state: "Idle",
        pos: { ...spawn },
        yaw,
        attackStep: 0,
        attackTimer: 0,
        hasHitThisSwing: false,
        queuedNextHit: false,
        hitstunTimer: 0,
        hitFlashTimer: 0,
        pendingKnockback: { x: 0, z: 0 },
    };
}

export function computeDamage(base: number, atk: number, def: number): number {
    const denom = Math.max(1, atk + def);
    return Math.max(0, Math.round((base * atk) / denom * 2));
}

export function canAttack(f: FighterSimData): boolean {
    return f.state === "Idle" || f.state === "Moving";
}

export function tryTriggerM1(f: FighterSimData): boolean {
    if (f.state === "KO" || f.state === "Hitstun") return false;

    if (canAttack(f)) {
        f.state = "Attacking";
        f.attackStep = 1;
        f.attackTimer = 0;
        f.hasHitThisSwing = false;
        f.queuedNextHit = false;
        return true;
    }

    if (f.state === "Attacking" && (f.attackStep === 1 || f.attackStep === 2)) {
        const move = M1_COMBO[f.attackStep - 1];
        if (f.attackTimer >= move.comboWindowStartSec) {
            f.queuedNextHit = true;
            return true;
        }
    }

    return false;
}

export interface HitResult {
    hit: boolean;
    damage: number;
    targetHp: number;
    targerMaxHp: number;
    ko: boolean;
}

export function checkM1Hit(
    attacker: FighterSimData,
    target: FighterSimData
): HitResult | null {
    if (
        attacker.state !== "Attacking" ||
        attacker.attackStep === 0 ||
        attacker.hasHitThisSwing ||
        target.state === "KO"
    ) {

        return null;
    }

    const move = M1_COMBO[attacker.attackStep - 1];
    const inActveWindow = 
    attacker.attackTimer >= move.startupSec &&
    attacker.attackTimer <= move.startupSec + move.activeSec;

    if(!inActveWindow) return null;

    const dx = target.pos.x - attacker.pos.x;
    const dz = target.pos.z - attacker.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > move.reach) return null;

    const fwdX = Math.sin(attacker.yaw);
    const fwdZ = Math.cos(attacker.yaw);
    const dirX = dist > 0.001 ? dx / dist : fwdX;
    const dirZ = dist > 0.001 ? dz / dist : fwdZ;
    const dot = fwdX * dirX + fwdZ * dirZ;

    if (dot < 0.35) return null;

    attacker.hasHitThisSwing = true;

    const damage = computeDamage(move.damage, attacker.atk, target.def);
    target.hp = Math.max(0, target.hp - damage);
    target.hitFlashTimer = 0.1;

    target.pendingKnockback.x += dirX * move.knockback;
    target.pendingKnockback.z += dirZ * move.knockback;

    if (target.hp <= 0) {
        target.hp = 0;
        target.state = "KO";
        target.attackStep = 0;
        target.hitstunTimer = 0;
        return {
            hit: true,
            damage,
            targetHp: 0,
            targerMaxHp: target.maxHp,
            ko: true,
        };
    }

    target.state = "Hitstun";
    target.hitstunTimer = move.hitstunSec;
    target.attackStep = 0;
    target.queuedNextHit = false;

    return {
        hit: true,
        damage,
        targetHp: target.hp,
        targerMaxHp: target.maxHp,
        ko: false,
    };
}

export function stepFighterCombat(f: FighterSimData, dt: number): void {
    if (f.hitFlashTimer > 0) {
        f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    }

    if (f.state === "KO") return;

    if (f.state === "Hitstun") {
        f.hitstunTimer = Math.max(0, f.hitstunTimer - dt);
        if (f.hitstunTimer <= 0) {
            f.state = "Idle";
        }
        return;
    }

    if (f.state === "Attacking" && f.attackStep > 0) {
        const move = M1_COMBO[f.attackStep - 1];
        const totalDuration = move.startupSec + move.activeSec + move.recoverySec;
        f.attackTimer += dt;

        if (f.attackTimer >= totalDuration) {
            if (f.queuedNextHit && f.attackStep < 3) {
                f.attackStep = (f.attackStep + 1) as 2 | 3;
                f.attackTimer = 0;
                f.hasHitThisSwing = false;
                f.queuedNextHit = false;
            } else {
                f.state = "Idle";
                f.attackStep = 0;
                f.attackTimer = 0;
                f.hasHitThisSwing = false;
                f.queuedNextHit = false;
            }
        }
    }
}