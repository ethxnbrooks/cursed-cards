import type { BannerKind, MatchOutcome, MatchPhase } from "../sim/matchFlow.ts"

export interface ScreenCallbacks {
    onPlay: () => void;
    onRematch: () => void;
    onMainMenu: () => void;
}

function bannerText(banner: BannerKind): string {
    switch (banner) {
        case "COUNT_3":
            return "3";
        case "COUNT_2":
            return "2";
        case "COUNT_1":
            return "1";
        case "FIGHT":
            return "FIGHT!";
        case "KO":
            return "K.O.";
        case "TIME":
            return "TIME!";
        case "NONE":
        default:
            return "";    
    }
}

function outcomeText(outcome: MatchOutcome): string {
    switch (outcome) {
        case "WIN":
            return "YOU WON!";
        case "LOSE":
            return "YOU LOST!";
        case "DRAW":
            return "DRAW!";
        default:
            return "MATCH OVER!";
    }
}

export class ScreenController {
    private readonly titleEl = document.getElementById("title-screen") as HTMLElement | null;
    private readonly resultsEl = document.getElementById("results-screen") as HTMLElement | null;
    private readonly outcomeEl = document.getElementById("results-outcome") as HTMLElement | null;
    private readonly bannerEl = document.getElementById("match-banner") as HTMLElement | null;

    private readonly playBtn = document.getElementById("btn-play") as HTMLButtonElement | null;
    private readonly rematchBtn = document.getElementById("btn-rematch") as HTMLButtonElement | null;
    private readonly mainMenuBtn = document.getElementById("btn-main-menu") as HTMLButtonElement | null;

    private lastPhase: MatchPhase | null = null;

    constructor(callbacks: ScreenCallbacks) {
        this.playBtn?.addEventListener("click", () => callbacks.onPlay());
        this.rematchBtn?.addEventListener("click", () => callbacks.onRematch());
        this.mainMenuBtn?.addEventListener("click", () => callbacks.onMainMenu());
    }

    public sync(phase: MatchPhase, banner: BannerKind, outcome: MatchOutcome): void {
        const phaseChanged = phase !== this.lastPhase;
        this.lastPhase = phase;

        this.titleEl?.classList.toggle("hidden", phase !== "Title");
        this.resultsEl?.classList.toggle("hidden", phase !== "Results");

        if (this.outcomeEl && phase === "Results") {
            this.outcomeEl.textContent = outcomeText(outcome);
        }

        if (phaseChanged && phase === "Results" && document.pointerLockElement) {
            document.exitPointerLock?.();
        }

        const text = bannerText(banner);
        if (this.bannerEl) {
            if (text) {
                this.bannerEl.textContent = text;
                this.bannerEl.classList.remove("hidden");
            } else {
                this.bannerEl.textContent = "";
                this.bannerEl.classList.add("hidden");
            }
        }
    }
}