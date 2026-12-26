import React, { useEffect, useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { RANK_PROMPTS } from '../game/episodesData';
import type { CampfireState, SettlementState, ShadowCounts } from '../game/types';

/* ================= 左手手心筆記 ================= */
interface PalmNoteModalProps {
  open: boolean;
  value: string;
  onChange: (val: string) => void;
  onClose: () => void;
}

export const PalmNoteModal: React.FC<PalmNoteModalProps> = ({
  open,
  value,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a0a]/82 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#e3edf0]/22 bg-[#121f1e] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base tracking-[0.2em] text-[#f3e6c8]">左手手心筆記</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉手心筆記"
            className="rounded border border-[#e3edf0]/20 p-1 text-[#b8c8cb] hover:bg-[#1d302e] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-[#9cb0b3] mb-3">
          容易忘記的事，寫在手心上。隨時按 Tab 打開來看。
        </p>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={6}
          placeholder="（手心還是空的）"
          className="w-full rounded-lg border border-[#e3edf0]/20 bg-[#081211] p-3 text-sm leading-relaxed text-[#edf3f5] placeholder-[#6e8285] focus:outline-none focus:border-[#f0d8a8]/55 resize-none ink-scroll"
        />
      </div>
    </div>
  );
};

/* ================= 影子帳本 ================= */
interface LedgerModalProps {
  open: boolean;
  shadows: ShadowCounts;
  ledgerClosedForever: boolean;
  onExportSave: () => string;
  onImportSave: (jsonText: string) => { ok: boolean; message: string };
  onClose: () => void;
}

const CHAR_ROWS: { key: keyof ShadowCounts; name: string; craft: string }[] = [
  { key: 'aque', name: '阿缺', craft: '♣ 借' },
  { key: 'shengui', name: '沈規', craft: '♥ 照' },
  { key: 'yanniang', name: '鹽娘', craft: '♦ 凝' },
  { key: 'mosheng', name: '墨生', craft: '♠ 藏' },
];

export const LedgerModal: React.FC<LedgerModalProps> = ({
  open,
  shadows,
  ledgerClosedForever,
  onExportSave,
  onImportSave,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) setBackupMsg(null);
  }, [open]);

  if (!open) return null;

  const handleExport = () => {
    try {
      const json = onExportSave();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `moon82k-save-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupMsg({ ok: true, text: '已匯出修月紀錄備份檔。' });
    } catch {
      setBackupMsg({ ok: false, text: '匯出失敗，請稍後再試。' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setBackupMsg({ ok: false, text: '檔案過大，請選擇正確的 JSON 存檔。' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportSave(text);
      setBackupMsg({ ok: result.ok, text: result.message });
    };
    reader.onerror = () => {
      setBackupMsg({ ok: false, text: '讀取檔案失敗，請再試一次。' });
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a0a]/84 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#e0cda4]/30 bg-[#171816] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base tracking-[0.22em] text-[#f3e6c8]">修月影子帳本</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="合上帳本"
            className="rounded border border-[#e0cda4]/25 p-1 text-[#c9c3b4] hover:bg-[#272924] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {ledgerClosedForever ? (
          <p className="text-sm leading-relaxed text-[#cfc8b6] py-5 text-center">
            帳本已經被第 49 關的石頭壓住，合上了。
          </p>
        ) : (
          <div className="flex flex-col gap-3.5">
            {CHAR_ROWS.map((row) => {
              const remain = shadows[row.key];
              return (
                <div
                  key={row.key}
                  className="flex items-center justify-between rounded-lg border border-[#e0cda4]/15 bg-[#0f1110] px-4 py-3"
                >
                  <div>
                    <div className="text-sm text-[#f2ece0]">{row.name}</div>
                    <div className="text-xs text-[#9e9b90]">{row.craft}</div>
                  </div>
                  <div className="flex items-center gap-1.5" aria-label={`剩餘 ${remain} 層影子`}>
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-3 w-3 rounded-full border ${
                          idx < remain
                            ? 'border-[#e8d7ae]/65 bg-[#e8d7ae]/80'
                            : 'border-[#5a5852] bg-transparent'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
            <p className="text-xs leading-relaxed text-[#a8a293] text-center pt-1">
              第 25 關以前皆由沈規代簽；補月或施展手藝會少一層影子，營火睡覺可長回一層。
            </p>
          </div>
        )}

        {/* 跨裝置存檔備份 */}
        <div className="mt-5 pt-4 border-t border-[#e0cda4]/18">
          <div className="text-xs tracking-[0.18em] text-[#c7beab] mb-3 text-center">
            修月紀錄備份（JSON）
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#e0cda4]/40 bg-[#252721] hover:bg-[#31342c] text-xs tracking-wider text-[#f3e6c8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              匯出存檔
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#e0cda4]/28 bg-[#121412] hover:bg-[#20231e] text-xs tracking-wider text-[#dfd8c7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              匯入存檔
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
          {backupMsg && (
            <p
              className={`mt-2.5 text-xs text-center ${
                backupMsg.ok ? 'text-[#d9e5bf]' : 'text-[#e5a88b]'
              }`}
            >
              {backupMsg.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

/* ================= 簽到單與翻牌結算 ================= */
interface SettlementModalProps {
  settlement: SettlementState;
  onToCampfire: () => void;
  onOpenCardBox: () => void;
}

export const SettlementModal: React.FC<SettlementModalProps> = ({
  settlement,
  onToCampfire,
  onOpenCardBox,
}) => {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!settlement.open) {
      setFlipped(false);
      return;
    }
    const id = window.setTimeout(() => setFlipped(true), 240);
    return () => window.clearTimeout(id);
  }, [settlement.open, settlement.epData?.ep]);

  if (!settlement.open || !settlement.epData) return null;
  const ep = settlement.epData;
  const isRed = ep.suit === '♥' || ep.suit === '♦';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a0a]/88 p-4">
      <div className="flex flex-col sm:flex-row items-center gap-7 rounded-xl border border-[#e3edf0]/18 bg-[#0e1b1a] p-7 shadow-2xl max-w-2xl w-full justify-center">
        {/* 3D Flip Card */}
        <div className="flip-card-stage w-[156px] h-[222px] shrink-0">
          <div className={`flip-card-inner relative w-full h-full ${flipped ? 'flipped' : ''}`}>
            <div className="flip-face absolute inset-0 rounded-xl border border-[#e8cfa0]/40 bg-[#182927] flex flex-col items-center justify-center gap-2 text-[#f0d8a8]">
              <svg width="36" height="36" viewBox="0 0 42 42" aria-hidden="true">
                <circle cx="21" cy="21" r="14" fill="#f3ecd4" />
                <circle cx="29" cy="14.5" r="5" fill="#182927" />
              </svg>
              <span className="text-xs tracking-[0.26em]">八萬二千戶</span>
            </div>
            <div className="flip-face flip-front absolute inset-0 rounded-xl border border-[#d6c298] bg-[#f5efe0] p-4 flex flex-col justify-between text-[#1c2322] shadow-lg">
              <div className={`text-lg font-medium ${isRed ? 'text-[#a12a2a]' : 'text-[#1b2423]'}`}>
                {ep.suit}
                {ep.rank}
              </div>
              <div className="text-center">
                <div className="text-xs text-[#696860] mb-1">第 {ep.ep} 關</div>
                <div className="text-base font-medium leading-snug">{ep.title}</div>
                <div className="text-xs text-[#5d615c] mt-2">{ep.craft}</div>
              </div>
              <div className="text-[11px] text-right text-[#6b6a61]">{ep.era}</div>
            </div>
          </div>
        </div>

        {/* Sign-in slip */}
        <div className="flex flex-col items-center sm:items-start gap-4 flex-1 max-w-xs">
          <div className="w-full rounded border border-[#d6c59f]/65 bg-[#f2ead6] px-5 py-4 text-[#23201b] shadow">
            <div className="text-center text-sm tracking-[0.35em] border-b border-[#23201b]/20 pb-2 mb-3">
              簽到單
            </div>
            <div className="text-sm leading-loose tracking-wider">
              <div>第 {ep.ep} 關　{ep.title}</div>
              <div className="mt-1 font-medium">
                今晚上工：阿缺　到
                {settlement.isSelfSign && (
                  <span className="text-xs text-[#6e5b3f] ml-1">（親簽）</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center sm:justify-start gap-2.5 w-full">
            <button
              type="button"
              onClick={onToCampfire}
              className="px-4 py-2 rounded border border-[#f0d8a8]/55 bg-[#233632] hover:bg-[#2f4742] text-[#faf0d4] text-sm tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              前往營火／下一關
            </button>
            <button
              type="button"
              onClick={onOpenCardBox}
              className="px-4 py-2 rounded border border-[#e3edf0]/25 bg-[#122220] hover:bg-[#1c322f] text-[#e3ecef] text-sm tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              收進牌盒
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= 營火休息與空白問句方塊 ================= */
interface CampfireModalProps {
  campfire: CampfireState;
  completed: number[];
  rankAnswers: Record<string, string>;
  onAnswerRank: (rank: string, answer: string) => void;
  onSleep: () => void;
  onErrand: () => void;
}

export const CampfireModal: React.FC<CampfireModalProps> = ({
  campfire,
  completed,
  rankAnswers,
  onAnswerRank,
  onSleep,
  onErrand,
}) => {
  if (!campfire.open || !campfire.epData) return null;
  const ep = campfire.epData;

  const sameRankEps = ep.ep <= 52 ? completed.filter((n) => n <= 52) : [];
  const allFourDone =
    ep.ep <= 52 &&
    ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].includes(ep.rank) &&
    (() => {
      const startRankIdx = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(ep.rank);
      if (startRankIdx < 0) return false;
      const base = startRankIdx * 4 + 1;
      return [base, base + 1, base + 2, base + 3].every((id) => sameRankEps.includes(id));
    })();

  const showRankQuestion =
    allFourDone && !rankAnswers[ep.rank] && Boolean(RANK_PROMPTS[ep.rank]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a0a]/88 p-4">
      <div className="w-full max-w-md rounded-xl border border-[#e3b97a]/30 bg-[#141714] p-6 shadow-2xl text-center">
        {showRankQuestion ? (
          <>
            <p className="text-xs tracking-[0.25em] text-[#c7aa76] mb-2">
              集齊四張「{ep.rank}」
            </p>
            <h3 className="text-lg tracking-wider text-[#f5eedc] mb-5">
              月亮為什麼要缺？
            </h3>
            <div className="flex flex-col gap-2.5">
              {RANK_PROMPTS[ep.rank].map((ans) => (
                <button
                  key={ans}
                  type="button"
                  onClick={() => onAnswerRank(ep.rank, ans)}
                  className="px-4 py-2.5 rounded border border-[#e3b97a]/30 bg-[#1e231e] hover:bg-[#2a3029] text-sm text-[#f1e8d2] tracking-wider cursor-pointer"
                >
                  {ans}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="text-xs tracking-[0.25em] text-[#d6ac69] mb-2">夜裡的營火</p>
            <h3 className="text-lg tracking-wider text-[#f5eedc] mb-3">
              先停一下，天亮前還有時間
            </h3>
            <p className="text-xs leading-relaxed text-[#a8a99e] mb-6">
              你可以靠著石頭睡到下個月，讓大家的影子長回一層；或是起身替路人做件小事。
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onSleep}
                className="px-4 py-2.5 rounded border border-[#f0d8a8]/55 bg-[#293026] hover:bg-[#364032] text-sm text-[#faf0d4] tracking-wider cursor-pointer"
              >
                睡到下個月（影子長回一層）
              </button>
              <button
                type="button"
                onClick={onErrand}
                className="px-4 py-2.5 rounded border border-[#e3edf0]/22 bg-[#161e1b] hover:bg-[#212c28] text-sm text-[#dbe6e8] tracking-wider cursor-pointer"
              >
                拿斧鑿替路人做小事（前往下一關）
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
