import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Bot,
  Camera,
  Eye,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Undo2,
} from 'lucide-react';
import {
  applyMove,
  createSolvedCube,
  generateScramble,
  getSolutionFromHistory,
  invertMove,
  isCubeSolved,
  simplifyMoves,
} from '../cube/cubeLogic';
import { MOVE_INFO } from '../cube/types';
import type { CubeSize, CubieState, Move } from '../cube/types';
import { sound } from '../utils/sound';
import { CubeNet2D } from './CubeNet2D';
import { MoveControls } from './MoveControls';
import { RubikCanvas } from './RubikCanvas';
import type { RubikCanvasHandle } from './RubikCanvas';

interface PlayModeProps {
  onMoveExecuted: () => void;
  onCubeSolved: (size: CubeSize, movesCount: number, usedAutoSolve: boolean) => void;
}

type Difficulty = 'easy' | 'medium' | 'hard';

const DIFFICULTY_STEPS: Record<Difficulty, { label: string; steps: number; emoji: string }> = {
  easy: { label: 'Dễ (4 bước)', steps: 4, emoji: '🐣' },
  medium: { label: 'Vừa (8 bước)', steps: 8, emoji: '🦊' },
  hard: { label: 'Thử thách (15 bước)', steps: 15, emoji: '🦁' },
};

export const PlayMode: React.FC<PlayModeProps> = ({
  onMoveExecuted,
  onCubeSolved,
}) => {
  const [size, setSize] = useState<CubeSize>(3);
  const [cubies, setCubies] = useState<CubieState[]>(() => createSolvedCube(3));
  const [history, setHistory] = useState<Move[]>([]);
  const [userMoves, setUserMoves] = useState<Move[]>([]);
  const [hasScrambled, setHasScrambled] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showNet, setShowNet] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isAutoSolving, setIsAutoSolving] = useState(false);
  const [solvedBanner, setSolvedBanner] = useState<{
    moves: number;
    stars: number;
    auto: boolean;
  } | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');

  const canvasRef = useRef<RubikCanvasHandle | null>(null);
  const cubiesRef = useRef(cubies);
  cubiesRef.current = cubies;
  const historyRef = useRef(history);
  historyRef.current = history;
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const solved = useMemo(() => isCubeSolved(cubies), [cubies]);

  const solutionMoves = useMemo(
    () => getSolutionFromHistory(history),
    [history]
  );

  const nextHintMove: Move | null =
    showHint && !solved && solutionMoves.length > 0 ? solutionMoves[0] : null;

  const fireCelebration = () => {
    sound.playVictory();
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#FF3D3D', '#FFD600', '#00C853', '#2979FF', '#FF8A00'],
    });
  };

  const applySingleUserMove = useCallback(
    (move: Move, isUndo = false) => {
      if (isBusy) return;
      sound.playTwist();
      canvasRef.current?.animateMove(move, 200);

      const nextCubies = applyMove(cubiesRef.current, move);
      const nextHistory = simplifyMoves([...historyRef.current, move]);

      setCubies(nextCubies);
      setHistory(nextHistory);
      if (!isUndo) {
        setUserMoves((prev) => [...prev, move]);
        onMoveExecuted();
      }
      setSolvedBanner(null);

      if (hasScrambled && isCubeSolved(nextCubies)) {
        setHasScrambled(false);
        setShowHint(false);
        const totalSteps = isUndo ? userMoves.length : userMoves.length + 1;
        const stars = size === 3 ? 25 : 15;
        setSolvedBanner({ moves: totalSteps, stars, auto: false });
        fireCelebration();
        onCubeSolved(size, totalSteps, false);
      }
    },
    [hasScrambled, isBusy, onCubeSolved, onMoveExecuted, size, userMoves.length]
  );

  // Keyboard shortcuts (U, D, L, R, F, B + Shift for prime)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      const allowedKeys =
        size === 3
          ? ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S']
          : ['U', 'D', 'L', 'R', 'F', 'B'];
      if (allowedKeys.includes(key)) {
        e.preventDefault();
        const move = (e.shiftKey ? `${key}'` : key) as Move;
        applySingleUserMove(move);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applySingleUserMove, size]);

  const handleChangeSize = (newSize: CubeSize) => {
    if (newSize === size) return;
    sound.playPop();
    clearTimers();
    setIsBusy(false);
    setIsAutoSolving(false);
    setSize(newSize);
    const fresh = createSolvedCube(newSize);
    setCubies(fresh);
    setHistory([]);
    setUserMoves([]);
    setHasScrambled(false);
    setShowHint(false);
    setSolvedBanner(null);
    canvasRef.current?.syncState(fresh, newSize);
  };

  const handleReset = () => {
    sound.playPop();
    clearTimers();
    setIsBusy(false);
    setIsAutoSolving(false);
    const fresh = createSolvedCube(size);
    setCubies(fresh);
    setHistory([]);
    setUserMoves([]);
    setHasScrambled(false);
    setShowHint(false);
    setSolvedBanner(null);
    canvasRef.current?.syncState(fresh, size);
  };

  const handleScramble = (diff: Difficulty = difficulty) => {
    if (isBusy) return;
    sound.playPop();
    clearTimers();
    setDifficulty(diff);
    setSolvedBanner(null);
    setShowHint(false);
    setIsBusy(true);

    const steps = DIFFICULTY_STEPS[diff].steps;
    const scrambleMoves = generateScramble(size, steps);

    // Start from solved cube so difficulty step count is exact for kids!
    let workingCubies = createSolvedCube(size);
    canvasRef.current?.syncState(workingCubies, size);
    setCubies(workingCubies);
    setHistory([]);
    setUserMoves([]);

    const stepDelay = 125;
    scrambleMoves.forEach((m, idx) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 115);
        workingCubies = applyMove(workingCubies, m);
        setCubies(workingCubies);
        setHistory((prev) => simplifyMoves([...prev, m]));

        if (idx === scrambleMoves.length - 1) {
          const finishId = window.setTimeout(() => {
            setIsBusy(false);
            setHasScrambled(true);
          }, 140);
          timersRef.current.push(finishId);
        }
      }, idx * stepDelay + 60);
      timersRef.current.push(id);
    });
  };

  const handleUndo = () => {
    if (isBusy || userMoves.length === 0) return;
    const last = userMoves[userMoves.length - 1];
    setUserMoves((prev) => prev.slice(0, -1));
    applySingleUserMove(invertMove(last), true);
  };

  const handleAutoSolve = () => {
    if (isBusy || solved) return;
    const plan = getSolutionFromHistory(historyRef.current);
    if (plan.length === 0) return;

    sound.playPop();
    clearTimers();
    setIsBusy(true);
    setIsAutoSolving(true);
    setShowHint(false);

    let workingCubies = cubiesRef.current;
    const stepDelay = 280;

    plan.forEach((m, idx) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 230);
        workingCubies = applyMove(workingCubies, m);
        setCubies(workingCubies);
        setHistory((prev) => simplifyMoves([...prev, m]));

        if (idx === plan.length - 1) {
          const doneId = window.setTimeout(() => {
            setIsBusy(false);
            setIsAutoSolving(false);
            setHasScrambled(false);
            setSolvedBanner({ moves: plan.length, stars: 5, auto: true });
            sound.playVictory();
            onCubeSolved(size, plan.length, true);
          }, 260);
          timersRef.current.push(doneId);
        }
      }, idx * stepDelay + 50);
      timersRef.current.push(id);
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left/Center: 3D Interactive Stage */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <div className="toy-card rounded-3xl overflow-hidden relative">
          {/* Top toolbar inside 3D card */}
          <div className="px-4 py-3 bg-white/90 border-b-2 border-slate-100 flex flex-wrap items-center justify-between gap-2">
            {/* 2x2 vs 3x3 toggle */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl gap-1">
              <button
                type="button"
                onClick={() => handleChangeSize(2)}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
                  size === 2
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2×2 Bé Mới Chơi
              </button>
              <button
                type="button"
                onClick={() => handleChangeSize(3)}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
                  size === 3
                    ? 'bg-violet-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                3×3 Tiêu Chuẩn
              </button>
            </div>

            {/* Status pills & quick camera tools */}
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
                title="Đặt lại góc nhìn chuẩn"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setShowNet((v) => !v);
                }}
                title="Xem bản đồ 6 mặt 2D"
                className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                  showNet
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>6 Mặt</span>
              </button>
            </div>
          </div>

          {/* 3D Canvas Viewport */}
          <div className="cube-stage-bg relative h-[360px] sm:h-[430px] w-full">
            <RubikCanvas
              ref={canvasRef}
              size={size}
              initialCubies={cubies}
              hintMove={nextHintMove}
              interactive={!isBusy}
              onUserMove={(m) => applySingleUserMove(m)}
            />

            {/* Floating instruction helper */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <div className="bg-white/85 backdrop-blur px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 shadow-sm border border-slate-200/70">
                👆 Kéo lên khối để xoay mặt • Kéo nền để xoay góc nhìn
              </div>
              {isAutoSolving && (
                <div className="bg-indigo-600 text-white px-3 py-1.5 rounded-full text-xs font-extrabold shadow animate-pulse">
                  🤖 Robot đang giải mẫu...
                </div>
              )}
            </div>

            {/* Active Hint Callout */}
            {nextHintMove && (
              <div className="absolute top-3 left-3 right-3 flex justify-center pointer-events-none">
                <div className="bg-yellow-300 border-2 border-yellow-500 text-slate-900 px-4 py-2 rounded-2xl shadow-lg flex items-center gap-2.5 max-w-md">
                  <span className="text-xl">💡</span>
                  <div className="text-left leading-tight">
                    <div className="text-xs font-black uppercase tracking-wide text-amber-900">
                      Gợi ý bước tiếp theo (còn {solutionMoves.length} bước)
                    </div>
                    <div className="text-sm font-extrabold">
                      Bấm nút <span className="px-1.5 py-0.5 rounded bg-white mx-0.5">{nextHintMove}</span> —{' '}
                      {MOVE_INFO[nextHintMove].directionHint}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Victory celebration overlay */}
            {solvedBanner && (
              <div className="absolute inset-x-4 top-4 flex justify-center z-10">
                <div className="bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 text-white px-5 py-3.5 rounded-3xl shadow-xl border-2 border-white flex items-center gap-3 max-w-md">
                  <span className="text-3xl">🏆</span>
                  <div className="flex-1">
                    <div className="font-display font-bold text-lg leading-tight">
                      {solvedBanner.auto
                        ? 'Robot đã giải xong rồi!'
                        : 'Hoan hô! Bé giải xong Rubik rồi!'}
                    </div>
                    <div className="text-xs font-bold text-emerald-50 mt-0.5">
                      Hoàn thành trong {solvedBanner.moves} bước • Nhận +{solvedBanner.stars} ⭐
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSolvedBanner(null)}
                    className="bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-xl text-xs font-black cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Optional 2D 6-Face Net drawer */}
          {showNet && (
            <div className="bg-slate-50 border-t-2 border-slate-100 p-3 flex flex-col items-center">
              <div className="text-xs font-extrabold text-slate-500 mb-2">
                Bản đồ trải phẳng 6 mặt của khối Rubik hiện tại
              </div>
              <CubeNet2D cubies={cubies} size={size} compact />
            </div>
          )}
        </div>
      </div>

      {/* Right: Kid-friendly Actions & Move Controls */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        {/* Scramble & Helper Actions */}
        <div className="toy-card rounded-3xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              Bắt Đầu Trò Chơi
            </h2>
            {solved && !hasScrambled && (
              <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
                ✨ Khối đang hoàn chỉnh
              </span>
            )}
          </div>

          {/* Difficulty selector */}
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(DIFFICULTY_STEPS) as Difficulty[]).map((key) => {
              const item = DIFFICULTY_STEPS[key];
              const active = difficulty === key;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleScramble(key)}
                  className={`toy-btn rounded-2xl py-2 px-2 text-xs font-extrabold border-2 cursor-pointer flex flex-col items-center gap-0.5 ${
                    active
                      ? 'bg-orange-400 text-white border-orange-500'
                      : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  <span className="text-base">{item.emoji}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Primary action row */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleScramble(difficulty)}
              className="toy-btn bg-gradient-to-b from-sky-400 to-sky-500 text-white border-2 border-sky-600 rounded-2xl py-2.5 px-3 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Xáo Trộn Ngay
            </button>

            <button
              type="button"
              disabled={isBusy || solved}
              onClick={() => {
                sound.playPop();
                setShowHint((v) => !v);
              }}
              className={`toy-btn border-2 rounded-2xl py-2.5 px-3 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                showHint
                  ? 'bg-yellow-400 text-slate-900 border-yellow-600'
                  : 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
              }`}
            >
              <Lightbulb className="w-4 h-4" />
              {showHint ? 'Tắt Gợi Ý' : 'Gợi Ý 1 Bước'}
            </button>
          </div>

          {/* Secondary actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isBusy || userMoves.length === 0}
              onClick={handleUndo}
              className="toy-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-2 border-slate-200 rounded-2xl py-2 px-2 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Đi Lại
            </button>

            <button
              type="button"
              disabled={isBusy || solved}
              onClick={handleAutoSolve}
              className="toy-btn bg-indigo-100 hover:bg-indigo-200 text-indigo-800 border-2 border-indigo-200 rounded-2xl py-2 px-2 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              Tự Giải
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleReset}
              className="toy-btn bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-200 rounded-2xl py-2 px-2 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Xếp Mới
            </button>
          </div>
        </div>

        {/* Kid-friendly Move Buttons */}
        <div className="toy-card rounded-3xl p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-slate-800">
              Bảng Điều Khiển Xoay Mặt
            </h3>
            <span className="text-[11px] font-bold text-slate-400">
              {size === 3 ? 'Phím: U D L R F B M E S' : 'Phím: U D L R F B'}
            </span>
          </div>
          <MoveControls
            onMove={(m) => applySingleUserMove(m)}
            highlightedMove={nextHintMove}
            disabled={isBusy}
            size={size}
          />
        </div>
      </div>
    </div>
  );
};
