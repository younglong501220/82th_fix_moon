import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  Coffee,
  Feather,
  Gem,
  Globe,
  HelpCircle,
  Landmark,
  Moon,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import {
  evaluateAchievements,
  getTreasureStatuses,
  type AchievementCategory,
  type AchievementIconKey,
} from '../game/achievements';
import { EPISODES_DATA } from '../game/episodesData';
import type { EraType } from '../game/types';

interface CardBoxModalProps {
  open: boolean;
  completed: number[];
  placedTea10: boolean;
  palmNote: string;
  rankAnswers: Record<string, string>;
  ledgerClosedForever: boolean;
  onClose: () => void;
  onSelectEpisode: (target: 'prologue' | number) => void;
}

const ERA_FILTERS: ('全部' | EraType)[] = ['全部', '唐代', '清代', '現代', '世界', '結局'];

const ERA_META: { era: EraType; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { era: '唐代', label: '唐代', Icon: Landmark },
  { era: '清代', label: '清代', Icon: ScrollText },
  { era: '現代', label: '現代', Icon: Building2 },
  { era: '世界', label: '世界', Icon: Globe },
  { era: '結局', label: '結局', Icon: Moon },
];

const BADGE_ICONS: Record<AchievementIconKey, React.FC<{ className?: string }>> = {
  moon: Moon,
  landmark: Landmark,
  scroll: ScrollText,
  building: Building2,
  globe: Globe,
  sparkles: Sparkles,
  award: Award,
  gem: Gem,
  cup: Coffee,
  feather: Feather,
  help: HelpCircle,
  book: BookOpen,
};

const ACHIEVEMENT_GROUPS: AchievementCategory[] = ['篇章', '七寶', '心痕'];

export const CardBoxModal: React.FC<CardBoxModalProps> = ({
  open,
  completed,
  placedTea10,
  palmNote,
  rankAnswers,
  ledgerClosedForever,
  onClose,
  onSelectEpisode,
}) => {
  const [activeTab, setActiveTab] = useState<'cards' | 'achievements'>('cards');
  const [era, setEra] = useState<'全部' | EraType>('全部');

  const completedSet = useMemo(() => new Set(completed), [completed]);
  const totalPct = useMemo(
    () => Math.round((completedSet.size / EPISODES_DATA.length) * 100),
    [completedSet]
  );

  const eraStats = useMemo(() => {
    return ERA_META.map((meta) => {
      const eps = EPISODES_DATA.filter((e) => e.era === meta.era);
      const done = eps.filter((e) => completedSet.has(e.ep)).length;
      const total = eps.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return { ...meta, done, total, pct };
    });
  }, [completedSet]);

  const treasures = useMemo(() => getTreasureStatuses(completed), [completed]);
  const achievements = useMemo(
    () =>
      evaluateAchievements({
        completed,
        placedTea10,
        palmNote,
        rankAnswers,
        ledgerClosedForever,
      }),
    [completed, placedTea10, palmNote, rankAnswers, ledgerClosedForever]
  );
  const unlockedBadgeCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements]
  );
  const badgePct = useMemo(
    () => Math.round((unlockedBadgeCount / achievements.length) * 100),
    [unlockedBadgeCount, achievements.length]
  );

  const filtered = useMemo(
    () => (era === '全部' ? EPISODES_DATA : EPISODES_DATA.filter((e) => e.era === era)),
    [era]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a0a]/88 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#e3edf0]/20 bg-[#0d1918] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar with chipped moon & main tab switcher */}
        <div className="flex flex-col items-center gap-3 border-b border-[#e3edf0]/12 px-6 pt-5 pb-4 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉牌盒"
            className="absolute right-4 top-4 rounded-md border border-[#e3edf0]/20 p-1.5 text-[#c8d6d9] hover:bg-[#192b29] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-4">
            {/* Chipped Moon + Circular Progress Ring */}
            <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
              <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                <circle
                  cx="24"
                  cy="24"
                  r="21"
                  fill="none"
                  stroke="rgba(227, 237, 240, 0.14)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="21"
                  fill="none"
                  stroke="#e8c98a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 21}
                  strokeDashoffset={
                    2 * Math.PI * 21 * (1 - (activeTab === 'cards' ? totalPct : badgePct) / 100)
                  }
                  transform="rotate(-90 24 24)"
                />
                <circle cx="24" cy="24" r="12.5" fill="#f3ecd4" />
                <circle cx="30.5" cy="18.5" r="4.8" fill="#0d1918" />
              </svg>
            </div>

            <div className="text-left">
              <h2 className="text-xl tracking-[0.26em] text-[#f4ede0]">八萬二千戶</h2>
              <p className="mt-0.5 text-xs tracking-wider text-[#9db0b3]">
                {activeTab === 'cards'
                  ? `撲克牌盒選單 · 已完成 ${completedSet.size} / ${EPISODES_DATA.length} 關（${totalPct}%）`
                  : `修月成就 · 已解鎖 ${unlockedBadgeCount} / ${achievements.length} 枚徽章（${badgePct}%）`}
              </p>
            </div>
          </div>

          {/* Primary view switch: Cards vs Achievements */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('cards')}
              className={`px-4 py-1.5 rounded border text-xs tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'cards'
                  ? 'border-[#f0d8a8]/65 bg-[#243632] text-[#faf0d4]'
                  : 'border-[#e3edf0]/18 bg-[#101e1d] text-[#b4c4c7] hover:bg-[#182b29]'
              }`}
            >
              牌盒關卡 ({completedSet.size}/54)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('achievements')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded border text-xs tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'achievements'
                  ? 'border-[#f0d8a8]/65 bg-[#243632] text-[#faf0d4]'
                  : 'border-[#e3edf0]/18 bg-[#101e1d] text-[#b4c4c7] hover:bg-[#182b29]'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              修月成就 ({unlockedBadgeCount}/{achievements.length})
            </button>
          </div>

          {activeTab === 'cards' ? (
            <>
              {/* Overall progress bar */}
              <div className="w-full max-w-md h-1.5 rounded-full bg-[#172826] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#e8c98a] transition-all duration-300"
                  style={{ width: `${totalPct}%` }}
                />
              </div>

              {/* Era overview cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 w-full max-w-3xl pt-1">
                {eraStats.map(({ era: key, label, Icon, done, total, pct }) => {
                  const active = era === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEra(active ? '全部' : key)}
                      className={`flex flex-col gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#f0d8a8]/65 bg-[#1e302c]'
                          : 'border-[#e3edf0]/15 bg-[#11201f]/90 hover:bg-[#182c2a]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-xs tracking-wider text-[#e9f0f2] whitespace-nowrap">
                          <Icon
                            className={`h-3.5 w-3.5 ${active ? 'text-[#f3dfb0]' : 'text-[#9cb1b4]'}`}
                          />
                          {label}
                        </span>
                        <span className="text-[11px] font-medium text-[#e8c98a] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#091312] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#e8c98a]/85 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-[#8ea2a5] tabular-nums">
                        {done} / {total} 關
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                {ERA_FILTERS.map((f) => {
                  const active = era === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setEra(f)}
                      className={`px-3 py-1 rounded border text-xs tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#f0d8a8]/60 bg-[#253632] text-[#faf0d4]'
                          : 'border-[#e3edf0]/18 bg-transparent text-[#b8c8cb] hover:bg-[#162725]'
                      }`}
                    >
                      {f}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    onSelectEpisode('prologue');
                    onClose();
                  }}
                  className="px-3 py-1 rounded border border-[#f0d8a8]/40 bg-[#1c2b28] hover:bg-[#273c38] text-xs tracking-wider text-[#f3dfb0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  重溫序章：空椅子
                </button>
              </div>
            </>
          ) : (
            <div className="w-full max-w-md h-1.5 rounded-full bg-[#172826] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#e8c98a] transition-all duration-300"
                style={{ width: `${badgePct}%` }}
              />
            </div>
          )}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto ink-scroll p-5">
          {activeTab === 'cards' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {filtered.map((ep) => {
                const isDone = completedSet.has(ep.ep);
                const isRed = ep.suit === '♥' || ep.suit === '♦';
                return (
                  <button
                    key={ep.ep}
                    type="button"
                    onClick={() => {
                      onSelectEpisode(ep.ep);
                      onClose();
                    }}
                    className={`group flex flex-col justify-between rounded-lg border p-3 text-left transition-colors cursor-pointer min-h-[112px] ${
                      isDone
                        ? 'border-[#e8c98a]/55 bg-[#f2ecdd] text-[#1a2221] hover:bg-[#faf5e8]'
                        : 'border-[#e3edf0]/18 bg-[#12201f] text-[#e4eef0] hover:bg-[#1b2e2c]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span
                        className={`text-sm font-medium ${
                          isDone
                            ? isRed
                              ? 'text-[#a12a2a]'
                              : 'text-[#1c2524]'
                            : isRed
                              ? 'text-[#e58b8b]'
                              : 'text-[#dce8ea]'
                        }`}
                      >
                        {ep.suit}
                        {ep.rank}
                      </span>
                      <span
                        className={`text-[11px] shrink-0 ${
                          isDone ? 'text-[#5b615d]' : 'text-[#8ea1a4]'
                        }`}
                      >
                        #{ep.ep}
                      </span>
                    </div>

                    <div className="my-1.5">
                      <div className="text-[13px] leading-snug font-medium line-clamp-2">
                        {ep.title}
                      </div>
                    </div>

                    <div
                      className={`flex items-center justify-between text-[11px] ${
                        isDone ? 'text-[#626862]' : 'text-[#8ea1a4]'
                      }`}
                    >
                      <span>{ep.craft}</span>
                      <span>{isDone ? '已到' : ep.era}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-6 max-w-4xl mx-auto">
              {/* Seven Moon Treasures Shelf */}
              <div className="rounded-xl border border-[#e3edf0]/15 bg-[#101e1d] px-4 py-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs tracking-[0.22em] text-[#f0dfb8]">
                    補月七寶收集
                  </span>
                  <span className="text-xs text-[#9cb0b3] tabular-nums">
                    {treasures.filter((t) => t.collected).length} / {treasures.length}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {treasures.map((tr) => (
                    <div
                      key={tr.ep}
                      className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-center ${
                        tr.collected
                          ? 'border-[#e8c98a]/60 bg-[#23322c] text-[#f7ebd0]'
                          : 'border-[#e3edf0]/12 bg-[#0b1514] text-[#6d8083]'
                      }`}
                    >
                      <Gem
                        className={`h-4 w-4 ${
                          tr.collected ? 'text-[#f2d394]' : 'text-[#4c5e61]'
                        }`}
                      />
                      <span className="text-xs tracking-wider">{tr.name}</span>
                      <span className="text-[10px] opacity-80">#{tr.ep}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Categorized Achievement Badges */}
              {ACHIEVEMENT_GROUPS.map((cat) => {
                const groupItems = achievements.filter((a) => a.category === cat);
                const groupDone = groupItems.filter((a) => a.unlocked).length;
                return (
                  <div key={cat}>
                    <div className="flex items-center justify-between mb-3 px-0.5">
                      <h3 className="text-xs tracking-[0.24em] text-[#e8d6b0]">
                        {cat}徽章
                      </h3>
                      <span className="text-[11px] text-[#8ea2a5] tabular-nums">
                        {groupDone} / {groupItems.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {groupItems.map((badge) => {
                        const Icon = BADGE_ICONS[badge.icon];
                        return (
                          <div
                            key={badge.id}
                            className={`flex items-start gap-3.5 rounded-lg border p-4 transition-colors ${
                              badge.unlocked
                                ? 'border-[#e8c98a]/55 bg-[#1b2926] text-[#f3ece0]'
                                : 'border-[#e3edf0]/14 bg-[#0f1a19] text-[#889b9e]'
                            }`}
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                                badge.unlocked
                                  ? 'border-[#f0d8a8]/65 bg-[#2c3c36] text-[#f6e2b3]'
                                  : 'border-[#e3edf0]/16 bg-[#0a1312] text-[#5c7073]'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-sm tracking-wider ${
                                    badge.unlocked ? 'text-[#f8efd9]' : 'text-[#9bb0b3]'
                                  }`}
                                >
                                  {badge.title}
                                </span>
                                <span
                                  className={`text-[10px] shrink-0 ${
                                    badge.unlocked ? 'text-[#e8c98a]' : 'text-[#6c7f82]'
                                  }`}
                                >
                                  {badge.unlocked ? '已獲得' : '未解鎖'}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed opacity-85">
                                {badge.unlocked ? badge.poem : badge.condition}
                              </p>
                              {badge.unlocked && (
                                <p className="mt-1 text-[10px] text-[#9cb0b3]">
                                  {badge.condition}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
