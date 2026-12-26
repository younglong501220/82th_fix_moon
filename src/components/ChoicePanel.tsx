import React, { useEffect, useState } from 'react';
import type { ActiveChoiceState } from '../game/types';

interface ChoicePanelProps {
  choice: ActiveChoiceState | null;
}

const MELODY_NOTES: { label: string; freq: number }[] = [
  { label: '宮', freq: 523.25 },
  { label: '商', freq: 587.33 },
  { label: '角', freq: 659.25 },
  { label: '徵', freq: 783.99 },
];

export const ChoicePanel: React.FC<ChoicePanelProps> = ({ choice }) => {
  const [textVal, setTextVal] = useState('');
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [shakeSeq, setShakeSeq] = useState(0);

  useEffect(() => {
    if (!choice) {
      setTextVal('');
      setShakeKey(null);
      return;
    }
    if (choice.kind === 'write_palm') {
      setTextVal(choice.defaultNote ?? '');
    } else {
      setTextVal('');
    }
    setShakeKey(null);
  }, [choice?.id, choice?.kind]);

  if (!choice) return null;

  const triggerShake = (key: string) => {
    setShakeKey(key);
    setShakeSeq((n) => n + 1);
  };

  const baseCard =
    'pointer-events-auto max-w-lg w-[calc(100vw-2rem)] rounded-lg border border-[#dce8ec]/20 bg-[#0b1615]/94 px-6 py-5 shadow-2xl text-[#edf3f5]';
  const btnPrimary =
    'px-4 py-2 rounded border border-[#f0d8a8]/45 bg-[#23322f]/90 hover:bg-[#2d423e] text-[#f5e7c4] text-sm tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0';
  const btnGhost =
    'px-4 py-2 rounded border border-[#dce8ec]/25 bg-[#11201f]/85 hover:bg-[#1b302e] text-[#e6eef0] text-sm tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0';
  const btnDisabled =
    'px-4 py-2 rounded border border-[#dce8ec]/15 bg-[#141c1c]/70 text-[#8e9ea1] text-sm tracking-wider cursor-not-allowed whitespace-nowrap shrink-0';

  if (choice.kind === 'continue') {
    return (
      <div className="fixed inset-x-0 bottom-28 z-30 flex justify-center pointer-events-none px-4">
        <div className="pointer-events-auto flex flex-col items-center gap-3 max-w-lg text-center">
          {choice.prompt && (
            <div className="rounded-lg border border-[#dce8ec]/20 bg-[#0b1615]/94 px-5 py-3 text-sm leading-relaxed text-[#e6eef0] whitespace-pre-line">
              {choice.prompt}
            </div>
          )}
          <button
            type="button"
            onClick={() => choice.onAction?.()}
            className={btnPrimary}
          >
            {choice.actionLabel || '繼續'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-28 z-30 flex justify-center pointer-events-none px-4">
      <div className={baseCard}>
        {choice.prompt && (
          <p className="text-[15px] leading-relaxed text-[#eef3f5] whitespace-pre-line mb-4 text-center">
            {choice.prompt}
          </p>
        )}

        {choice.extraSummary && (
          <p className="text-xs leading-relaxed text-[#b9c9cc] mb-4 text-center">
            {choice.extraSummary}
          </p>
        )}

        {choice.kind === 'choice' && choice.options && (
          <div className="flex flex-wrap justify-center gap-2.5">
            {choice.options.map((opt, idx) => {
              const k = `opt-${idx}`;
              const isShaking = shakeKey === k;
              return (
                <button
                  key={`${k}-${isShaking ? shakeSeq : 0}`}
                  type="button"
                  onClick={() => {
                    if (opt.unclickable || opt.retry) triggerShake(k);
                    choice.onAction?.(String(idx));
                  }}
                  className={`${opt.unclickable ? btnDisabled : btnGhost} ${
                    isShaking ? 'animate-gentle-shake' : ''
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {choice.kind === 'prologue_moon_choice' && choice.options && (
          <div className="flex flex-wrap justify-center gap-3">
            {choice.options.map((opt, idx) => {
              const k = `moon-${idx}`;
              const isShaking = shakeKey === k;
              return (
                <button
                  key={`${k}-${isShaking ? shakeSeq : 0}`}
                  type="button"
                  onClick={() => {
                    triggerShake(k);
                    choice.onAction?.(String(idx));
                  }}
                  className={`${btnDisabled} ${isShaking ? 'animate-gentle-shake' : ''}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {choice.kind === 'ep1_secrets' && choice.secrets && (
          <div className="flex flex-col gap-2">
            {choice.secrets.map((sec, idx) => (
              <button
                key={idx}
                type="button"
                disabled={sec.spoken}
                onClick={() => choice.onAction?.(String(idx))}
                className={sec.spoken ? btnDisabled : `${btnGhost} text-left`}
              >
                {sec.spoken ? `（已說出口）${sec.line}` : sec.line}
              </button>
            ))}
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => choice.onAction?.('hold')}
                className="px-4 py-1.5 rounded border border-[#dce8ec]/15 bg-transparent hover:bg-[#162624] text-[#b4c4c7] text-xs tracking-wider cursor-pointer whitespace-nowrap shrink-0"
              >
                不說了
              </button>
            </div>
          </div>
        )}

        {choice.kind === 'ep1_cliff' && (
          <div className="flex flex-wrap justify-center gap-3">
            <button
              key={`grab-${shakeKey === 'grab' ? shakeSeq : 0}`}
              type="button"
              onClick={() => {
                triggerShake('grab');
                choice.onAction?.('grab');
              }}
              className={`${btnGhost} ${shakeKey === 'grab' ? 'animate-gentle-shake' : ''}`}
            >
              抓緊最後一線
            </button>
            <button
              type="button"
              onClick={() => choice.onAction?.('letgo')}
              className={btnPrimary}
            >
              放開手
            </button>
          </div>
        )}

        {choice.kind === 'ep1_question' && choice.options && (
          <div className="relative pt-1 pb-6">
            <div className="flex flex-wrap justify-center gap-2.5">
              {choice.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => choice.onAction?.(String(idx))}
                  className={btnGhost}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              key={`corner-sleep-${shakeKey === 'sleep' ? shakeSeq : 0}`}
              type="button"
              onClick={() => {
                triggerShake('sleep');
                choice.onAction?.('sleep');
              }}
              className={`absolute right-0 bottom-0 text-xs text-[#6f7e80] hover:text-[#869799] cursor-not-allowed px-1.5 py-0.5 ${
                shakeKey === 'sleep' ? 'animate-gentle-shake' : ''
              }`}
            >
              睡
            </button>
          </div>
        )}

        {choice.kind === 'compose_melody' && (
          <div className="flex flex-col items-center gap-3">
            <div className="flex gap-2">
              {[0, 1, 2, 3].map((slot) => (
                <span
                  key={slot}
                  className={`h-2 w-8 rounded-full border border-[#f0d8a8]/35 ${
                    (choice.composedCount ?? 0) > slot ? 'bg-[#f0d8a8]/80' : 'bg-transparent'
                  }`}
                />
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              {MELODY_NOTES.map((note) => (
                <button
                  key={note.label}
                  type="button"
                  onClick={() => choice.onAction?.(String(note.freq))}
                  className={btnPrimary}
                >
                  {note.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {choice.kind === 'write_palm' && (
          <div className="flex flex-col gap-3">
            <input
              type="text"
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              placeholder="寫在左手手心的字……"
              className="w-full rounded border border-[#dce8ec]/25 bg-[#071110] px-3 py-2 text-sm text-[#f0f4f5] placeholder-[#7f9396] focus:outline-none focus:border-[#f0d8a8]/60"
            />
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => choice.onAction?.(textVal)}
                className={btnPrimary}
              >
                寫在手心
              </button>
            </div>
          </div>
        )}

        {choice.kind === 'toggle_lights' && (
          <div className="flex flex-col items-center gap-2.5">
            <span className="text-xs text-[#b9c9cc]">
              還剩 {choice.lightsLeft ?? 0} 盞需要調暗
            </span>
            <button
              type="button"
              onClick={() => choice.onAction?.()}
              className={btnPrimary}
            >
              關暗一盞燈
            </button>
          </div>
        )}

        {choice.kind === 'wish_input' && (
          <div className="flex flex-col gap-3">
            <input
              type="text"
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              placeholder="寫下你最想留住的一個小願望……"
              className="w-full rounded border border-[#dce8ec]/25 bg-[#071110] px-3 py-2 text-sm text-[#f0f4f5] placeholder-[#7f9396] focus:outline-none focus:border-[#f0d8a8]/60"
            />
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => choice.onAction?.(textVal)}
                className={btnPrimary}
              >
                折進燈裡
              </button>
            </div>
          </div>
        )}

        {choice.kind === 'help_call' && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => choice.onAction?.()}
              className={btnPrimary}
            >
              朝遠方大喊「幫我！」
            </button>
          </div>
        )}

        {choice.kind === 'ending_sleep' && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => choice.onAction?.()}
              className="px-8 py-2.5 rounded border border-[#f0d8a8]/60 bg-[#253632] hover:bg-[#314742] text-[#faf0d4] text-base tracking-[0.4em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              睡
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
