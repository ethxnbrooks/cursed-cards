// src/ui/hudController.ts
import type { SimEventBus, SkillSlotIndex } from '../sim/events.ts';

const RING_CIRCUMFERENCE = 2 * Math.PI * 15; // matches r="15" (~94.25)

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export class HudController {
  private readonly unsubscribers: Array<() => void> = [];

  private readonly hpFill = document.getElementById('hud-hp-fill') as HTMLElement | null;
  private readonly hpText = document.getElementById('hud-hp-text') as HTMLElement | null;

  private readonly staminaFill = document.getElementById('hud-stamina-fill') as HTMLElement | null;
  private readonly staminaText = document.getElementById('hud-stamina-text') as HTMLElement | null;

  private readonly ceFill = document.getElementById('hud-ce-fill') as HTMLElement | null;
  private readonly ceText = document.getElementById('hud-ce-text') as HTMLElement | null;

  private readonly botHpFill = document.getElementById('hud-bot-hp-fill') as HTMLElement | null;
  private readonly botHpText = document.getElementById('hud-bot-hp-text') as HTMLElement | null;

  private readonly timerEl = document.getElementById('hud-timer') as HTMLElement | null;
  private readonly awakenPrompt = document.getElementById('prompt-awaken') as HTMLElement | null;
  private readonly domainPrompt = document.getElementById('prompt-domain') as HTMLElement | null;

  private readonly skillSlots = new Map<
    SkillSlotIndex,
    { root: HTMLElement; circle: SVGCircleElement; label: HTMLElement }
  >();

  constructor(bus: SimEventBus) {
    for (const slot of [1, 2, 3, 4] as SkillSlotIndex[]) {
      const root = document.querySelector(`.skill-slot[data-slot="${slot}"]`) as HTMLElement | null;
      const circle = root?.querySelector('.cooldown-ring-progress') as SVGCircleElement | null;
      const label = root?.querySelector('.cooldown-label') as HTMLElement | null;
      if (root && circle && label) {
        circle.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
        circle.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;
        this.skillSlots.set(slot, { root, circle, label });
      }
    }

    this.unsubscribers.push(
      bus.on('hpChanged', ({ hp, maxHp }) => {
        const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
        if (this.hpFill) this.hpFill.style.width = `${pct}%`;
        if (this.hpText) this.hpText.textContent = `${Math.ceil(hp)} / ${maxHp}`;
      }),

      bus.on('staminaChanged', ({ stamina, maxStamina }) => {
        const pct = maxStamina > 0 ? Math.max(0, Math.min(100, (stamina / maxStamina) * 100)) : 0;
        if (this.staminaFill) this.staminaFill.style.width = `${pct}%`;
        if (this.staminaText) this.staminaText.textContent = `${Math.ceil(stamina)} / ${maxStamina}`;
      }),

      bus.on('ceChanged', ({ ce, maxCe }) => {
        const pct = maxCe > 0 ? Math.max(0, Math.min(100, (ce / maxCe) * 100)) : 0;
        if (this.ceFill) this.ceFill.style.width = `${pct}%`;
        if (this.ceText) this.ceText.textContent = `${Math.ceil(ce)} / ${maxCe}`;
      }),

      bus.on('cooldownChanged', ({ slot, remainingSec, durationSec }) => {
        const entry = this.skillSlots.get(slot);
        if (!entry) return;

        if (remainingSec > 0 && durationSec > 0) {
          const progress = Math.max(0, Math.min(1, remainingSec / durationSec));
          entry.root.classList.add('on-cooldown');
          entry.circle.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - progress)}`;
          entry.label.textContent = remainingSec >= 1 ? remainingSec.toFixed(1) : remainingSec.toFixed(1);
        } else {
          entry.root.classList.remove('on-cooldown');
          entry.circle.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;
          entry.label.textContent = '';
        }
      }),

      bus.on('botHpChanged', ({ botHp, botMaxHp }) => {
        const pct = botMaxHp > 0 ? Math.max(0, Math.min(100, (botHp / botMaxHp) * 100)) : 0;
        if (this.botHpFill) this.botHpFill.style.width = `${pct}%`;
        if (this.botHpText) this.botHpText.textContent = `${Math.ceil(botHp)} / ${botMaxHp}`;
      }),

      bus.on('timerChanged', ({ remainingSec }) => {
        if (this.timerEl) {
          this.timerEl.textContent = formatClock(remainingSec);
        }
      }),

      bus.on('promptsChanged', ({ awakenReady, domainReady }) => {
        this.awakenPrompt?.classList.toggle('ready', awakenReady);
        this.domainPrompt?.classList.toggle('ready', domainReady);
      })
    );
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
  }
}