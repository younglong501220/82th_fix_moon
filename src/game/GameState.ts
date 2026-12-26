import type { SavedGameData, ShadowCounts } from './types';

const STORAGE_KEY = 'moon82k_state_v2';

export class GameState {
  completed: number[];
  shadows: ShadowCounts;
  palmNote: string;
  ep6Melody: number[];
  ep38Wish: string;
  placedTea10: boolean;
  rankAnswers: Record<string, string>;
  ledgerClosedForever: boolean;

  constructor() {
    let parsed: Partial<SavedGameData> | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        parsed = JSON.parse(raw) as Partial<SavedGameData>;
      }
    } catch {
      parsed = null;
    }

    this.completed = Array.isArray(parsed?.completed) ? parsed.completed : [];
    this.shadows = parsed?.shadows ?? { aque: 9, shengui: 8, yanniang: 9, mosheng: 9 };
    this.palmNote = typeof parsed?.palmNote === 'string' ? parsed.palmNote : '';
    this.ep6Melody =
      Array.isArray(parsed?.ep6Melody) && parsed.ep6Melody.length > 0
        ? parsed.ep6Melody
        : [440, 523.25, 587.33, 659.25];
    this.ep38Wish =
      typeof parsed?.ep38Wish === 'string' ? parsed.ep38Wish : '想讓月亮照著回家的路';
    this.placedTea10 = Boolean(parsed?.placedTea10);
    this.rankAnswers = parsed?.rankAnswers ?? {};
    this.ledgerClosedForever = Boolean(parsed?.ledgerClosedForever);
  }

  toJSON(): SavedGameData {
    return {
      completed: [...this.completed],
      shadows: { ...this.shadows },
      palmNote: this.palmNote,
      ep6Melody: [...this.ep6Melody],
      ep38Wish: this.ep38Wish,
      placedTea10: this.placedTea10,
      rankAnswers: { ...this.rankAnswers },
      ledgerClosedForever: this.ledgerClosedForever,
    };
  }

  importFromJSON(raw: unknown): { ok: true } | { ok: false; error: string } {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: '存檔格式不正確，請選擇有效的 JSON 備份檔。' };
    }
    const obj = raw as Record<string, unknown>;

    const clampInt = (val: unknown, fallback: number, min: number, max: number): number => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
      return Math.min(max, Math.max(min, Math.round(val)));
    };

    const hasAnyKnownField =
      'completed' in obj ||
      'shadows' in obj ||
      'palmNote' in obj ||
      'ep6Melody' in obj ||
      'ep38Wish' in obj ||
      'rankAnswers' in obj;
    if (!hasAnyKnownField) {
      return { ok: false, error: '這份檔案不是《八萬二千戶》的存檔。' };
    }

    if (Array.isArray(obj.completed)) {
      const unique = new Set<number>();
      for (const item of obj.completed) {
        if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 54) {
          unique.add(item);
        }
      }
      this.completed = Array.from(unique).sort((a, b) => a - b);
    }

    if (obj.shadows && typeof obj.shadows === 'object' && !Array.isArray(obj.shadows)) {
      const s = obj.shadows as Record<string, unknown>;
      this.shadows = {
        aque: clampInt(s.aque, this.shadows.aque, 0, 9),
        shengui: clampInt(s.shengui, this.shadows.shengui, 0, 9),
        yanniang: clampInt(s.yanniang, this.shadows.yanniang, 0, 9),
        mosheng: clampInt(s.mosheng, this.shadows.mosheng, 0, 9),
      };
    }

    if (typeof obj.palmNote === 'string') {
      this.palmNote = obj.palmNote.slice(0, 5000);
    }

    if (Array.isArray(obj.ep6Melody) && obj.ep6Melody.length > 0) {
      const validNotes = obj.ep6Melody
        .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 100 && n <= 2000)
        .slice(0, 16);
      if (validNotes.length > 0) {
        this.ep6Melody = validNotes;
      }
    }

    if (typeof obj.ep38Wish === 'string') {
      this.ep38Wish = obj.ep38Wish.slice(0, 500);
    }

    if (typeof obj.placedTea10 === 'boolean') {
      this.placedTea10 = obj.placedTea10;
    }

    if (obj.rankAnswers && typeof obj.rankAnswers === 'object' && !Array.isArray(obj.rankAnswers)) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(obj.rankAnswers as Record<string, unknown>)) {
        if (typeof k === 'string' && typeof v === 'string' && k.length <= 8) {
          cleaned[k] = v.slice(0, 200);
        }
      }
      this.rankAnswers = cleaned;
    }

    if (typeof obj.ledgerClosedForever === 'boolean') {
      this.ledgerClosedForever = obj.ledgerClosedForever;
    }

    this.save();
    return { ok: true };
  }

  save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.toJSON()));
    } catch {
      // Ignore storage quota errors
    }
  }

  markDone(ep: number): void {
    if (!this.completed.includes(ep)) {
      this.completed.push(ep);
    }
    this.save();
  }
}
