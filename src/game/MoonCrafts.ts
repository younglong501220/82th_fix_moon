import type { CraftType, FocusState } from './types';
import type { SoundSynth } from './SoundSynth';

/**
 * 四種修月手藝（借、照、凝、藏）與「存思」蓄力系統。
 * 按住滑鼠左鍵（或觸控手藝鍵）時聚攏光圈，移動會打斷蓄力；蓄滿後放開才施展。
 */
export class MoonCrafts {
  private sound: SoundSynth;
  activeCraft: CraftType = '借';
  craftVisible = false;
  focusProgress = 0;
  isFocusing = false;
  canFocus = false;
  focusChargeTime = 0.9;

  onCraftExecuted: ((craft: CraftType, holdMs: number) => void) | null = null;
  onFocusInterrupted: ((reason: string) => void) | null = null;
  onStateChange: (() => void) | null = null;

  constructor(sound: SoundSynth) {
    this.sound = sound;
  }

  setActiveCraft(craft: CraftType, labelVisible = true): void {
    this.activeCraft = craft;
    this.craftVisible = labelVisible;
    this.onStateChange?.();
  }

  getFocusState(): FocusState {
    return {
      active: this.isFocusing && this.focusProgress > 0,
      progress: this.focusProgress,
      ready: this.focusProgress >= 0.88,
    };
  }

  beginFocus(): void {
    if (!this.canFocus) return;
    this.isFocusing = true;
    this.focusProgress = 0;
    this.onStateChange?.();
  }

  interruptFocus(reason = '心一亂就失手。'): void {
    if (!this.isFocusing && this.focusProgress <= 0) return;
    this.isFocusing = false;
    this.focusProgress = 0;
    this.onStateChange?.();
    this.onFocusInterrupted?.(reason);
  }

  cancelFocus(): void {
    if (!this.isFocusing && this.focusProgress <= 0) return;
    this.isFocusing = false;
    this.focusProgress = 0;
    this.onStateChange?.();
  }

  releaseFocus(holdMs: number): void {
    if (!this.isFocusing) return;
    const ok = this.focusProgress >= 0.88;
    this.isFocusing = false;
    this.focusProgress = 0;
    this.onStateChange?.();

    if (ok) {
      this.sound.playCraftNote(this.activeCraft);
      if (this.activeCraft === '借') {
        this.sound.playBell();
      }
      this.onCraftExecuted?.(this.activeCraft, holdMs);
    } else if (holdMs >= 220) {
      this.onFocusInterrupted?.('存思未定，再靜下心試一次。');
    }
  }

  update(dt: number, isMoving: boolean): void {
    if (!this.isFocusing) return;
    if (isMoving) {
      this.interruptFocus('移動打斷了存思，需站定想清楚。');
      return;
    }
    const next = Math.min(1, this.focusProgress + dt / this.focusChargeTime);
    if (next !== this.focusProgress) {
      this.focusProgress = next;
      this.onStateChange?.();
    }
  }
}
