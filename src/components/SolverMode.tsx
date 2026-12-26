import React, { useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hand,
  Paintbrush,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  applyMoves,
  createSolvedCube,
  generateScramble,
  getFaceGrids,
} from '../cube/cubeLogic';
import {
  CORNER_META,
  applyGuideAction,
  buildCubiesFromFaceGrids,
  createTopCornersTwistedCube,
  invertGuideAction,
  solvePaintedCube,
  solveTopLayerCornerTwists,
  twistCornerInPlace,
} from '../cube/realSolver';
import type { CornerId, GuideAction, SolveStage } from '../cube/realSolver';
import { getThemeById } from '../cube/themes';
import { FACE_META, MOVE_INFO, STICKER_NAME_VI } from '../cube/types';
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

type SolverSubTab = 'paint' | 'twist-corners';

const PALETTE_COLORS: StickerColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];
const EDIT_FACES: Face[] = ['U', 'L', 'F', 'R', 'B', 'D'];

interface CornerPreset {
  id: string;
  label: string;
  countTag: string;
  physicallyIllegal: boolean;
  desc: string;
  twists: Record<CornerId, 0 | 1 | 2>;
}

const CORNER_PRESETS: CornerPreset[] = [
  {
    id: '2-valid',
    label: '2 Góc Đối Chiều',
    countTag: '2 góc',
    physicallyIllegal: false,
    desc: '2 góc lệch ngược chiều nhau — xoay công thức là xong, không cần bẻ tay!',
    twists: { UFL: 1, UFR: 2, UBL: 0, UBR: 0 },
  },
  {
    id: '2-broken',
    label: '2 Góc Bị Bẻ Cùng Chiều',
    countTag: '2 góc',
    physicallyIllegal: true,
    desc: 'Bị bẻ lệch vật lý! Cần bẻ tay nhẹ đúng 1 góc rồi xoay công thức.',
    twists: { UFL: 1, UFR: 1, UBL: 0, UBR: 0 },
  },
  {
    id: '3-valid',
    label: '3 Góc Cùng Chiều',
    countTag: '3 góc',
    physicallyIllegal: false,
    desc: '3 góc xoay cùng chiều (dạng Sune) — giải hoàn toàn bằng công thức!',
    twists: { UFL: 1, UFR: 1, UBR: 1, UBL: 0 },
  },
  {
    id: '3-broken',
    label: '3 Góc Bị Bẻ Lệch',
    countTag: '3 góc',
    physicallyIllegal: true,
    desc: '3 góc tổng lệch không chia hết cho 3 — bẻ tay 1 góc + xoay 2 góc còn lại!',
    twists: { UFL: 1, UFR: 1, UBR: 2, UBL: 0 },
  },
  {
    id: '4-valid',
    label: '4 Góc Hợp Lệ (2 cặp)',
    countTag: '4 góc',
    physicallyIllegal: false,
    desc: '4 góc lệch cân bằng (2 thuận, 2 ngược) — giải bằng công thức chuẩn!',
    twists: { UFL: 1, UFR: 2, UBL: 2, UBR: 1 },
  },
  {
    id: '4-broken',
    label: '4 Góc Bị Bẻ Lệch',
    countTag: '4 góc',
    physicallyIllegal: true,
    desc: 'Cả 4 góc đều bị bẻ lệch tổng — bẻ tay đúng 1 góc + xoay 3 góc còn lại!',
    twists: { UFL: 1, UFR: 1, UBL: 1, UBR: 2 },
  },
];

const TWIST_STATE_LABELS: Record<0 | 1 | 2, { text: string; color: string }> = {
  0: { text: '✓ Đúng màu', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  1: { text: '↻ Lệch 1 nấc', color: 'bg-amber-100 text-amber-900 border-amber-400' },
  2: { text: '↺ Lệch 2 nấc', color: 'bg-rose-100 text-rose-900 border-rose-400' },
};

export const SolverMode: React.FC<SolverModeProps> = ({
  themeId,
  emojiEnabled,
  onRealCubeSolved,
}) => {
  const [subTab, setSubTab] = useState<SolverSubTab>('paint');
  const [size, setSize] = useState<CubeSize>(3);
  const [brush, setBrush] = useState<StickerColor>('R');
  const [allowRepair, setAllowRepair] = useState<boolean>(true);
  const [grids, setGrids] = useState<Record<Face, StickerColor[][]>>(() =>
    getFaceGrids(createSolvedCube(3), 3)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Corner Twist 2-3-4 Repair Lab state (always 3x3)
  const [cornerTwists, setCornerTwists] = useState<Record<CornerId, 0 | 1 | 2>>({
    UFL: 1,
    UFR: 1,
    UBL: 0,
    UBR: 0,
  });

  // Step-by-step guided solution state (shared between Paint Solver & 2-3-4 Corner Repair!)
  const [solution, setSolution] = useState<{
    cubeSize: CubeSize;
    startCubies: CubieState[];
    curCubies: CubieState[];
    actions: GuideAction[];
    stages: SolveStage[];
    repairedTwist?: {
      corner: CornerId;
      direction: 'cw' | 'ccw';
      labelVi: string;
    } | null;
  } | null>(null);
  const [guideStep, setGuideStep] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);

  const canvasRef = useRef<RubikCanvasHandle | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const solutionRef = useRef(solution);
  solutionRef.current = solution;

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

  const activeSize: CubeSize = subTab === 'twist-corners' ? 3 : size;

  const previewCubies = useMemo(() => {
    if (subTab === 'twist-corners') {
      return createTopCornersTwistedCube(cornerTwists);
    }
    return buildCubiesFromFaceGrids(grids, size);
  }, [cornerTwists, grids, size, subTab]);

  // Live parity analysis for the 2-3-4 Corner Twist panel
  const twistStats = useMemo(() => {
    const vals = Object.values(cornerTwists);
    const twistedCount = vals.filter((v) => v !== 0).length;
    // Notice: if a corner was twisted CW (+1), it needs CCW (+2) to return, so sum % 3 === 0 iff valid!
    const sumMod3 = vals.reduce<number>((a, b) => a + b, 0) % 3;
    return {
      twistedCount,
      isPhysicallyValid: sumMod3 === 0,
    };
  }, [cornerTwists]);

  const handleSwitchSubTab = (nextTab: SolverSubTab) => {
    sound.playPop();
    stopAuto();
    setSubTab(nextTab);
    setSolution(null);
    setErrorMsg(null);
    const targetCubies =
      nextTab === 'twist-corners'
        ? createTopCornersTwistedCube(cornerTwists)
        : buildCubiesFromFaceGrids(grids, size);
    canvasRef.current?.syncState(
      targetCubies,
      nextTab === 'twist-corners' ? 3 : size
    );
  };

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

  const handleSampleScramble = (withBrokenCorner = false) => {
    sound.playPop();
    stopAuto();
    const sc = generateScramble(size, size === 2 ? 7 : 12);
    let scrambled = applyMoves(createSolvedCube(size), sc);
    if (withBrokenCorner) {
      // Simulate a kid accidentally twisting 2 corners in the same direction!
      scrambled = twistCornerInPlace(scrambled, 'UFR', 'cw');
      scrambled = twistCornerInPlace(scrambled, 'UFL', 'cw');
    }
    setGrids(getFaceGrids(scrambled, size));
    setSolution(null);
    setErrorMsg(null);
    canvasRef.current?.syncState(scrambled, size);
  };

  const launchSolution = (
    startCubies: CubieState[],
    cubeSize: CubeSize,
    res: ReturnType<typeof solvePaintedCube>
  ) => {
    if (!res.ok) {
      sound.playWrong();
      setErrorMsg(res.error ?? 'Màu sắc chưa hợp lệ.');
      voice.speak(res.error ?? 'Bé kiểm tra lại màu sắc nhé');
      return;
    }

    setErrorMsg(null);
    if (res.actions.length === 0) {
      setErrorMsg('✨ Khối Rubik này đã hoàn chỉnh sẵn rồi, không cần giải nữa!');
      return;
    }

    setSolution({
      cubeSize,
      startCubies,
      curCubies: startCubies,
      actions: res.actions,
      stages: res.stages,
      repairedTwist: res.repairedTwist,
    });
    setGuideStep(0);
    canvasRef.current?.syncState(startCubies, cubeSize);

    const first = res.actions[0];
    const firstSpeech =
      first.kind === 'twist_corner'
        ? first.labelVi
        : MOVE_INFO[first.move].directionHint;
    voice.speak(
      `Đã tìm ra cách giải trong ${res.actions.length} bước! Bước 1: ${firstSpeech}`
    );
  };

  const handleCalculatePaintSolution = () => {
    sound.playPop();
    stopAuto();
    const res = solvePaintedCube(grids, size, {
      allowCornerTwistRepair: allowRepair,
    });
    launchSolution(buildCubiesFromFaceGrids(grids, size), size, res);
  };

  const handleCalculateCornerTwistSolution = () => {
    sound.playPop();
    stopAuto();
    const start = createTopCornersTwistedCube(cornerTwists);
    const res = solveTopLayerCornerTwists(start, true);
    launchSolution(start, 3, res);
  };

  const handleCycleCorner = (cid: CornerId) => {
    sound.playPop();
    stopAuto();
    setSolution(null);
    setErrorMsg(null);
    setCornerTwists((prev) => {
      const nextVal = ((prev[cid] + 1) % 3) as 0 | 1 | 2;
      const next = { ...prev, [cid]: nextVal };
      canvasRef.current?.syncState(createTopCornersTwistedCube(next), 3);
      return next;
    });
  };

  const handleSelectPreset = (preset: CornerPreset) => {
    sound.playPop();
    stopAuto();
    setSolution(null);
    setErrorMsg(null);
    setCornerTwists(preset.twists);
    canvasRef.current?.syncState(createTopCornersTwistedCube(preset.twists), 3);
  };

  const executeStepForward = (stepIdx: number) => {
    const sol = solutionRef.current;
    if (!sol || stepIdx >= sol.actions.length) return;
    const act = sol.actions[stepIdx];
    const nextCubies = applyGuideAction(sol.curCubies, act);

    if (act.kind === 'move') {
      sound.playTwist();
      canvasRef.current?.animateMove(act.move, 230);
    } else {
      sound.playStepCorrect();
      canvasRef.current?.syncState(nextCubies, sol.cubeSize);
    }

    const updatedSol = { ...sol, curCubies: nextCubies };
    solutionRef.current = updatedSol;
    setSolution(updatedSol);

    const nextIdx = stepIdx + 1;
    setGuideStep(nextIdx);

    if (nextIdx >= sol.actions.length) {
      stopAuto();
      sound.playVictory();
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      voice.speak('Hoan hô! Cục Rubik của bé đã được sửa và giải xong rồi!');
      onRealCubeSolved();
    } else {
      const upcoming = sol.actions[nextIdx];
      voice.speak(
        upcoming.kind === 'twist_corner'
          ? `Bước ${nextIdx + 1}: ${upcoming.labelVi}`
          : `Bước ${nextIdx + 1}: ${MOVE_INFO[upcoming.move].directionHint}`
      );
    }
  };

  const stepBackward = () => {
    const sol = solutionRef.current;
    if (!sol || guideStep <= 0) return;
    stopAuto();
    const prevAct = sol.actions[guideStep - 1];
    const inv = invertGuideAction(prevAct);
    const prevCubies = applyGuideAction(sol.curCubies, inv);

    if (inv.kind === 'move') {
      sound.playTwist();
      canvasRef.current?.animateMove(inv.move, 200);
    } else {
      sound.playPop();
      canvasRef.current?.syncState(prevCubies, sol.cubeSize);
    }

    const updatedSol = { ...sol, curCubies: prevCubies };
    solutionRef.current = updatedSol;
    setSolution(updatedSol);
    setGuideStep(guideStep - 1);
  };

  const toggleAutoPlay = () => {
    if (!solution) return;
    if (isAutoPlaying) {
      stopAuto();
      return;
    }
    if (guideStep >= solution.actions.length) return;

    setIsAutoPlaying(true);
    let idx = guideStep;
    autoTimerRef.current = window.setInterval(() => {
      const sol = solutionRef.current;
      if (!sol || idx >= sol.actions.length) {
        stopAuto();
        return;
      }
      // Pause briefly if the next step is a manual corner twist so the child notices it!
      executeStepForward(idx);
      idx += 1;
    }, 900);
  };

  const currentAction: GuideAction | null =
    solution && guideStep < solution.actions.length
      ? solution.actions[guideStep]
      : null;

  const currentHintMove: Move | null =
    currentAction && currentAction.kind === 'move' ? currentAction.move : null;

  const targetCount = size * size;

  return (
    <div className="flex flex-col gap-4">
      {/* Top Sub-Mode Switcher: Full 6-Face Painter vs Quick 2-3-4 Twisted Corners Repair */}
      <div className="toy-card rounded-3xl p-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleSwitchSubTab('paint')}
          className={`toy-btn flex-1 py-2.5 px-4 rounded-2xl border-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
            subTab === 'paint'
              ? 'bg-teal-500 text-white border-teal-700'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Paintbrush className="w-4 h-4" />
          Tô Màu 6 Mặt (Giải Cục Rối + Tự Sửa Bẻ Góc)
        </button>

        <button
          type="button"
          onClick={() => handleSwitchSubTab('twist-corners')}
          className={`toy-btn flex-1 py-2.5 px-4 rounded-2xl border-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
            subTab === 'twist-corners'
              ? 'bg-orange-500 text-white border-orange-700'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Wrench className="w-4 h-4" />
          Giải Rubik Bị Bẻ 2, 3, 4 Góc (3×3)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL */}
        {subTab === 'paint' ? (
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

            {/* Auto-Repair Corner Twist Toggle */}
            <label className="flex items-center justify-between gap-3 bg-orange-50 border-2 border-orange-200 rounded-2xl px-3.5 py-2.5 cursor-pointer select-none">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🔧</span>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-orange-950">
                    Tự sửa nếu bé lỡ tay bẻ 1, 2, 3 hoặc 4 góc
                  </div>
                  <div className="text-[11px] font-semibold text-orange-800/80">
                    Nếu cục Rubik bị bẻ góc sai vật lý, app sẽ chỉ đúng 1 góc cần bẻ nhẹ bằng tay rồi giải tiếp về đích!
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowRepair}
                onChange={(e) => {
                  sound.playPop();
                  setAllowRepair(e.target.checked);
                }}
                className="w-5 h-5 accent-orange-500 shrink-0 cursor-pointer"
              />
            </label>

            {/* Brush Color Picker */}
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
                      className={`text-[10px] font-black px-1.5 rounded-full ${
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
                        gridTemplateColumns: `repeat(${size}, ${
                          size === 2 ? 38 : 30
                        }px)`,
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
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCalculatePaintSolution}
                className="toy-btn flex-1 bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-2 border-emerald-700 rounded-2xl py-3 px-4 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wand2 className="w-4 h-4" />
                Tìm Cách Giải Ngay!
              </button>

              <button
                type="button"
                onClick={() => handleSampleScramble(false)}
                className="toy-btn bg-sky-100 hover:bg-sky-200 text-sky-800 border-2 border-sky-200 rounded-2xl py-3 px-3 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Mẫu Rối
              </button>

              <button
                type="button"
                onClick={() => handleSampleScramble(true)}
                className="toy-btn bg-orange-100 hover:bg-orange-200 text-orange-900 border-2 border-orange-300 rounded-2xl py-3 px-3 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                Thử Rối + Bẻ Góc
              </button>

              <button
                type="button"
                onClick={handleResetSolved}
                className="toy-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-2 border-slate-200 rounded-2xl py-3 px-3 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Màu Chuẩn
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-xs sm:text-sm font-extrabold text-amber-900">
                {errorMsg}
              </div>
            )}
          </div>
        ) : (
          /* DEDICATED 2, 3, 4 TWISTED CORNERS REPAIR LAB */
          <div className="lg:col-span-7 toy-card rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-slate-800 flex items-center gap-2">
                🔧 Chế Độ Giải Rubik Bị Bẻ 2, 3, 4 Góc
              </h2>
              <p className="text-xs font-bold text-slate-500 mt-0.5">
                Khi cục Rubik đã xếp xong 2 tầng & dấu cộng đỉnh, chỉ còn 2, 3 hoặc 4 góc trên cùng bị xoắn sai màu!
              </p>
            </div>

            {/* Interactive Top-View 4-Corner Editor */}
            <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700">
                  👇 Bấm vào từng góc trên mặt Đỉnh (Trắng) để khớp với cục Rubik thật:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    stopAuto();
                    setSolution(null);
                    const zero = { UFL: 0, UFR: 0, UBL: 0, UBR: 0 } as Record<
                      CornerId,
                      0 | 1 | 2
                    >;
                    setCornerTwists(zero);
                    canvasRef.current?.syncState(createSolvedCube(3), 3);
                  }}
                  className="text-xs font-extrabold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Đặt 4 góc về đúng
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 max-w-md mx-auto w-full">
                {(['UBL', 'UBR', 'UFL', 'UFR'] as CornerId[]).map((cid) => {
                  const val = cornerTwists[cid];
                  const st = TWIST_STATE_LABELS[val];
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleCycleCorner(cid)}
                      className={`toy-btn rounded-2xl p-3 border-2 flex flex-col items-center gap-1 cursor-pointer ${st.color}`}
                    >
                      <span className="text-[11px] font-black uppercase opacity-75">
                        {CORNER_META[cid].shortVi} ({cid})
                      </span>
                      <span className="font-display font-bold text-base">
                        {st.text}
                      </span>
                      <span className="text-[10px] font-bold opacity-75">
                        Bấm để vặn góc này
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Live Mathematical Diagnosis */}
              <div
                className={`rounded-2xl p-3.5 border-2 text-xs sm:text-sm font-extrabold flex items-start gap-2.5 ${
                  twistStats.twistedCount === 0
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : twistStats.isPhysicallyValid
                    ? 'bg-sky-50 border-sky-300 text-sky-900'
                    : 'bg-orange-100 border-orange-400 text-orange-950'
                }`}
              >
                {twistStats.twistedCount === 0 ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Cả 4 góc đều đã đúng hướng! Hãy bấm chọn mẫu 2, 3, 4 góc ở dưới hoặc bấm vào từng góc phía trên.
                    </span>
                  </>
                ) : twistStats.isPhysicallyValid ? (
                  <>
                    <Sparkles className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      Đang lệch <strong>{twistStats.twistedCount} góc</strong> —{' '}
                      <strong>Hợp lệ vật lý!</strong> Không cần dùng tay bẻ góc, chỉ cần xoay công thức chuẩn là cả {twistStats.twistedCount} góc về đúng 100%!
                    </span>
                  </>
                ) : (
                  <>
                    <Hand className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                    <span>
                      Đang lệch <strong>{twistStats.twistedCount} góc</strong> —{' '}
                      <strong>Phát hiện bị bẻ góc sai vật lý!</strong> Ngoài đời xoay công thức không thể ra được nếu không bẻ lại. Bấm nút bên dưới để app chỉ <strong>đúng 1 góc cần bẻ tay nhẹ</strong> rồi xoay công thức nốt các góc còn lại!
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={twistStats.twistedCount === 0}
                onClick={handleCalculateCornerTwistSolution}
                className="toy-btn bg-gradient-to-b from-orange-400 to-orange-500 text-white border-2 border-orange-700 rounded-2xl py-3 px-4 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wand2 className="w-4 h-4" />
                Chỉ Cách Giải {twistStats.twistedCount || ''} Góc Này Trên 3D!
              </button>
            </div>

            {/* 6 Quick Presets for 2, 3, 4 Twisted Corners */}
            <div className="flex flex-col gap-2">
              <div className="text-xs font-extrabold text-slate-500">
                ⚡ Hoặc chọn nhanh 6 tình huống 2, 3, 4 góc hay gặp nhất:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CORNER_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => handleSelectPreset(pr)}
                    className="toy-btn text-left rounded-2xl p-3 bg-white border-2 border-slate-200 hover:border-orange-400 flex flex-col gap-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-sm text-slate-800">
                        {pr.label}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                          pr.physicallyIllegal
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {pr.physicallyIllegal ? '🔧 Cần bẻ 1 góc' : '✓ Xoay chuẩn'}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 leading-snug">
                      {pr.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-xs sm:text-sm font-extrabold text-amber-900">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {/* RIGHT PANEL: 3D Preview & Guided Walkthrough (Supports both Standard Moves + Physical Corner Twist!) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="toy-card rounded-3xl overflow-hidden">
            <div className="px-4 py-3 bg-white border-b-2 border-slate-100 flex items-center justify-between gap-2">
              <span className="font-display font-bold text-base text-slate-800">
                {solution
                  ? `🧭 Bước ${Math.min(guideStep + 1, solution.actions.length)}/${solution.actions.length}`
                  : '👀 Xem Trước Khối 3D'}
              </span>
              {solution?.repairedTwist && (
                <span className="text-[11px] font-black bg-orange-100 text-orange-800 px-2.5 py-1 rounded-full">
                  🔧 Có 1 bước bẻ tay góc
                </span>
              )}
            </div>

            <div className="cube-stage-bg h-[320px] sm:h-[370px] w-full relative">
              <RubikCanvas
                ref={canvasRef}
                size={activeSize}
                initialCubies={solution ? solution.curCubies : previewCubies}
                hintMove={currentHintMove}
                interactive={false}
                themeId={themeId}
                emojiEnabled={emojiEnabled}
              />

              {/* Highlighted Step Callout */}
              {currentAction && (
                <div className="absolute top-3 inset-x-3 flex justify-center pointer-events-none">
                  {currentAction.kind === 'twist_corner' ? (
                    <div className="bg-gradient-to-r from-orange-500 to-rose-500 border-2 border-white text-white px-4 py-2.5 rounded-2xl shadow-xl text-center max-w-sm">
                      <div className="text-xs font-black uppercase tracking-wide text-amber-100 flex items-center justify-center gap-1">
                        <Hand className="w-4 h-4" />
                        BƯỚC BẺ TAY SỬA GÓC (CHỈ 1 LẦN!)
                      </div>
                      <div className="text-sm font-extrabold mt-0.5">
                        🤏 {currentAction.labelVi}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-yellow-300 border-2 border-yellow-500 text-slate-900 px-3.5 py-2 rounded-2xl shadow-md text-center">
                      <div className="text-xs font-black uppercase text-amber-900">
                        Xoay cục Rubik thật trên tay bé:
                      </div>
                      <div className="text-sm font-extrabold">
                        <span className="bg-white px-1.5 py-0.5 rounded mr-1">
                          {currentAction.move}
                        </span>
                        {MOVE_INFO[currentAction.move].directionHint}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Stepper Controls */}
            {solution ? (
              <div className="p-4 bg-white border-t-2 border-slate-100 flex flex-col gap-3">
                {solution.repairedTwist && (
                  <div className="rounded-2xl bg-orange-50 border border-orange-200 px-3 py-2 text-xs font-bold text-orange-900">
                    🔧 <strong>Chẩn đoán bẻ góc:</strong> {solution.repairedTwist.labelVi}. Các góc còn lại sẽ tự khớp bằng công thức xoay!
                  </div>
                )}

                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (guideStep / Math.max(1, solution.actions.length)) * 100
                      )}%`,
                    }}
                  />
                </div>

                {guideStep >= solution.actions.length ? (
                  <div className="bg-emerald-100 border-2 border-emerald-400 text-emerald-900 rounded-2xl p-3 text-center font-extrabold text-sm">
                    🎉 Hoàn thành! Cục Rubik đã sửa xong 100% và về đích! (+20 ⭐)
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
                      onClick={() => executeStepForward(guideStep)}
                      className={`toy-btn text-white border-2 rounded-2xl py-2.5 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                        currentAction?.kind === 'twist_corner'
                          ? 'bg-orange-500 border-orange-700'
                          : 'bg-emerald-500 border-emerald-700'
                      }`}
                    >
                      {currentAction?.kind === 'twist_corner'
                        ? 'Đã Bẻ Xong'
                        : 'Bước Tiếp'}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    stopAuto();
                    const resetSol = {
                      ...solution,
                      curCubies: solution.startCubies,
                    };
                    solutionRef.current = resetSol;
                    setSolution(resetSol);
                    setGuideStep(0);
                    canvasRef.current?.syncState(
                      solution.startCubies,
                      solution.cubeSize
                    );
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
                  {subTab === 'twist-corners'
                    ? 'Mẹo: Bấm chọn các góc bị lệch ở bên trái (2, 3 hoặc 4 góc) rồi bấm nút cam để xem từng bước giải chi tiết trên 3D!'
                    : 'Mẹo: Nếu bé lỡ tay bẻ 1–4 góc trên cục Rubik thật, chỉ cần giữ bật công tắc cam "Tự sửa nếu bé lỡ tay bẻ góc" — app sẽ giải cứu được hết!'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
