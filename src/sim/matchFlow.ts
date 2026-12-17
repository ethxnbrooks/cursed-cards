export type MatchPhase = "Title" | "Countdown" | "Fight" | "KO" | "Results";
export type MatchOutcome = "WIN" | "LOSE" | "DRAW" | null;
export type BannerKind = "NONE" | "COUNT_3" | "COUNT_2" | "COUNT_1" | "FIGHT" | "KO" | "TIME";

export interface MatchFlowState {
    phase: MatchPhase;
    banner: BannerKind;
    phaseTimer: number;
    matchDurationSec: number;
    timeRemainingSec: number;
    outcome: MatchOutcome;
    koWinnerTeam: "player" | "bot" | null;
}

export function createMatchFlow(matchDurationSec = 90): MatchFlowState {
    return {
        phase: "Title",
        banner: "NONE",
        phaseTimer: 0,
        matchDurationSec,
        timeRemainingSec: matchDurationSec,
        outcome: null,
        koWinnerTeam: null,
    };
}

export function startMatchCountdown(flow: MatchFlowState): void {
    flow.phase = "Countdown";
    flow.banner = "COUNT_3";
    flow.phaseTimer = 3.6;
    flow.timeRemainingSec = flow.matchDurationSec;
    flow.outcome = null;
    flow.koWinnerTeam = null;
}

export function triggerMatchKO(flow: MatchFlowState, loserTeam: "player" | "bot"): void {
    if (flow.phase !== "Fight") return;
    flow.phase = "KO";
    flow.banner = "KO";
    flow.phaseTimer = 1.5;
    flow.koWinnerTeam = loserTeam === "player" ? "bot" : "player";
    flow.outcome = flow.koWinnerTeam === "player" ? "WIN" : "LOSE";
}

export function stepMatchFlow(
    flow: MatchFlowState,
    dt: number,
    playerHp: number,
    botHp: number
): { canAct: boolean; enteredResults: boolean } {
    let enteredResults = false;

    if (flow.phase === "Title" || flow.phase === "Results") {
        return { canAct: false, enteredResults: false };
    }

    if (flow.phase === "Countdown") {
        flow.phaseTimer -= dt;
        if (flow.phaseTimer > 2.7) {
            flow.banner = "COUNT_3";
        } else if (flow.phaseTimer > 1.8) {
            flow.banner = "COUNT_2";
        } else if (flow.phaseTimer > 0.9) {
            flow.banner = "COUNT_1";
        } else if (flow.phaseTimer > 0) {
            flow.banner = "FIGHT";
        } else {
            flow.phase = "Fight";
            flow.banner = "NONE";
            flow.phaseTimer = 0;
        }

        return { canAct: false, enteredResults: false };
    }

    if (flow.phase === "Fight") {
        flow.timeRemainingSec = Math.max(0, flow.timeRemainingSec - dt);
        if (flow.timeRemainingSec <= 0) {
            flow.phase = "KO";
            flow.banner = "TIME";
            flow.phaseTimer = 1.5;
            if (playerHp > botHp) flow.outcome = "WIN";
            else if (botHp > playerHp) flow.outcome = "LOSE";
            else flow.outcome = "DRAW";
        }
        return { canAct: true, enteredResults: false };
    }

    if (flow.phase === "KO") {
        flow.phaseTimer -= dt;
        if (flow.phaseTimer <= 0) {
            flow.phase = "Results";
            flow.banner = "NONE";
            flow.phaseTimer = 0;
            enteredResults = true;
        }
        return { canAct: false, enteredResults };
    }

    return { canAct: false, enteredResults: false };
}    