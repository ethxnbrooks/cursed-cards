// src/sim/input/inputController.ts
import {
  DEFAULT_ACTION_MAP,
  type ActionMap,
  type GameAction,
  type InputSnapshot,
} from '../actions';

const ALL_ACTIONS: readonly GameAction[] = [
  'MoveForward',
  'MoveBackward',
  'MoveLeft',
  'MoveRight',
  'Sprint',
  'Jump',
  'Dash',
  'Block',
  'M1',
  'Skill1',
  'Skill2',
  'Skill3',
  'Skill4',
  'Awaken',
  'Domain',
];

function createActionBoolMap(initial = false): Record<GameAction, boolean> {
  return {
    MoveForward: initial,
    MoveBackward: initial,
    MoveLeft: initial,
    MoveRight: initial,
    Sprint: initial,
    Jump: initial,
    Dash: initial,
    Block: initial,
    M1: initial,
    Skill1: initial,
    Skill2: initial,
    Skill3: initial,
    Skill4: initial,
    Awaken: initial,
    Domain: initial,
  };
}

function mouseButtonToBinding(button: number): string | null {
  switch (button) {
    case 0:
      return 'MouseLeft';
    case 1:
      return 'MouseMiddle';
    case 2:
      return 'MouseRight';
    default:
      return null;
  }
}

export class InputController {
  private readonly canvas: HTMLCanvasElement;
  private readonly actionMap: ActionMap;

  private readonly held = createActionBoolMap(false);
  private readonly pressed = createActionBoolMap(false);
  private readonly released = createActionBoolMap(false);

  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private pointerLocked = false;
  private rightDragging = false;

  private readonly codeToActions = new Map<string, GameAction[]>();

  constructor(canvas: HTMLCanvasElement, actionMap: ActionMap = DEFAULT_ACTION_MAP) {
    this.canvas = canvas;
    this.actionMap = actionMap;
    this.rebuildBindingLookup();
    this.bindEvents();
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public requestLock(): void {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      console.log('[lock] called requestPointerLock(), return:', res);
      res?.catch?.((err) => console.log('[lock] promise rejected:', err));
    } catch (err) {
      console.log('[lock] threw:', err);
    }
  }

  public releaseLock(): void {
    if (document.pointerLockElement !== this.canvas) return;
    try {
      document.exitPointerLock?.();
    } catch {
      // Ignore if already exited
    }
  }

  private rebuildBindingLookup(): void {
    this.codeToActions.clear();
    for (const action of ALL_ACTIONS) {
      for (const binding of this.actionMap[action]) {
        const list = this.codeToActions.get(binding) ?? [];
        list.push(action);
        this.codeToActions.set(binding, list);
      }
    }
  }

  private setBindingState(binding: string, down: boolean): void {
    const actions = this.codeToActions.get(binding);
    if (!actions) return;

    for (const action of actions) {
      if (down) {
        if (!this.held[action]) {
          this.pressed[action] = true;
        }
        this.held[action] = true;
      } else {
        if (this.held[action]) {
          this.released[action] = true;
        }
        this.held[action] = false;
      }
    }
  }

  private clearAllHeld(): void {
    for (const action of ALL_ACTIONS) {
      if (this.held[action]) {
        this.released[action] = true;
      }
      this.held[action] = false;
    }
    this.rightDragging = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.setBindingState(e.code, true);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.setBindingState(e.code, false);
  };

  private onCanvasMouseDown = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.rightDragging = true;
    }
    const binding = mouseButtonToBinding(e.button);
    if (binding) {
      this.setBindingState(binding, true);
    }
  };

  private onCanvasClick = (): void => {
    this.requestLock();
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.rightDragging = false;
    }
    const binding = mouseButtonToBinding(e.button);
    if (binding) {
      this.setBindingState(binding, false);
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    // Classic Roblox-style orbit: works when pointer-locked OR while holding right-click drag
    const rightMouseHeld = this.rightDragging || (e.buttons & 2) === 2;
    if (!this.pointerLocked && !rightMouseHeld) return;
    this.lookDeltaX += e.movementX;
    this.lookDeltaY += e.movementY;
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    console.log('[lock] pointerlockchange ->', document.pointerLockElement, {
      pointerLocked: this.pointerLocked,
    });
    if (!this.pointerLocked) {
      this.lookDeltaX = 0;
      this.lookDeltaY = 0;
    }
  };

  private onPointerLockError = (e: Event): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    console.warn('[lock] pointerlockerror ->', e);
  };

  private onWindowBlur = (): void => {
    this.clearAllHeld();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('mousedown', this.onCanvasMouseDown);
    this.canvas.addEventListener('click', this.onCanvasClick);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
  }

  /** Consumes per-tick input state and resets edge/delta accumulators. */
  public consumeTickSnapshot(): InputSnapshot {
    const snapshot: InputSnapshot = {
      held: { ...this.held },
      pressed: { ...this.pressed },
      released: { ...this.released },
      lookDelta: { x: this.lookDeltaX, y: this.lookDeltaY },
      pointerLocked: this.pointerLocked,
    };

    for (const action of ALL_ACTIONS) {
      this.pressed[action] = false;
      this.released[action] = false;
    }
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    return snapshot;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousedown', this.onCanvasMouseDown);
    this.canvas.removeEventListener('click', this.onCanvasClick);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
  }
}
