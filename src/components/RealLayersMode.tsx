import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FastForward,
  Hand,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  applyMove,
  applyMoves,
  generateScramble,
  getFaceGrids,
  invertMove,
  isCubeSolved,
} from '../cube/cubeLogic';
import {
  REAL_LAYER_STAGES,
  buildRealCaseInitialCubies,
  createYellowTopCube,
} from '../cube/realLayerCases';
import type { RealLayerCase, RealLayerStage } from '../cube/realLayerCases';
import { solvePaintedCube } from '../cube/realSolver';
import type { SolveStage } from '../cube/realSolver';
import { MOVE_INFO } from '../cube/types';
import type { CubieState, Move } from '../cube/types';
import { sound } from '../utils/sound';
import { voice } from '../utils/voice';
import { MoveControls } from './MoveControls';
import { RubikCanvas } from './RubikCanvas';
import type { RubikCanvasHandle } from './RubikCanvas';

interface RealLayersModeProps {
  themeId: string;
  emojiEnabled: boolean;
  onPracticeCompleted: (id: string, starsReward: number) => void;
}

type PracticeView = 'cases' | 'full-guided';

export const RealLayersMode: React.FC<RealLayersModeProps> = ({
  themeId,
  emojiEnabled,
  onPracticeCompleted,
}) => {
  const [view, setView] = useState<PracticeView>('cases');

  // --- Mode A: 7 Real Stages × 17 Cases ---
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [caseIdx, setCaseIdx] = useState<number>(0);

  const stage: RealLayerStage = REAL_LAYER_STAGES[stageIdx];
  const activeCase: RealLayerCase = stage.cases[caseIdx] ?? stage.cases[0];

  const [cubies, setCubies] = useState<CubieState[]>(() =>
    buildRealCaseInitialCubies(REAL_LAYER_STAGES[0].cases[0])
  );
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [isReverting, setIsReverting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'good' | 'wrong' | 'done';
    text: string;
  }>({
    type: 'info',
    text: REAL_LAYER_STAGES[0].cases[0].stepNotes[0],
  });

  // --- Mode B: Guided Full 3-Layer Real Solve on Scrambled 3x3 ---
  const [guidedRun, setGuidedRun] = useState<{
    stages: SolveStage[];
    stageCursor: number;
    moveCursor: number;
    done: boolean;
  } | null>(null);

  const canvasRef = useRef<RubikCanvasHandle | null>(null);
  const cubiesRef = useRef(cubies);
  cubiesRef.current = cubies;
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const loadCase = useCallback(
    (sIdx: number, cIdx: number) => {
      clearTimers();
      setIsDemo(false);
      setIsReverting(false);
      const st = REAL_LAYER_STAGES[sIdx];
      const cs = st.cases[cIdx] ?? st.cases[0];
      const init = buildRealCaseInitialCubies(cs);
      setStageIdx(sIdx);
      setCaseIdx(cIdx);
      setCubies(init);
      setStepIdx(0);
      setFeedback({ type: 'info', text: cs.stepNotes[0] });
      canvasRef.current?.syncState(init, 3);
      canvasRef.current?.resetCamera();
    },
    [clearTimers]
  );

  // Start a guided real-world 7-stage solve from a freshly scrambled Yellow-Top / White-Bottom 3x3!
  const startGuidedFullSolve = useCallback(
    (scrambleSteps: number) => {
      sound.playPop();
      clearTimers();
      setIsDemo(false);
      setIsReverting(false);

      const sc = generateScramble(3, scrambleSteps);
      const scrambled = applyMoves(createYellowTopCube(), sc);
      const res = solvePaintedCube(getFaceGrids(scrambled, 3), 3);

      // Re-label stage names cleanly for White-Bottom / Yellow-Top terminology
      const prettyStages: SolveStage[] = res.stages.map((st) => ({
        ...st,
        title: st.title
          .replace('Chữ Thập Đáy', 'Chữ Thập Trắng (Đáy)')
          .replace('Chữ Thập Tầng Cuối', 'Chữ Thập Vàng (Đỉnh)')
          .replace('4 Cạnh Đỉnh', '4 Cạnh Vàng')
          .replace('4 Góc Đỉnh', '4 Góc Vàng'),
      }));

      setCubies(scrambled);
      canvasRef.current?.syncState(scrambled, 3);
      canvasRef.current?.resetCamera();

      if (prettyStages.length === 0) {
        setGuidedRun({ stages: [], stageCursor: 0, moveCursor: 0, done: true });
        return;
      }

      setGuidedRun({
        stages: prettyStages,
        stageCursor: 0,
        moveCursor: 0,
        done: false,
      });

      const firstMove = prettyStages[0].moves[0];
      setFeedback({
        type: 'info',
        text: `${prettyStages[0].emoji} ${prettyStages[0].title}: Bấm ${firstMove} — ${MOVE_INFO[firstMove].directionHint}`,
      });
      voice.speak(
        `Bắt đầu giải theo từng tầng! ${prettyStages[0].title}. Bước đầu tiên: ${MOVE_INFO[firstMove].directionHint}`
      );
    },
    [clearTimers]
  );

  const handleSwitchView = (nextView: PracticeView) => {
    if (nextView === view) return;
    sound.playPop();
    setView(nextView);
    if (nextView === 'cases') {
      loadCase(stageIdx, caseIdx);
    } else {
      startGuidedFullSolve(10);
    }
  };

  // Current expected move (either in Case practice or Full Guided solve)
  const expectedMove: Move | null = useMemo(() => {
    if (isDemo || isReverting) return null;
    if (view === 'cases') {
      return stepIdx < activeCase.solutionMoves.length
        ? activeCase.solutionMoves[stepIdx]
        : null;
    }
    if (guidedRun && !guidedRun.done) {
      const curStage = guidedRun.stages[guidedRun.stageCursor];
      return curStage?.moves[guidedRun.moveCursor] ?? null;
    }
    return null;
  }, [activeCase.solutionMoves, guidedRun, isDemo, isReverting, stepIdx, view]);

  const handleWatchCaseDemo = () => {
    if (isDemo || isReverting) return;
    sound.playPop();
    clearTimers();

    const startState = buildRealCaseInitialCubies(activeCase);
    setCubies(startState);
    setStepIdx(0);
    setIsDemo(true);
    setFeedback({
      type: 'info',
      text: '👀 Máy đang xoay mẫu tình huống thực tế này cho bé xem...',
    });
    canvasRef.current?.syncState(startState, 3);

    let working = startState;
    activeCase.solutionMoves.forEach((m, idx) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 300);
        working = applyMove(working, m);
        setCubies(working);
        setStepIdx(idx + 1);
        setFeedback({
          type: 'info',
          text: `👀 Mẫu (${idx + 1}/${activeCase.solutionMoves.length}): ${
            activeCase.stepNotes[idx] ?? MOVE_INFO[m].directionHint
          }`,
        });

        if (idx === activeCase.solutionMoves.length - 1) {
          const resetId = window.setTimeout(() => {
            loadCase(stageIdx, caseIdx);
            setFeedback({
              type: 'good',
              text: '✨ Đến lượt bé tự xoay thử theo đúng tình huống vừa xem nhé!',
            });
          }, 1100);
          timersRef.current.push(resetId);
        }
      }, idx * 620 + 300);
      timersRef.current.push(id);
    });
  };

  const handleFastForwardCurrentStage = () => {
    if (view !== 'full-guided' || !guidedRun || guidedRun.done || isDemo) return;
    const curStage = guidedRun.stages[guidedRun.stageCursor];
    if (!curStage) return;

    sound.playPop();
    clearTimers();
    setIsDemo(true);

    const remaining = curStage.moves.slice(guidedRun.moveCursor);
    let working = cubiesRef.current;

    remaining.forEach((m, i) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 160);
        working = applyMove(working, m);
        setCubies(working);

        if (i === remaining.length - 1) {
          const finId = window.setTimeout(() => {
            setIsDemo(false);
            const nextStageIdx = guidedRun.stageCursor + 1;
            if (nextStageIdx >= guidedRun.stages.length || isCubeSolved(working)) {
              setGuidedRun({ ...guidedRun, done: true });
              sound.playVictory();
              confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
              setFeedback({
                type: 'done',
                text: '🏆 Tuyệt đỉnh! Hoàn thành trọn vẹn cả 3 tầng khối Rubik 3×3!',
              });
              onPracticeCompleted('real-guided-full', 20);
            } else {
              const ns = guidedRun.stages[nextStageIdx];
              const nm = ns.moves[0];
              setGuidedRun({
                ...guidedRun,
                stageCursor: nextStageIdx,
                moveCursor: 0,
              });
              setFeedback({
                type: 'good',
                text: `✅ Xong ${curStage.title}! Sang ${ns.emoji} ${ns.title}: Bấm ${nm} (${MOVE_INFO[nm].kidName})`,
              });
              voice.speak(`Chuyển sang ${ns.title}`);
            }
          }, 200);
          timersRef.current.push(finId);
        }
      }, i * 195 + 40);
      timersRef.current.push(id);
    });
  };

  const handleUserPracticeMove = useCallback(
    (move: Move) => {
      if (isDemo || isReverting || !expectedMove) return;

      if (move !== expectedMove) {
        sound.playWrong();
        setIsReverting(true);
        canvasRef.current?.animateMove(move, 160);
        setFeedback({
          type: 'wrong',
          text: `😅 Bé vừa bấm ${move}! Bước đúng là ${expectedMove} (${MOVE_INFO[expectedMove].kidName}). Máy xoay lại giúp bé thử tiếp nhé!`,
        });
        voice.speak(`Bước đúng là ${expectedMove}, ${MOVE_INFO[expectedMove].kidName}`);
        const t1 = window.setTimeout(() => {
          canvasRef.current?.animateMove(invertMove(move), 170);
          const t2 = window.setTimeout(() => setIsReverting(false), 210);
          timersRef.current.push(t2);
        }, 320);
        timersRef.current.push(t1);
        return;
      }

      sound.playStepCorrect();
      canvasRef.current?.animateMove(move, 200);
      const nextCubies = applyMove(cubiesRef.current, move);
      setCubies(nextCubies);

      if (view === 'cases') {
        const nextIdx = stepIdx + 1;
        setStepIdx(nextIdx);
        if (nextIdx >= activeCase.solutionMoves.length) {
          sound.playVictory();
          confetti({ particleCount: 75, spread: 68, origin: { y: 0.6 } });
          setFeedback({
            type: 'done',
            text: `🎉 Xuất sắc! Bé đã xử lý xong tình huống "${activeCase.name}" (+15 ⭐)!`,
          });
          voice.speak(`Hoan hô! Bé đã giải xong tình huống ${activeCase.name}!`);
          onPracticeCompleted(`real-case-${activeCase.id}`, 15);
        } else {
          const note =
            activeCase.stepNotes[nextIdx] ??
            MOVE_INFO[activeCase.solutionMoves[nextIdx]].directionHint;
          setFeedback({ type: 'good', text: `👏 Đúng rồi! ${note}` });
          voice.speak(note);
        }
      } else if (guidedRun) {
        const curStage = guidedRun.stages[guidedRun.stageCursor];
        const nextMoveIdx = guidedRun.moveCursor + 1;

        if (nextMoveIdx < curStage.moves.length) {
          const nextM = curStage.moves[nextMoveIdx];
          setGuidedRun({ ...guidedRun, moveCursor: nextMoveIdx });
          setFeedback({
            type: 'good',
            text: `👏 Chính xác! ${curStage.emoji} ${curStage.title} (${nextMoveIdx + 1}/${curStage.moves.length}): Bấm ${nextM} — ${MOVE_INFO[nextM].directionHint}`,
          });
          voice.speak(MOVE_INFO[nextM].directionHint);
        } else {
          const nextStageIdx = guidedRun.stageCursor + 1;
          if (nextStageIdx >= guidedRun.stages.length || isCubeSolved(nextCubies)) {
            setGuidedRun({ ...guidedRun, done: true });
            sound.playVictory();
            confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
            setFeedback({
              type: 'done',
              text: '🏆 PHI THƯỜNG! Bé đã tự tay giải xong trọn vẹn cả 3 tầng khối 3×3 (+35 ⭐)!',
            });
            voice.speak('Chúc mừng bé đã giải xong trọn vẹn cả 3 tầng khối Rubik 3 nhân 3!');
            onPracticeCompleted('real-guided-full', 35);
          } else {
            const ns = guidedRun.stages[nextStageIdx];
            const nm = ns.moves[0];
            setGuidedRun({
              ...guidedRun,
              stageCursor: nextStageIdx,
              moveCursor: 0,
            });
            sound.playVictory();
            setFeedback({
              type: 'good',
              text: `🎉 Xong ${curStage.title}! Bước sang ${ns.emoji} ${ns.title}: Bấm ${nm} — ${MOVE_INFO[nm].directionHint}`,
            });
            voice.speak(`Tuyệt vời! Đã xong ${curStage.title}. Bây giờ sang ${ns.title}`);
          }
        }
      }
    },
    [
      activeCase,
      expectedMove,
      guidedRun,
      isDemo,
      isReverting,
      onPracticeCompleted,
      stepIdx,
      view,
    ]
  );

  const isCaseDone =
    view === 'cases' && stepIdx >= activeCase.solutionMoves.length;

  return (
    <div className="flex flex-col gap-4">
      {/* Mode Switcher Bar */}
      <div className="toy-card rounded-3xl p-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleSwitchView('cases')}
          className={`toy-btn flex-1 py-2.5 px-4 rounded-2xl border-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
            view === 'cases'
              ? 'bg-emerald-500 text-white border-emerald-700'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Cẩm Nang 7 Bước Giải Các Tầng (17 Tình Huống Thực Tế)
        </button>

        <button
          type="button"
          onClick={() => handleSwitchView('full-guided')}
          className={`toy-btn flex-1 py-2.5 px-4 rounded-2xl border-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
            view === 'full-guided'
              ? 'bg-sky-500 text-white border-sky-700'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Target className="w-4 h-4" />
          Tập Giải Trọn 1 Cục 3×3 Xáo Trộn (Tầng 1 → Tầng 2 → Tầng 3)
        </button>
      </div>

      {/* VIEW A: 7 REAL-WORLD STAGES & CASES */}
      {view === 'cases' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: 7 Stages Selector */}
          <div className="lg:col-span-4 toy-card rounded-3xl p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-slate-800">
                🧭 7 Tầng Thực Tế (Trắng Đáy • Vàng Đỉnh)
              </h2>
            </div>

            <div className="flex flex-col gap-2">
              {REAL_LAYER_STAGES.map((st, idx) => {
                const active = idx === stageIdx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      loadCase(idx, 0);
                    }}
                    className={`w-full text-left p-3 rounded-2xl border-2 transition-all flex items-center gap-3 cursor-pointer ${
                      active
                        ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                        : 'bg-white border-slate-100 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-2xl shrink-0"
                      style={{ backgroundColor: `${st.color}22` }}
                    >
                      {st.emoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded-md text-white"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.layerGroup} • Bước {st.stageNumber}
                        </span>
                      </div>
                      <div className="font-extrabold text-sm text-slate-800 truncate mt-0.5">
                        {st.title}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-400">
                        {st.cases.length} tình huống thực tế
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Stage Cases + 3D Practice */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="toy-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span
                    className="text-[11px] font-black uppercase px-2 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: stage.color }}
                  >
                    {stage.layerGroup} • Bước {stage.stageNumber}/7
                  </span>
                  <h3 className="font-display font-bold text-xl text-slate-900 mt-1">
                    {stage.emoji} {stage.title}
                  </h3>
                  <p className="text-xs font-bold text-slate-500 mt-0.5">
                    {stage.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isDemo}
                    onClick={handleWatchCaseDemo}
                    className="toy-btn bg-indigo-500 text-white border-2 border-indigo-700 rounded-2xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Xem Mẫu 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      loadCase(stageIdx, caseIdx);
                    }}
                    className="toy-btn bg-slate-100 text-slate-700 border-2 border-slate-200 rounded-2xl px-3 py-2 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Tập Lại
                  </button>
                </div>
              </div>

              {/* Case Selector Pills for this Stage */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {stage.cases.map((cs, cIdx) => {
                  const selected = cIdx === caseIdx;
                  return (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        loadCase(stageIdx, cIdx);
                      }}
                      className={`toy-btn text-left p-2.5 rounded-2xl border-2 cursor-pointer transition-all ${
                        selected
                          ? 'bg-sky-50 border-sky-500'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-black text-sky-700 bg-sky-100 px-2 py-0.5 rounded-full">
                          {cs.badge}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {cs.solutionMoves.length} bước
                        </span>
                      </div>
                      <div className="font-extrabold text-xs text-slate-800 mt-1">
                        {cs.name}
                      </div>
                      <div className="text-[11px] font-mono font-bold text-violet-700 mt-0.5 truncate">
                        {cs.formulaLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* How to hold real cube callout */}
              <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-amber-950 flex items-start gap-2">
                <Hand className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black">Cách cầm cục Rubik thật: </span>
                  {activeCase.holdGuide}
                </div>
              </div>

              {/* Live Feedback Banner */}
              <div
                className={`rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-extrabold border-2 flex items-center justify-between gap-2 ${
                  feedback.type === 'done'
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                    : feedback.type === 'wrong'
                    ? 'bg-rose-100 border-rose-300 text-rose-900'
                    : feedback.type === 'good'
                    ? 'bg-sky-100 border-sky-300 text-sky-900'
                    : 'bg-yellow-50 border-yellow-300 text-amber-900'
                }`}
              >
                <span>{feedback.text}</span>
                {isCaseDone && stageIdx < REAL_LAYER_STAGES.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      loadCase(stageIdx + 1, 0);
                    }}
                    className="toy-btn bg-emerald-500 text-white border-2 border-emerald-700 px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    Sang Bước {stageIdx + 2}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 3D Practice Canvas + Controls */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-7 toy-card rounded-3xl overflow-hidden">
                <div className="cube-stage-bg h-[320px] sm:h-[360px] w-full relative">
                  <RubikCanvas
                    ref={canvasRef}
                    size={3}
                    initialCubies={cubies}
                    hintMove={expectedMove}
                    interactive={!isDemo && !isReverting && !isCaseDone}
                    onUserMove={handleUserPracticeMove}
                    themeId={themeId}
                    emojiEnabled={emojiEnabled}
                  />
                  {expectedMove && (
                    <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
                      <div className="bg-white/90 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-extrabold text-slate-700 border border-slate-200 shadow-sm">
                        Bước {stepIdx + 1}/{activeCase.solutionMoves.length}: Bấm{' '}
                        <span className="text-amber-600">{expectedMove}</span> (
                        {MOVE_INFO[expectedMove].kidName})
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-5 toy-card rounded-3xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-slate-500 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Bé bấm nút nhấp nháy hoặc kéo trên khối 3D:
                  </div>
                  <MoveControls
                    onMove={handleUserPracticeMove}
                    highlightedMove={expectedMove}
                    disabled={isDemo || isReverting || isCaseDone}
                    compact
                    size={3}
                    showMiddleSlices={false}
                  />
                </div>
                <div className="bg-violet-50 border border-violet-200 rounded-2xl p-3 text-xs font-bold text-violet-900">
                  💡 <strong>Giải thích:</strong> {activeCase.explanation}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW B: GUIDED FULL 3-LAYER REAL SOLVE FROM SCRAMBLED CUBE */}
      {view === 'full-guided' && (
        <div className="flex flex-col gap-4">
          {/* Top 7-Stage Live Progress Bar */}
          <div className="toy-card rounded-3xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-lg sm:text-xl text-slate-800">
                  🎯 Thực Hành Giải Trọn 1 Cục 3×3 Theo Từng Tầng
                </h2>
                <p className="text-xs font-bold text-slate-500">
                  Hệ màu chuẩn thực tế: <strong>Mặt Trắng ở Dưới (Tầng 1) • Mặt Vàng ở Trên (Tầng 3)</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isDemo}
                  onClick={() => startGuidedFullSolve(6)}
                  className="toy-btn bg-sky-500 text-white border-2 border-sky-700 rounded-2xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Xáo Vừa (6 bước)
                </button>
                <button
                  type="button"
                  disabled={isDemo}
                  onClick={() => startGuidedFullSolve(14)}
                  className="toy-btn bg-orange-500 text-white border-2 border-orange-700 rounded-2xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Xáo Thật (14 bước)
                </button>
              </div>
            </div>

            {guidedRun && (
              <div className="flex flex-wrap items-center gap-2">
                {guidedRun.stages.map((st, idx) => {
                  const finished = guidedRun.done || idx < guidedRun.stageCursor;
                  const current = !guidedRun.done && idx === guidedRun.stageCursor;
                  return (
                    <div
                      key={`${st.title}-${idx}`}
                      className={`px-3 py-1.5 rounded-2xl border-2 text-xs font-extrabold flex items-center gap-1.5 ${
                        finished
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                          : current
                          ? 'bg-yellow-300 border-yellow-500 text-slate-900 shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {finished ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <span>{st.emoji}</span>
                      )}
                      <span>{st.title}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div
              className={`rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-extrabold border-2 flex flex-wrap items-center justify-between gap-2 ${
                feedback.type === 'done'
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                  : feedback.type === 'wrong'
                  ? 'bg-rose-100 border-rose-300 text-rose-900'
                  : 'bg-sky-50 border-sky-300 text-sky-900'
              }`}
            >
              <span>{feedback.text}</span>
              {guidedRun && !guidedRun.done && (
                <button
                  type="button"
                  disabled={isDemo}
                  onClick={handleFastForwardCurrentStage}
                  className="toy-btn bg-indigo-500 text-white border-2 border-indigo-700 px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Tự Chạy Hết Chặng Này
                </button>
              )}
            </div>
          </div>

          {/* 3D + Move Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 toy-card rounded-3xl overflow-hidden">
              <div className="cube-stage-bg h-[360px] sm:h-[420px] w-full relative">
                <RubikCanvas
                  ref={canvasRef}
                  size={3}
                  initialCubies={cubies}
                  hintMove={expectedMove}
                  interactive={!isDemo && !isReverting && !(guidedRun?.done ?? true)}
                  onUserMove={handleUserPracticeMove}
                  themeId={themeId}
                  emojiEnabled={emojiEnabled}
                />
                {expectedMove && (
                  <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
                    <div className="bg-white/90 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-extrabold text-slate-700 border border-slate-200 shadow-sm">
                      Gợi ý hiện tại: Bấm{' '}
                      <span className="text-amber-600">{expectedMove}</span> —{' '}
                      {MOVE_INFO[expectedMove].kidName}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 toy-card rounded-3xl p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-slate-800 mb-2">
                  Bảng Xoay Thực Hành Từng Tầng
                </h3>
                <MoveControls
                  onMove={handleUserPracticeMove}
                  highlightedMove={expectedMove}
                  disabled={isDemo || isReverting || (guidedRun?.done ?? true)}
                  size={3}
                  showMiddleSlices={false}
                />
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs font-bold text-amber-900">
                💡 Mẹo: Nếu bé muốn tập riêng <strong>Tầng 2</strong> hoặc <strong>Tầng 3</strong> nhanh hơn, bé có thể bấm nút <strong>"Tự Chạy Hết Chặng Này"</strong> để máy đi qua Tầng 1 trước nhé!
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
