export type CraftType = '借' | '照' | '凝' | '藏' | '四工' | '眾人';

export type EraType = '唐代' | '清代' | '現代' | '世界' | '結局';

export type CharacterType =
  | 'aque'
  | 'shengui'
  | 'yanniang'
  | 'mosheng'
  | 'man'
  | 'yanyuezi'
  | 'aliang'
  | 'oldlady'
  | 'traveler'
  | 'npc'
  | 'rhino'
  | 'pigeon';

export type PropType =
  | 'mountain'
  | 'roof'
  | 'walls'
  | 'city'
  | 'tree'
  | 'split_tree'
  | 'salt'
  | 'snow'
  | 'bridge'
  | 'water'
  | 'boat'
  | 'mirror'
  | 'window'
  | 'city_lights'
  | 'tower'
  | 'neon'
  | 'zhulong'
  | 'globe_finale'
  | 'temple'
  | 'pyramid'
  | 'tablet';

export interface ChoiceOption {
  label: string;
  unclickable?: boolean;
  retry?: boolean;
  retryText?: string;
  forcedText?: string;
  nextText?: string;
  flag?: 'placedTea10';
}

export type EpisodeStep =
  | { type: 'talk'; speaker: string; text: string; actionLabel?: string }
  | { type: 'interact'; prompt: string; speaker?: string; text?: string; actionLabel?: string }
  | { type: 'craft'; craft: CraftType; prompt: string; speaker?: string; text?: string }
  | { type: 'wait'; seconds: number; prompt: string; speaker?: string; text?: string }
  | { type: 'choice'; prompt: string; options: ChoiceOption[] }
  | { type: 'compose_melody'; prompt: string }
  | { type: 'write_palm'; defaultNote: string; prompt: string; speaker?: string; text?: string }
  | { type: 'toggle_lights'; count: number; prompt: string; speaker?: string; text?: string }
  | { type: 'wish_input'; prompt: string }
  | { type: 'help_call'; prompt: string; speaker?: string; text?: string }
  | { type: 'globe_snow'; prompt: string }
  | { type: 'ending_sleep'; prompt: string };

export interface EpisodeData {
  ep: number;
  rank: string;
  suit: string;
  craft: CraftType;
  era: EraType;
  title: string;
  location: string;
  propType: PropType;
  playerRole: CharacterType;
  npcModel?: CharacterType;
  charCard: [string, string];
  rule?: string;
  treasure?: string;
  noHint?: boolean;
  custom?: boolean;
  steps?: EpisodeStep[];
}

export interface SubtitleState {
  visible: boolean;
  speaker: string;
  text: string;
}

export interface SpeechBubbleState {
  visible: boolean;
  speaker: string;
  text: string;
}

export interface CharacterCardState {
  visible: boolean;
  name: string;
  desc: string;
}

export interface ActiveChoiceState {
  id: string;
  kind:
    | 'continue'
    | 'choice'
    | 'compose_melody'
    | 'write_palm'
    | 'toggle_lights'
    | 'wish_input'
    | 'help_call'
    | 'ending_sleep'
    | 'ep1_secrets'
    | 'ep1_cliff'
    | 'ep1_question'
    | 'prologue_moon_choice';
  prompt: string;
  actionLabel?: string;
  options?: ChoiceOption[];
  defaultNote?: string;
  lightsLeft?: number;
  secrets?: { line: string; spoken: boolean }[];
  composedCount?: number;
  extraSummary?: string;
  cornerSleepShake?: number;
  onAction?: (payload?: string) => void;
}

export interface FocusState {
  active: boolean;
  progress: number;
  ready: boolean;
}

export interface SettlementState {
  open: boolean;
  epData: EpisodeData | null;
  isSelfSign: boolean;
}

export interface CampfireState {
  open: boolean;
  epData: EpisodeData | null;
  onNext: (() => void) | null;
}

export interface ShadowCounts {
  aque: number;
  shengui: number;
  yanniang: number;
  mosheng: number;
}

export interface SavedGameData {
  completed: number[];
  shadows: ShadowCounts;
  palmNote: string;
  ep6Melody: number[];
  ep38Wish: string;
  placedTea10: boolean;
  rankAnswers: Record<string, string>;
  ledgerClosedForever: boolean;
}

export interface HudSnapshot {
  started: boolean;
  banner: string;
  activeCraft: CraftType;
  craftVisible: boolean;
  showLedgerBtn: boolean;
  showFeifeiBtn: boolean;
  showHelpBtn: boolean;
  subtitle: SubtitleState;
  speechBubble: SpeechBubbleState;
  charCard: CharacterCardState;
  interactPrompt: string;
  focus: FocusState;
  choice: ActiveChoiceState | null;
  settlement: SettlementState;
  campfire: CampfireState;
  completed: number[];
  shadows: ShadowCounts;
  palmNote: string;
  placedTea10: boolean;
  rankAnswers: Record<string, string>;
  ledgerClosedForever: boolean;
  muted: boolean;
  webglError: string | null;
}
