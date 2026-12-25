import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  Flame,
  RefreshCw,
  Timer as TimerIcon,
  Trash2,
} from 'lucide-react';
import {
  applyMoves,
  createSolvedCube,
  formatMoveSequenceDisplay,
  generateScramble,
} from '../cube/cubeLogic';
import type { CubeSize, Move } from '../cube/types';
import type { TimerRecord } from '../store/progress';
import { sound } from '../utils/sound';
import { CubeNet2D } from './CubeNet2D';

interface TimerModeProps {
  themeId: string;
  emojiEnabled: boolean;
  records: TimerRecord[];
  onSaveRecord: (record: TimerRecord) => void;
  onDeleteRecord: (id: string) => void;
}

type TimerPhase = 'idle' | 'holding' | 'ready' | 'running';

export function formatTimeMs(ms: number): string {
  const totalSeconds = ms / 1000;
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  const centis = Math.floor((ms % 1000) / 10);
  const sStr = secs.toString().padStart(mins > 0 ? 2 : 1, '0');
  const cStr = centis.toString().padStart(2, '0');
  return mins > 0 ? `${mins}:${sStr}.${cStr}` : `${sStr}.${cStr}s`;
}

export const TimerMode: React.FC<TimerModeProps> = ({
  themeId,
  emojiEnabled,
  records,
  onSaveRecord,
  onDeleteRecord,
}) => {
  const [size, setSize] = useState<CubeSize>(3);
  const [shortScramble, setShortScramble] = useState<boolean>(true);
  const [scrambleMoves, setScrambleMoves] = useState<Move[]>(() =>
    generateScramble(3, 8)
  );

  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const phaseRef = useRef<TimerPhase>('idle');
  phaseRef.current = phase;
  const startPerfRef = useRef<number>(0);
  const holdTimeoutRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const justStoppedRef = useRef<boolean>(false);

  const regenerateScramble = useCallback(
    (targetSize: CubeSize = size, isShort: boolean = shortScramble) => {
      const length = isShort ? (targetSize === 2 ? 5 : 8) : targetSize === 2 ? 9 : 16;
      setScrambleMoves(generateScramble(targetSize, length));
    },
    [shortScramble, size]
  );

  const scrambleDisplay = useMemo(
    () => formatMoveSequenceDisplay(scrambleMoves),
    [scrambleMoves]
  );

  const scrambledCubies = useMemo(
    () => applyMoves(createSolvedCube(size), scrambleMoves),
    [scrambleMoves, size]
  );

  const filteredRecords = useMemo(
    () => records.filter((r) => r.size === size),
    [records, size]
  );

  const bestMs = useMemo(() => {
    if (filteredRecords.length === 0) return null;
    return Math.min(...filteredRecords.map((r) => r.timeMs));
  }, [filteredRecords]);

  const ao5Ms = useMemo(() => {
    if (filteredRecords.length < 5) return null;
    const last5 = filteredRecords
      .slice(0, 5)
      .map((r) => r.timeMs)
      .sort((a, b) => a - b);
    // WCA Ao5 drops fastest & slowest
    return Math.round((last5[1] + last5[2] + last5[3]) / 3);
  }, [filteredRecords]);

  const stopTimer = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    const finalMs = Math.max(10, Math.round(performance.now() - startPerfRef.current));
    setElapsedMs(finalMs);
    setPhase('idle');
    justStoppedRef.current = true;
    sound.playTimerBeep(true);

    const isNewPB = bestMs === null || finalMs < bestMs;
    if (isNewPB) {
      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.6 },
      });
    }

    onSaveRecord({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timeMs: finalMs,
      size,
      scramble: scrambleDisplay.join(' '),
      createdAt: Date.now(),
    });
    regenerateScramble(size, shortScramble);
  }, [bestMs, onSaveRecord, regenerateScramble, scrambleDisplay, shortScramble, size]);

  const beginHold = useCallback(() => {
    if (phaseRef.current === 'running') {
      stopTimer();
      return;
    }
    if (phaseRef.current !== 'idle') return;
    justStoppedRef.current = false;
    setPhase('holding');

    if (holdTimeoutRef.current) window.clearTimeout(holdTimeoutRef.current);
    holdTimeoutRef.current = window.setTimeout(() => {
      if (phaseRef.current === 'holding') {
        setPhase('ready');
        sound.playTimerBeep(false);
      }
    }, 320);
  }, [stopTimer]);

  const releaseHold = useCallback(() => {
    if (holdTimeoutRef.current) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }

    if (justStoppedRef.current) {
      justStoppedRef.current = false;
      return;
    }

    if (phaseRef.current === 'ready') {
      startPerfRef.current = performance.now();
      setElapsedMs(0);
      setPhase('running');
      sound.playTimerBeep(true);

      const tick = () => {
        if (phaseRef.current !== 'running') return;
        setElapsedMs(Math.round(performance.now() - startPerfRef.current));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } else if (phaseRef.current === 'holding') {
      setPhase('idle');
    }
  }, []);

  // Spacebar support for speedcube timer!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        beginHold();
      } else if (phaseRef.current === 'running') {
        e.preventDefault();
        stopTimer();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        releaseHold();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (holdTimeoutRef.current) window.clearTimeout(holdTimeoutRef.current);
      cancelAnimationFrame(rafRef.current);
    };
  }, [beginHold, releaseHold, stopTimer]);

  const handleSizeSwitch = (newSize: CubeSize) => {
    if (phase !== 'idle') return;
    sound.playPop();
    setSize(newSize);
    regenerateScramble(newSize, shortScramble);
  };

  const handleLengthSwitch = (isShort: boolean) => {
    if (phase !== 'idle') return;
    sound.playPop();
    setShortScramble(isShort);
    regenerateScramble(size, isShort);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Scramble + Big Touch/Spacebar Timer Pad */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Scramble Box */}
        <div className="toy-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
                <button
                  type="button"
                  onClick={() => handleSizeSwitch(2)}
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer ${
                    size === 2 ? 'bg-sky-500 text-white' : 'text-slate-600'
                  }`}
                >
                  2×2
                </button>
                <button
                  type="button"
                  onClick={() => handleSizeSwitch(3)}
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer ${
                    size === 3 ? 'bg-violet-500 text-white' : 'text-slate-600'
                  }`}
                >
                  3×3
                </button>
              </div>

              <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
                <button
                  type="button"
                  onClick={() => handleLengthSwitch(true)}
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer ${
                    shortScramble
                      ? 'bg-amber-400 text-slate-900'
                      : 'text-slate-600'
                  }`}
                >
                  Xáo Ngắn (Bé Tập)
                </button>
                <button
                  type="button"
                  onClick={() => handleLengthSwitch(false)}
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer ${
                    !shortScramble
                      ? 'bg-emerald-500 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Xáo Chuẩn
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={phase !== 'idle'}
              onClick={() => {
                sound.playPop();
                regenerateScramble();
              }}
              className="toy-btn bg-sky-100 hover:bg-sky-200 text-sky-800 border-2 border-sky-200 rounded-2xl px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Đổi Mã Xáo
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-slate-50 border-2 border-slate-100 rounded-2xl p-4">
            <div className="flex-1 text-center md:text-left">
              <div className="text-xs font-extrabold text-slate-400 uppercase mb-1">
                Công thức xáo trộn cho cục Rubik thật của bé
              </div>
              <div className="flex flex-wrap justify-center md:justify-start gap-2">
                {scrambleDisplay.map((tok, i) => (
                  <span
                    key={`${tok}-${i}`}
                    className="px-2.5 py-1 rounded-xl bg-white border-2 border-slate-200 font-display font-bold text-lg text-slate-800 shadow-2xs"
                  >
                    {tok}
                  </span>
                ))}
              </div>
            </div>

            <div className="shrink-0 bg-white p-2.5 rounded-2xl border border-slate-200">
              <CubeNet2D
                cubies={scrambledCubies}
                size={size}
                compact
                themeId={themeId}
                emojiEnabled={emojiEnabled}
              />
            </div>
          </div>
        </div>

        {/* Giant Touch & Spacebar Timer Pad */}
        <div
          role="button"
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            beginHold();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            releaseHold();
          }}
          onPointerCancel={releaseHold}
          className={`rounded-3xl p-8 sm:p-12 border-4 select-none transition-all flex flex-col items-center justify-center gap-3 min-h-[260px] cursor-pointer shadow-lg ${
            phase === 'ready'
              ? 'bg-emerald-400 border-emerald-600 text-white scale-[1.01]'
              : phase === 'holding'
              ? 'bg-amber-300 border-amber-500 text-slate-900'
              : phase === 'running'
              ? 'bg-sky-500 border-sky-700 text-white'
              : 'bg-white border-sky-200 hover:border-sky-400 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide opacity-80">
            <TimerIcon className="w-5 h-5" />
            {phase === 'idle' && 'Nhấn giữ phím SPACE hoặc chạm giữ vào đây'}
            {phase === 'holding' && 'Giữ thêm chút nữa...'}
            {phase === 'ready' && 'SẴN SÀNG! THẢ RA ĐỂ BẮT ĐẦU! 🚀'}
            {phase === 'running' && 'ĐANG GIẢI... CHẠM HOẶC BẤM PHÍM ĐỂ DỪNG!'}
          </div>

          <div className="font-display font-bold text-6xl sm:text-8xl tracking-tight tabular-nums">
            {formatTimeMs(elapsedMs)}
          </div>

          {phase === 'idle' && (
            <p className="text-xs sm:text-sm font-bold text-slate-500 text-center max-w-md">
              Mẹo: Xáo cục Rubik thật theo công thức ở trên, đặt 2 tay lên phím{' '}
              <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-black">
                SPACE
              </kbd>{' '}
              (hoặc chạm màn hình) đến khi đổi màu <strong>Xanh lá</strong> rồi thả ra để bắt đầu!
            </p>
          )}
        </div>
      </div>

      {/* Right: Stats & History */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="toy-card rounded-3xl p-4 flex flex-col items-center text-center">
            <Award className="w-6 h-6 text-amber-500 mb-1" />
            <div className="text-xs font-extrabold text-slate-500">
              Kỷ Lục (PB)
            </div>
            <div className="font-display font-bold text-2xl text-amber-600 mt-0.5">
              {bestMs !== null ? formatTimeMs(bestMs) : '--'}
            </div>
          </div>

          <div className="toy-card rounded-3xl p-4 flex flex-col items-center text-center">
            <Flame className="w-6 h-6 text-rose-500 mb-1" />
            <div className="text-xs font-extrabold text-slate-500">
              Trung Bình 5 Lần
            </div>
            <div className="font-display font-bold text-2xl text-rose-600 mt-0.5">
              {ao5Ms !== null ? formatTimeMs(ao5Ms) : '--'}
            </div>
          </div>
        </div>

        {/* History List */}
        <div className="toy-card rounded-3xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-slate-800">
              ⏱️ Lịch Sử Bấm Giờ ({size}×{size})
            </h3>
            <span className="text-xs font-extrabold text-slate-400">
              {filteredRecords.length} lần
            </span>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="text-center py-8 text-sm font-bold text-slate-400">
              Chưa có lượt bấm giờ nào. Bé thử giải 1 lượt xem mất bao nhiêu giây nhé!
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredRecords.map((rec, idx) => {
                const isBest = rec.timeMs === bestMs;
                return (
                  <div
                    key={rec.id}
                    className={`rounded-2xl px-3.5 py-2.5 border-2 flex items-center justify-between gap-2 ${
                      isBest
                        ? 'bg-amber-50 border-amber-300'
                        : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-400">
                          #{filteredRecords.length - idx}
                        </span>
                        <span className="font-display font-bold text-lg text-slate-800">
                          {formatTimeMs(rec.timeMs)}
                        </span>
                        {isBest && (
                          <span className="text-[10px] font-black bg-amber-400 text-slate-900 px-2 py-0.5 rounded-full">
                            KỶ LỤC!
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-400 truncate">
                        {rec.scramble}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        onDeleteRecord(rec.id);
                      }}
                      title="Xóa lượt này"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
