/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react';
import { CardBoxModal } from './components/CardBoxModal';
import { ChoicePanel } from './components/ChoicePanel';
import {
  CampfireModal,
  LedgerModal,
  PalmNoteModal,
  SettlementModal,
} from './components/Modals';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/GameEngine';
import type { CraftType, HudSnapshot } from './game/types';

const CRAFT_SYMBOL: Record<CraftType, string> = {
  借: '♣ 借',
  照: '♥ 照',
  凝: '♦ 凝',
  藏: '♠ 藏',
  四工: '四工',
  眾人: '眾人',
};

const INITIAL_SNAPSHOT: HudSnapshot = {
  started: false,
  banner: '序章・空椅子',
  activeCraft: '借',
  craftVisible: false,
  showLedgerBtn: false,
  showFeifeiBtn: false,
  showHelpBtn: false,
  subtitle: { visible: false, speaker: '', text: '' },
  speechBubble: { visible: false, speaker: '', text: '' },
  charCard: { visible: false, name: '', desc: '' },
  interactPrompt: '',
  focus: { active: false, progress: 0, ready: false },
  choice: null,
  settlement: { open: false, epData: null, isSelfSign: false },
  campfire: { open: false, epData: null, onNext: null },
  completed: [],
  shadows: { aque: 9, shengui: 5, yanniang: 7, mosheng: 7 },
  palmNote: '',
  placedTea10: false,
  rankAnswers: {},
  ledgerClosedForever: false,
  muted: false,
  webglError: null,
};

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_SNAPSHOT);
  const [palmOpen, setPalmOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [cardBoxOpen, setCardBoxOpen] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, (nextSnap) => {
      setSnap(nextSnap);
    });
    engine.setOnTogglePalm(() => {
      setPalmOpen((prev) => !prev);
    });
    if (bubbleRef.current) {
      engine.setBubbleElement(bubbleRef.current);
    }
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setBubbleElement(bubbleRef.current);
  }, [snap.started]);

  const anyModalOpen =
    palmOpen || ledgerOpen || cardBoxOpen || snap.settlement.open || snap.campfire.open;

  const focusDashOffset = RING_CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, snap.focus.progress)));

  const btnHud =
    'px-3 py-1.5 rounded border border-[#dce8ec]/22 bg-[#0b1615]/84 hover:bg-[#162725] text-[#e5eff1] text-xs tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#071110] text-[#eef3f5] font-serif">
      {/* Isolated WebGL mount container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Title / Audio unlock scrim */}
      {!snap.started && (
        <div
          id="audio-unlock-overlay"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#060f0e]/68 px-6 text-center"
        >
          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            aria-label={snap.muted ? '開啟音效' : '關閉音效'}
            className="absolute top-4 right-4 flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#dce8ec]/24 bg-[#0d1918]/86 hover:bg-[#182a28] text-[#dce8ea] text-xs tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            {snap.muted ? '靜音' : '音效'}
          </button>

          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="mb-6 shrink-0"
          >
            <circle cx="32" cy="32" r="24" fill="#f3ecd4" />
            <circle cx="44" cy="21" r="9" fill="#091513" />
          </svg>

          <h1 className="text-4xl sm:text-5xl tracking-[0.34em] text-[#f6f0e1] font-normal">
            八萬二千戶
          </h1>
          <p className="mt-4 max-w-md text-sm leading-loose tracking-[0.12em] text-[#c7d4d6]">
            一個想讓月亮永遠圓的年輕人，最後學會讓月亮缺。
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="px-7 py-2.5 rounded border border-[#f0d8a8]/60 bg-[#1e2f2c]/92 hover:bg-[#2a403c] text-[#faf0d4] text-sm tracking-[0.24em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              推開門・開始修月
            </button>
            <button
              type="button"
              onClick={() => {
                engineRef.current?.startGame();
                setCardBoxOpen(true);
              }}
              className="px-5 py-2.5 rounded border border-[#dce8ec]/25 bg-[#0d1918]/86 hover:bg-[#182a28] text-[#dbe7e9] text-sm tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              打開牌盒（54 關）
            </button>
          </div>
          <p className="mt-6 text-[11px] tracking-widest text-[#8ea1a4]">
            點擊進入並啟用即時月夜音效 · 支援鍵盤滑鼠與觸控操作
          </p>
        </div>
      )}

      {/* WebGL context lost message */}
      {snap.webglError && (
        <div className="fixed inset-x-0 top-16 z-50 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto rounded border border-[#e5a88b]/45 bg-[#241612]/95 px-4 py-2 text-xs text-[#f6dfd3]">
            {snap.webglError}
          </div>
        </div>
      )}

      {/* 存思 focus vignette & radial ring */}
      {snap.started && snap.focus.active && (
        <div className="fixed inset-0 z-20 pointer-events-none flex items-center justify-center">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 22%, rgba(3, 8, 8, 0.72) 100%)',
            }}
          />
          <div className="relative flex flex-col items-center">
            <svg width="136" height="136" viewBox="0 0 136 136" aria-hidden="true">
              <circle
                cx="68"
                cy="68"
                r={RING_RADIUS}
                fill="none"
                stroke="rgba(226, 240, 245, 0.2)"
                strokeWidth="2.5"
              />
              <circle
                cx="68"
                cy="68"
                r={RING_RADIUS}
                fill="none"
                stroke={snap.focus.ready ? '#f5dca4' : '#cbdce0'}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={focusDashOffset}
                transform="rotate(-90 68 68)"
              />
            </svg>
            <span className="mt-2 text-xs tracking-[0.22em] text-[#f5ecd7]">
              {snap.focus.ready ? '放開施展' : '靜心存思…'}
            </span>
          </div>
        </div>
      )}

      {/* Minimal HUD */}
      {snap.started && (
        <>
          {/* Top-left tools */}
          <div className="fixed top-4 left-4 z-30 flex flex-wrap items-center gap-2 max-w-[55vw]">
            <button
              type="button"
              onClick={() => setPalmOpen((p) => !p)}
              className={btnHud}
            >
              手心 (Tab)
            </button>

            {snap.showLedgerBtn && (
              <button
                type="button"
                onClick={() => setLedgerOpen((p) => !p)}
                className={btnHud}
              >
                帳本
              </button>
            )}

            {snap.showFeifeiBtn && (
              <button
                type="button"
                onClick={() => engineRef.current?.useFeifeiSniff()}
                className={btnHud}
              >
                朏朏聞光
              </button>
            )}

            {snap.showHelpBtn && (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerHelpMe()}
                className={btnHud}
              >
                幫我
              </button>
            )}

            {snap.craftVisible && (
              <span className="px-3 py-1.5 rounded border border-[#f0d8a8]/45 bg-[#192825]/88 text-[#f5e6c4] text-xs tracking-[0.18em] whitespace-nowrap shrink-0">
                手藝：{CRAFT_SYMBOL[snap.activeCraft]}
              </span>
            )}
          </div>

          {/* Top-right episode banner, audio toggle & card box */}
          <div className="fixed top-4 right-4 z-30 flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block px-2.5 py-1.5 text-xs tracking-[0.14em] text-[#dce8ea] bg-[#0a1414]/78 rounded border border-[#dce8ec]/15 whitespace-nowrap shrink-0">
                {snap.banner}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={snap.muted ? '開啟音效' : '關閉音效'}
                title={snap.muted ? '開啟環境風聲與音樂' : '關閉環境風聲與音樂'}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  snap.muted
                    ? 'border-[#dce8ec]/18 bg-[#0b1514]/82 text-[#91a5a8] hover:bg-[#142321]'
                    : 'border-[#dce8ec]/24 bg-[#0b1615]/86 text-[#e5eff1] hover:bg-[#162725]'
                }`}
              >
                {snap.muted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{snap.muted ? '靜音' : '音效'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCardBoxOpen(true)}
                className="px-3 py-1.5 rounded border border-[#f0d8a8]/40 bg-[#142321]/88 hover:bg-[#1e3330] text-[#f5e8c7] text-xs tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                牌盒選單 (54關)
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.zoomCamera(-1.6)}
                aria-label="拉近視角"
                title="拉近視角"
                className="rounded border border-[#dce8ec]/20 bg-[#0b1615]/82 hover:bg-[#162725] p-1 text-[#dce8ea] cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.zoomCamera(1.6)}
                aria-label="拉遠視角"
                title="拉遠視角"
                className="rounded border border-[#dce8ec]/20 bg-[#0b1615]/82 hover:bg-[#162725] p-1 text-[#dce8ea] cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resetCamera()}
                aria-label="回正視角"
                title="回正視角"
                className="flex items-center gap-1 rounded border border-[#dce8ec]/20 bg-[#0b1615]/82 hover:bg-[#162725] px-2 py-1 text-[11px] text-[#dce8ea] cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>回正</span>
              </button>
            </div>
            <div className="hidden md:block text-[11px] tracking-wider text-[#9bb0b3]">
              WASD 移動 · 拖曳 360° 轉視角 · 滾輪縮放 · E 互動 · 長按存思
            </div>
          </div>

          {/* Character Card */}
          {snap.charCard.visible && (
            <div className="fixed top-20 left-4 z-30 pointer-events-none">
              <div className="rounded-lg border border-[#e3edf0]/22 bg-[#0b1615]/90 px-4 py-3 max-w-xs">
                <div className="text-sm tracking-[0.22em] text-[#f4e8ca]">
                  {snap.charCard.name}
                </div>
                <div className="mt-1 text-xs leading-relaxed text-[#c2d1d4]">
                  {snap.charCard.desc}
                </div>
              </div>
            </div>
          )}

          {/* World Interact Prompt */}
          {snap.interactPrompt && !snap.choice && !anyModalOpen && (
            <div className="fixed inset-x-0 bottom-32 z-20 flex justify-center pointer-events-none px-4">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="pointer-events-auto rounded border border-[#f0d8a8]/45 bg-[#0e1b1a]/90 px-4 py-1.5 text-xs tracking-[0.18em] text-[#f4e6c5] cursor-pointer whitespace-nowrap shrink-0"
              >
                {snap.interactPrompt}
              </button>
            </div>
          )}

          {/* Choices / Narrative Step Controls */}
          {!anyModalOpen && <ChoicePanel choice={snap.choice} />}

          {/* World-tracked Floating Speech Bubble above speaking character */}
          <div
            ref={bubbleRef}
            className="fixed left-0 top-0 z-25 pointer-events-none transition-opacity duration-200"
            style={{ opacity: 0, willChange: 'transform, opacity' }}
          >
            {snap.speechBubble.visible && (
              <div className="relative max-w-[260px] rounded-xl border border-[#f0d8a8]/50 bg-[#0d1918]/94 px-3.5 py-2 shadow-xl">
                <div className="text-[11px] tracking-[0.18em] text-[#ecd299] mb-0.5">
                  {snap.speechBubble.speaker}
                </div>
                <div className="text-xs sm:text-[13px] leading-relaxed text-[#f5f4ee]">
                  {snap.speechBubble.text}
                </div>
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 -bottom-1.5 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-r border-b border-[#f0d8a8]/50 bg-[#0d1918]/94"
                />
              </div>
            )}
          </div>

          {/* Poetic bottom subtitle bar (for narration & system guidance) */}
          {snap.subtitle.visible && (
            <div className="fixed inset-x-0 bottom-7 z-20 flex justify-center pointer-events-none px-4">
              <div className="max-w-2xl rounded-lg border border-[#dce8ec]/16 bg-[#071110]/86 px-6 py-2.5 text-center">
                {snap.subtitle.speaker && (
                  <span className="mr-2 text-xs tracking-[0.2em] text-[#e8cf97]">
                    {snap.subtitle.speaker}：
                  </span>
                )}
                <span className="text-sm sm:text-[15px] leading-relaxed tracking-wider text-[#f2f5f5]">
                  {snap.subtitle.text}
                </span>
              </div>
            </div>
          )}

          {/* Mobile Touch Controls */}
          <TouchControls
            visible={!anyModalOpen}
            onJoystick={(x, z) => engineRef.current?.setJoystick(x, z)}
            onInteract={() => engineRef.current?.triggerInteract()}
            onCraftDown={() => engineRef.current?.triggerCraftDown()}
            onCraftUp={() => engineRef.current?.triggerCraftUp()}
            onHelpHold={(h) => engineRef.current?.setHelpHold(h)}
          />
        </>
      )}

      {/* Modals */}
      <PalmNoteModal
        open={palmOpen}
        value={snap.palmNote}
        onChange={(v) => engineRef.current?.updatePalmNote(v)}
        onClose={() => setPalmOpen(false)}
      />

      <LedgerModal
        open={ledgerOpen}
        shadows={snap.shadows}
        ledgerClosedForever={snap.ledgerClosedForever}
        onExportSave={() => engineRef.current?.exportSaveJSON() ?? '{}'}
        onImportSave={(jsonText) =>
          engineRef.current?.importSaveJSON(jsonText) ?? { ok: false, message: '遊戲尚未啟動。' }
        }
        onClose={() => setLedgerOpen(false)}
      />

      <CardBoxModal
        open={cardBoxOpen}
        completed={snap.completed}
        placedTea10={snap.placedTea10}
        palmNote={snap.palmNote}
        rankAnswers={snap.rankAnswers}
        ledgerClosedForever={snap.ledgerClosedForever}
        onClose={() => setCardBoxOpen(false)}
        onSelectEpisode={(target) => {
          engineRef.current?.launch(target);
        }}
      />

      <SettlementModal
        settlement={snap.settlement}
        onToCampfire={() => {
          engineRef.current?.openCampfireFromSettlement(() => {
            setCardBoxOpen(true);
          });
        }}
        onOpenCardBox={() => {
          engineRef.current?.closeSettlement();
          setCardBoxOpen(true);
        }}
      />

      <CampfireModal
        campfire={snap.campfire}
        completed={snap.completed}
        rankAnswers={snap.rankAnswers}
        onAnswerRank={(rank, ans) => engineRef.current?.answerRankQuestion(rank, ans)}
        onSleep={() => engineRef.current?.campfireSleep()}
        onErrand={() => engineRef.current?.campfireErrandContinue()}
      />
    </div>
  );
}
