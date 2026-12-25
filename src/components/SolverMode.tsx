import React, { useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  applyMoves,
  createSolvedCube,
  generateScramble,
  getFaceGrids,
  invertMove,
} from '../cube/cubeLogic';
import {
  buildCubiesFromFaceGrids,
  solvePaintedCube,
} from '../cube/realSolver';
import type { SolveStage } from '../cube/realSolver';
import { getThemeById } from '../cube/themes';
import {
  FACE_META,
  MOVE_INFO,
  STICKER_NAME_VI,
} from '../cube/types';
import type {
  CubeSize,
  CubieState,
  Face,
  Move,
  StickerColor,
} from '../cube/types';
import { sound } from '../utils/sound';
import { voice } from '../utils/voice';
import { RubikCanvas } from './RubikCanvas';
import type { RubikCanvasHandle } from './RubikCanvas';

interface SolverModeProps {
  themeId: string;
  emojiEnabled: boolean;
  onRealCubeSolved: () => void;
}

const PALETTE_COLORS: StickerColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];
const EDIT_FACES: Face[] = ['U', 'L', 'F', 'R', 'B', 'D'];

export const SolverMode: React.FC<SolverModeProps> = ({
  themeId,
  emojiEnabled,
  onRealCubeSolved,
}) => {
  const [size, setSize] = useState<CubeSize>(3);
  const [brush, setBrush] = useState<StickerColor>('R');
  const [grids, setGrids] = useState<Record<Face, StickerColor[][]>>(() =>
    getFaceGrids(createSolvedCube(3), 3)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step-by-step guided solution state
  const [solution, setSolution] = useState<{
    startCubies: CubieState[];
    moves: Move[];
    stages: SolveStage[];
  } | null>(null);
  const [guideStep, setGuideStep] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);

  const canvasRef = useRef<RubikCanvasHandle | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  const theme = getThemeById(themeId);

  const stopAuto = () => {
    if (autoTimerRef.current) {
      window.clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setIsAutoPlaying(false);
  };

  const colorCounts = useMemo(() => {
    const counts: Record<StickerColor, number> = {
      W: 0,
      Y: 0,
      G: 0,
      B: 0,
      R: 0,
      O: 0,
      K: 0,
    };
    for (const f of EDIT_FACES) {
      for (const row of grids[f]) {
        for (const c of row) {
          counts[c] = (counts[c] ?? 0) + 1;
        }
      }
    }
    return counts;
  }, [grids]);

  const previewCubies = useMemo(
    () => buildCubiesFromFaceGrids(grids, size),
    [grids, size]
  );

  const handleSizeChange = (newSize: CubeSize) => {
    if (newSize === size) return;
    sound.playPop();
    stopAuto();
    setSize(newSize);
    const freshGrids = getFaceGrids(createSolvedCube(newSize), newSize);
    setGrids(freshGrids);
    setSolution(null);
    setErrorMsg(null);
    canvasRef.current?.syncState(createSolvedCube(newSize), newSize);
  };

  const handlePaintCell = (face: Face, r: number, c: number) => {
    sound.playPop();
    stopAuto();
    setSolution(null);
    setErrorMsg(null);
    setGrids((prev) => {
      const copy = prev[face].map((row) => [...row]);
      copy[r][c] = brush;
      const next = { ...prev, [face]: copy };
      canvasRef.current?.syncState(buildCubiesFromFaceGrids(next, size), size);
      return next;
    });
  };

  const handleResetSolved = () => {
    sound.playPop();
    stopAuto();
    const solved = createSolvedCube(size);
    setGrids(getFaceGrids(solved, size));
    setSolution(null);
    setErrorMsg(null);
    canvasRef.current?.syncState(solved, size);
  };

  const handleSampleScramble = () => {
    sound.playPop();
    stopAuto();
    const sc = generateScramble(size, size === 2 ? 7 : 14);
    const scrambled = applyMoves(createSolvedCube(size), sc);
    setGrids(getFaceGrids(scrambled, size));
    setSolution(null);
    setErrorMsg(null);
    canvasRef.current?.syncState(scrambled, size);
  };

  const handleCalculateSolution = () => {
    sound.playPop();
    stopAuto();
    const res = solvePaintedCube(grids, size);
    if (!res.ok) {
      sound.playWrong();
      setErrorMsg(res.error ?? 'Màu sắc chưa hợp lệ.');
      voice.speak(res.error ?? 'Bé kiểm tra lại màu sắc vừa tô nhé');
      return;
    }

    setErrorMsg(null);
    const startCubies = buildCubiesFromFaceGrids(grids, size);
    if (res.moves.length === 0) {
      setErrorMsg('✨ Khối Rubik này đã hoàn chỉnh sẵn rồi, không cần giải nữa!');
      return;
    }

    setSolution({
      startCubies,
      moves: res.moves,
      stages: res.stages,
    });
    setGuideStep(0);
    canvasRef.current?.syncState(startCubies, size);
    const firstHint = MOVE_INFO[res.moves[0]].directionHint;
    voice.speak(
      `Đã tìm ra cách giải trong ${res.moves.length} bước! Bước 1: ${firstHint}`
    );
  };

  const stepForward = () => {
    if (!solution || guideStep >= solution.moves.length) return;
    const m = solution.moves[guideStep];
    sound.playTwist();
    canvasRef.current?.animateMove(m, 240);
    const nextIdx = guideStep + 1;
    setGuideStep(nextIdx);

    if (nextIdx >= solution.moves.length) {
      stopAuto();
      sound.playVictory();
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      voice.speak('Hoan hô! Cục Rubik thật của bé đã được giải xong rồi!');
      onRealCubeSolved();
    } else {
      voice.speak(
        `Bước ${nextIdx + 1}: ${MOVE_INFO[solution.moves[nextIdx]].directionHint}`
      );
    }
  };

  const stepBackward = () => {
    if (!solution || guideStep <= 0) return;
    stopAuto();
    const prevMove = solution.moves[guideStep - 1];
    sound.playTwist();
    canvasRef.current?.animateMove(invertMove(prevMove), 200);
    setGuideStep(guideStep - 1);
  };

  const toggleAutoPlay = () => {
    if (!solution) return;
    if (isAutoPlaying) {
      stopAuto();
      return;
    }
    if (guideStep >= solution.moves.length) return;

    setIsAutoPlaying(true);
    let idx = guideStep;
    autoTimerRef.current = window.setInterval(() => {
      if (!solution || idx >= solution.moves.length) {
        stopAuto();
        return;
      }
      const m = solution.moves[idx];
      sound.playTwist();
      canvasRef.current?.animateMove(m, 340);
      idx += 1;
      setGuideStep(idx);
      if (idx >= solution.moves.length) {
        stopAuto();
        sound.playVictory();
        confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        onRealCubeSolved();
      }
    }, 850);
  };

  const currentGuideMove: Move | null =
    solution && guideStep < solution.moves.length
      ? solution.moves[guideStep]
      : null;

  // Determine current stage title if in guided mode
  const currentStageInfo = useMemo(() => {
    if (!solution || solution.stages.length === 0) return null;
    // Also support flat moves if stages were simplified differently
    let acc = 0;
    for (const st of solution.stages) {
      acc += st.moves.length;
      if (guideStep < acc) return st;
    }
    return solution.stages[solution.stages.length - 1];
  }, [guideStep, solution]);

  const targetCount = size * size;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: 2D Color Painter for Real Cube */}
      <div className="lg:col-span-7 toy-card rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-800">
              🔍 Giải Cứu Cục Rubik Thật
            </h2>
            <p className="text-xs font-bold text-slate-500">
              Chọn cọ màu rồi chấm lên 6 mặt giống cục Rubik thật trên tay bé!
            </p>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => handleSizeChange(2)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                size === 2 ? 'bg-sky-500 text-white' : 'text-slate-600'
              }`}
            >
              Khối 2×2
            </button>
            <button
              type="button"
              onClick={() => handleSizeChange(3)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                size === 3 ? 'bg-violet-500 text-white' : 'text-slate-600'
              }`}
            >
              Khối 3×3
            </button>
          </div>
        </div>

        {/* Brush Color Picker with live count validation */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {PALETTE_COLORS.map((col) => {
            const active = brush === col;
            const cnt = colorCounts[col];
            const exact = cnt === targetCount;
            return (
              <button
                key={col}
                type="button"
                onClick={() => {
                  sound.playPop();
                  setBrush(col);
                }}
                className={`toy-btn rounded-2xl p-2 border-2 flex flex-col items-center gap-1 cursor-pointer ${
                  active
                    ? 'border-slate-900 scale-105 bg-slate-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-xl border border-slate-400/60 shadow-inner"
                  style={{ backgroundColor: theme.stickers[col] }}
                />
                <span className="text-[11px] font-extrabold text-slate-700">
                  {STICKER_NAME_VI[col]}
                </span>
                <span
                  className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                    exact
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {cnt}/{targetCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* 6 Paintable Faces */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5">
          {EDIT_FACES.map((face) => {
            const meta = FACE_META[face];
            return (
              <div
                key={face}
                className="bg-white rounded-2xl p-2.5 border border-slate-200 flex flex-col items-center gap-1.5"
              >
                <div className="text-xs font-extrabold text-slate-700">
                  Mặt {meta.nameVi} ({face})
                </div>
                <div
                  className="grid gap-1.5 p-2 rounded-xl"
                  style={{
                    backgroundColor: theme.bodyHex,
                    gridTemplateColumns: `repeat(${size}, ${size === 2 ? 38 : 30}px)`,
                  }}
                >
                  {grids[face].map((row, r) =>
                    row.map((cellColor, c) => (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onClick={() => handlePaintCell(face, r, c)}
                        className="rounded-md cursor-pointer transition-transform active:scale-90 border border-black/15"
                        style={{
                          width: size === 2 ? 38 : 30,
                          height: size === 2 ? 38 : 30,
                          backgroundColor: theme.stickers[cellColor],
                        }}
                        title={`Tô màu ${STICKER_NAME_VI[brush]}`}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCalculateSolution}
            className="toy-btn flex-1 bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-2 border-emerald-700 rounded-2xl py-3 px-4 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            Tìm Cách Giải Từng Bước!
          </button>

          <button
            type="button"
            onClick={handleSampleScramble}
            className="toy-btn bg-sky-100 hover:bg-sky-200 text-sky-800 border-2 border-sky-200 rounded-2xl py-3 px-3.5 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Tạo Mẫu Rối Thử
          </button>

          <button
            type="button"
            onClick={handleResetSolved}
            className="toy-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-2 border-slate-200 rounded-2xl py-3 px-3.5 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt Lại Màu Chuẩn
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-xs sm:text-sm font-extrabold text-amber-900">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Right: 3D Preview & Step-by-Step Guided Walkthrough */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="toy-card rounded-3xl overflow-hidden">
          <div className="px-4 py-3 bg-white border-b-2 border-slate-100 flex items-center justify-between">
            <span className="font-display font-bold text-base text-slate-800">
              {solution
                ? `🧭 Bước ${Math.min(guideStep + 1, solution.moves.length)}/${solution.moves.length}`
                : '👀 Xem Trước Khối 3D Của Bé'}
            </span>
            {currentStageInfo && (
              <span className="text-xs font-extrabold bg-violet-100 text-violet-800 px-2.5 py-1 rounded-full">
                {currentStageInfo.emoji} {currentStageInfo.title}
              </span>
            )}
          </div>

          <div className="cube-stage-bg h-[320px] sm:h-[360px] w-full relative">
            <RubikCanvas
              ref={canvasRef}
              size={size}
              initialCubies={previewCubies}
              hintMove={currentGuideMove}
              interactive={false}
              themeId={themeId}
              emojiEnabled={emojiEnabled}
            />

            {currentGuideMove && (
              <div className="absolute top-3 inset-x-3 flex justify-center pointer-events-none">
                <div className="bg-yellow-300 border-2 border-yellow-500 text-slate-900 px-3.5 py-2 rounded-2xl shadow-md text-center">
                  <div className="text-xs font-black uppercase text-amber-900">
                    Xoay cục Rubik thật trên tay bé:
                  </div>
                  <div className="text-sm font-extrabold">
                    <span className="bg-white px-1.5 py-0.5 rounded mr-1">
                      {currentGuideMove}
                    </span>
                    {MOVE_INFO[currentGuideMove].directionHint}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Stepper Controls when solution is ready */}
          {solution ? (
            <div className="p-4 bg-white border-t-2 border-slate-100 flex flex-col gap-3">
              {/* Progress bar */}
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (guideStep / Math.max(1, solution.moves.length)) * 100
                    )}%`,
                  }}
                />
              </div>

              {guideStep >= solution.moves.length ? (
                <div className="bg-emerald-100 border-2 border-emerald-400 text-emerald-900 rounded-2xl p-3 text-center font-extrabold text-sm">
                  🎉 Xong rồi! Cục Rubik thật của bé đã về đích hoàn hảo! (+20 ⭐)
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={guideStep === 0}
                    onClick={stepBackward}
                    className="toy-btn bg-slate-100 text-slate-700 border-2 border-slate-200 rounded-2xl py-2.5 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Lùi 1 Bước
                  </button>

                  <button
                    type="button"
                    onClick={toggleAutoPlay}
                    className={`toy-btn border-2 rounded-2xl py-2.5 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                      isAutoPlaying
                        ? 'bg-amber-400 text-slate-900 border-amber-600'
                        : 'bg-indigo-500 text-white border-indigo-700'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {isAutoPlaying ? 'Tạm Dừng' : 'Tự Chạy'}
                  </button>

                  <button
                    type="button"
                    onClick={stepForward}
                    className="toy-btn bg-emerald-500 text-white border-2 border-emerald-700 rounded-2xl py-2.5 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Bước Tiếp
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  stopAuto();
                  setGuideStep(0);
                  canvasRef.current?.syncState(solution.startCubies, size);
                }}
                className="text-xs font-extrabold text-slate-500 hover:text-slate-800 underline cursor-pointer self-center"
              >
                Xem lại từ Bước 1
              </button>
            </div>
          ) : (
            <div className="p-4 bg-sky-50/70 border-t-2 border-slate-100 text-xs font-bold text-slate-600 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
              <span>
                Mẹo cho bố mẹ & bé: Cầm cục Rubik thật giữ cố định 1 mặt Trước và 1 mặt Trên, tô đủ 6 mặt rồi bấm <strong>Tìm Cách Giải Từng Bước</strong>!
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
