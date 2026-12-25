import React, { useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Bot,
  Camera,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Shuffle,
  Undo2,
} from 'lucide-react';
import {
  PYRA_MOVE_META,
  applyPyraminxMove,
  createSolvedPyraminx,
  generatePyraminxScramble,
  getPyraminxSolution,
  invertPyraminxMove,
  isPyraminxSolved,
  simplifyPyraminxMoves,
} from '../cube/pyraminx';
import type { PyraminxMove, PyraminxSticker } from '../cube/pyraminx';
import { sound } from '../utils/sound';
import { voice } from '../utils/voice';
import { PyraminxCanvas } from './PyraminxCanvas';
import type { PyraminxCanvasHandle } from './PyraminxCanvas';

interface PyraminxSectionProps {
  onMoveExecuted: () => void;
  onPyraminxSolved: (usedAuto: boolean) => void;
  onSwitchBackToCube: (size: 2 | 3) => void;
}

const LAYER_PAIRS: { title: string; badge: string; cw: PyraminxMove; ccw: PyraminxMove }[] = [
  { title: 'Đỉnh Trên (U)', badge: '#FEF08A', cw: 'U', ccw: "U'" },
  { title: 'Góc Trái (L)', badge: '#BFDBFE', cw: 'L', ccw: "L'" },
  { title: 'Góc Phải (R)', badge: '#BBF7D0', cw: 'R', ccw: "R'" },
  { title: 'Góc Sau (B)', badge: '#FECACA', cw: 'B', ccw: "B'" },
];

const TIP_PAIRS: { title: string; cw: PyraminxMove; ccw: PyraminxMove }[] = [
  { title: 'Chóp Trên (u)', cw: 'u', ccw: "u'" },
  { title: 'Chóp Trái (l)', cw: 'l', ccw: "l'" },
  { title: 'Chóp Phải (r)', cw: 'r', ccw: "r'" },
  { title: 'Chóp Sau (b)', cw: 'b', ccw: "b'" },
];

export const PyraminxSection: React.FC<PyraminxSectionProps> = ({
  onMoveExecuted,
  onPyraminxSolved,
  onSwitchBackToCube,
}) => {
  const [stickers, setStickers] = useState<PyraminxSticker[]>(() =>
    createSolvedPyraminx()
  );
  const [history, setHistory] = useState<PyraminxMove[]>([]);
  const [userMoves, setUserMoves] = useState<PyraminxMove[]>([]);
  const [hasScrambled, setHasScrambled] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [banner, setBanner] = useState<{ steps: number; auto: boolean } | null>(
    null
  );

  const canvasRef = useRef<PyraminxCanvasHandle | null>(null);
  const stickersRef = useRef(stickers);
  stickersRef.current = stickers;
  const historyRef = useRef(history);
  historyRef.current = history;

  const solved = useMemo(() => isPyraminxSolved(stickers), [stickers]);
  const solution = useMemo(() => getPyraminxSolution(history), [history]);
  const hintMove: PyraminxMove | null =
    showHint && !solved && solution.length > 0 ? solution[0] : null;

  const doMove = (m: PyraminxMove, isUndo = false) => {
    if (isBusy) return;
    sound.playTwist();
    canvasRef.current?.animateMove(m, 230);
    const next = applyPyraminxMove(stickersRef.current, m);
    const nextHist = simplifyPyraminxMoves([...historyRef.current, m]);
    setStickers(next);
    setHistory(nextHist);
    setBanner(null);

    if (!isUndo) {
      setUserMoves((p) => [...p, m]);
      onMoveExecuted();
    }

    if (hasScrambled && isPyraminxSolved(next)) {
      setHasScrambled(false);
      setShowHint(false);
      const count = isUndo ? userMoves.length : userMoves.length + 1;
      setBanner({ steps: count, auto: false });
      sound.playVictory();
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      voice.speak('Tuyệt vời! Bé đã chinh phục khối Rubik Tam Giác rồi!');
      onPyraminxSolved(false);
    } else if (showHint && nextHist.length > 0) {
      const nextSol = getPyraminxSolution(nextHist);
      if (nextSol[0]) {
        voice.speak(PYRA_MOVE_META[nextSol[0]].hintVi);
      }
    }
  };

  const handleScramble = (steps: number) => {
    if (isBusy) return;
    sound.playPop();
    setIsBusy(true);
    setShowHint(false);
    setBanner(null);

    let working = createSolvedPyraminx();
    canvasRef.current?.syncState(working);
    setStickers(working);
    setHistory([]);
    setUserMoves([]);

    const seq = generatePyraminxScramble(steps);
    seq.forEach((m, idx) => {
      window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 130);
        working = applyPyraminxMove(working, m);
        setStickers(working);
        setHistory((prev) => simplifyPyraminxMoves([...prev, m]));
        if (idx === seq.length - 1) {
          window.setTimeout(() => {
            setIsBusy(false);
            setHasScrambled(true);
          }, 150);
        }
      }, idx * 145 + 40);
    });
  };

  const handleAutoSolve = () => {
    if (isBusy || solved) return;
    const plan = getPyraminxSolution(historyRef.current);
    if (plan.length === 0) return;

    sound.playPop();
    setIsBusy(true);
    setShowHint(false);

    let working = stickersRef.current;
    plan.forEach((m, idx) => {
      window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 240);
        working = applyPyraminxMove(working, m);
        setStickers(working);
        setHistory((prev) => simplifyPyraminxMoves([...prev, m]));
        if (idx === plan.length - 1) {
          window.setTimeout(() => {
            setIsBusy(false);
            setHasScrambled(false);
            setBanner({ steps: plan.length, auto: true });
            sound.playVictory();
            onPyraminxSolved(true);
          }, 270);
        }
      }, idx * 290 + 50);
    });
  };

  const handleReset = () => {
    if (isBusy) return;
    sound.playPop();
    const fresh = createSolvedPyraminx();
    setStickers(fresh);
    setHistory([]);
    setUserMoves([]);
    setHasScrambled(false);
    setShowHint(false);
    setBanner(null);
    canvasRef.current?.syncState(fresh);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: 3D Pyraminx Viewport */}
      <div className="lg:col-span-7 toy-card rounded-3xl overflow-hidden">
        <div className="px-4 py-3 bg-white border-b-2 border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => onSwitchBackToCube(2)}
              className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              2×2
            </button>
            <button
              type="button"
              onClick={() => onSwitchBackToCube(3)}
              className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              3×3
            </button>
            <button
              type="button"
              className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-500 text-white shadow-sm cursor-pointer"
            >
              🔺 Tam Giác
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
              Bước đi: {userMoves.length}
            </span>
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                canvasRef.current?.resetCamera();
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Đặt lại góc nhìn"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="cube-stage-bg relative h-[360px] sm:h-[430px] w-full">
          <PyraminxCanvas
            ref={canvasRef}
            initialStickers={stickers}
            hintMove={hintMove}
          />

          <div className="pointer-events-none absolute bottom-3 left-3">
            <div className="bg-white/85 backdrop-blur px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 border border-slate-200/70">
              👆 Kéo để xoay xem cả 4 mặt Kim Tự Tháp 3D
            </div>
          </div>

          {hintMove && (
            <div className="absolute top-3 inset-x-3 flex justify-center pointer-events-none">
              <div className="bg-yellow-300 border-2 border-yellow-500 text-slate-900 px-4 py-2 rounded-2xl shadow-lg">
                <div className="text-xs font-black uppercase text-amber-900">
                  💡 Gợi ý (còn {solution.length} bước)
                </div>
                <div className="text-sm font-extrabold">
                  Bấm <span className="bg-white px-1.5 py-0.5 rounded">{hintMove}</span> —{' '}
                  {PYRA_MOVE_META[hintMove].hintVi}
                </div>
              </div>
            </div>
          )}

          {banner && (
            <div className="absolute inset-x-4 top-4 flex justify-center z-10">
              <div className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-5 py-3 rounded-3xl shadow-xl border-2 border-white flex items-center gap-3">
                <span className="text-3xl">🔺</span>
                <div>
                  <div className="font-display font-bold text-lg">
                    {banner.auto
                      ? 'Robot đã giải xong Kim Tự Tháp!'
                      : 'Hoan hô! Bé giải xong Rubik Tam Giác!'}
                  </div>
                  <div className="text-xs font-bold text-emerald-50">
                    Hoàn thành trong {banner.steps} bước • +{banner.auto ? 5 : 20} ⭐
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  className="bg-white/20 px-2.5 py-1 rounded-xl text-xs font-black cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Pyraminx Controls */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="toy-card rounded-3xl p-4 flex flex-col gap-3">
          <h2 className="font-display font-bold text-lg text-slate-800">
            🔺 Khối Rubik Tam Giác (Pyraminx)
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleScramble(4)}
              className="toy-btn bg-sky-500 text-white border-2 border-sky-700 rounded-2xl py-2.5 px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Xáo Dễ (4 bước)
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleScramble(8)}
              className="toy-btn bg-orange-400 text-white border-2 border-orange-600 rounded-2xl py-2.5 px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Xáo Vừa (8 bước)
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={isBusy || solved}
              onClick={() => {
                sound.playPop();
                const next = !showHint;
                setShowHint(next);
                if (next && solution[0]) {
                  voice.speak(PYRA_MOVE_META[solution[0]].hintVi);
                }
              }}
              className={`toy-btn border-2 rounded-2xl py-2 px-1 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                showHint
                  ? 'bg-yellow-400 text-slate-900 border-yellow-600'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Gợi Ý
            </button>

            <button
              type="button"
              disabled={isBusy || userMoves.length === 0}
              onClick={() => {
                const last = userMoves[userMoves.length - 1];
                setUserMoves((p) => p.slice(0, -1));
                doMove(invertPyraminxMove(last), true);
              }}
              className="toy-btn bg-slate-100 text-slate-700 border-2 border-slate-200 rounded-2xl py-2 px-1 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Đi Lại
            </button>

            <button
              type="button"
              disabled={isBusy || solved}
              onClick={handleAutoSolve}
              className="toy-btn bg-indigo-100 text-indigo-800 border-2 border-indigo-200 rounded-2xl py-2 px-1 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              Tự Giải
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleReset}
              className="toy-btn bg-rose-50 text-rose-700 border-2 border-rose-200 rounded-2xl py-2 px-1 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Mới
            </button>
          </div>
        </div>

        {/* Main 4 Layers + 4 Small Tips */}
        <div className="toy-card rounded-3xl p-4 flex flex-col gap-3">
          <div className="text-xs font-extrabold text-slate-500">
            Xoay 4 Tầng Lớn:
          </div>
          <div className="grid grid-cols-2 gap-2">
            {LAYER_PAIRS.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl p-2 border-2 border-slate-200 flex flex-col gap-1.5"
                style={{ backgroundColor: `${p.badge}66` }}
              >
                <span className="text-xs font-extrabold text-slate-700 px-1">
                  {p.title}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => doMove(p.cw)}
                    className={`toy-btn rounded-xl py-1.5 text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer ${
                      hintMove === p.cw
                        ? 'bg-yellow-300 border-yellow-500 hint-pulse'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    {p.cw}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => doMove(p.ccw)}
                    className={`toy-btn rounded-xl py-1.5 text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer ${
                      hintMove === p.ccw
                        ? 'bg-yellow-300 border-yellow-500 hint-pulse'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {p.ccw}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="text-xs font-extrabold text-slate-400 mt-1">
            Xoay 4 Chóp Nhỏ Ở Đỉnh:
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TIP_PAIRS.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl p-2 bg-slate-50 border border-slate-200 flex items-center justify-between gap-1.5"
              >
                <span className="text-[11px] font-extrabold text-slate-600">
                  {p.title}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => doMove(p.cw)}
                    className={`toy-btn px-2 py-1 rounded-lg text-xs font-black border cursor-pointer ${
                      hintMove === p.cw
                        ? 'bg-yellow-300 border-yellow-500 hint-pulse'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {p.cw}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => doMove(p.ccw)}
                    className={`toy-btn px-2 py-1 rounded-lg text-xs font-black border cursor-pointer ${
                      hintMove === p.ccw
                        ? 'bg-yellow-300 border-yellow-500 hint-pulse'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {p.ccw}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
