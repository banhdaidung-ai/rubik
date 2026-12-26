import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import { applyMove, applyMoves, createSolvedCube, invertMove } from '../cube/cubeLogic';
import { LESSONS } from '../cube/lessons';
import type { RubikLesson } from '../cube/lessons';
import { MOVE_INFO } from '../cube/types';
import type { CubieState, Move } from '../cube/types';
import { sound } from '../utils/sound';
import { voice } from '../utils/voice';
import { MoveControls } from './MoveControls';
import { RealLayersMode } from './RealLayersMode';
import { RubikCanvas } from './RubikCanvas';
import type { RubikCanvasHandle } from './RubikCanvas';

interface LearnModeProps {
  themeId: string;
  emojiEnabled: boolean;
  completedLessons: string[];
  onLessonCompleted: (lessonId: string, starsReward: number) => void;
}

export const LearnMode: React.FC<LearnModeProps> = ({
  themeId,
  emojiEnabled,
  completedLessons,
  onLessonCompleted,
}) => {
  const [learnTab, setLearnTab] = useState<'real-layers' | 'lessons'>('real-layers');
  const [selectedId, setSelectedId] = useState<string>(LESSONS[0].id);
  const lesson: RubikLesson = useMemo(
    () => LESSONS.find((l) => l.id === selectedId) ?? LESSONS[0],
    [selectedId]
  );

  const buildInitialState = useCallback((les: RubikLesson): CubieState[] => {
    return applyMoves(createSolvedCube(les.size), les.setupMoves);
  }, []);

  const [cubies, setCubies] = useState<CubieState[]>(() =>
    buildInitialState(LESSONS[0])
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const [isRevertingWrong, setIsRevertingWrong] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'good' | 'wrong' | 'done';
    text: string;
  }>({
    type: 'info',
    text: LESSONS[0].stepNotes[0],
  });

  const canvasRef = useRef<RubikCanvasHandle | null>(null);
  const timersRef = useRef<number[]>([]);
  const cubiesRef = useRef(cubies);
  cubiesRef.current = cubies;

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const resetLesson = useCallback(
    (targetLesson: RubikLesson) => {
      clearTimers();
      setIsDemoPlaying(false);
      setIsRevertingWrong(false);
      const startState = buildInitialState(targetLesson);
      setCubies(startState);
      setStepIndex(0);
      setFeedback({
        type: 'info',
        text: targetLesson.stepNotes[0],
      });
      canvasRef.current?.syncState(startState, targetLesson.size);
      canvasRef.current?.resetCamera();
    },
    [buildInitialState]
  );

  const handleSelectLesson = (les: RubikLesson) => {
    sound.playPop();
    setSelectedId(les.id);
    resetLesson(les);
    voice.speak(`${les.title}. ${les.stepNotes[0]}`);
  };

  const isFinished = stepIndex >= lesson.targetMoves.length;
  const expectedMove: Move | null =
    !isFinished && !isDemoPlaying && !isRevertingWrong
      ? lesson.targetMoves[stepIndex]
      : null;

  const handleWatchDemo = () => {
    if (isDemoPlaying || isRevertingWrong) return;
    sound.playPop();
    clearTimers();

    const startState = buildInitialState(lesson);
    setCubies(startState);
    setStepIndex(0);
    setIsDemoPlaying(true);
    setFeedback({
      type: 'info',
      text: '👀 Bé cùng quan sát máy làm mẫu nhé...',
    });
    canvasRef.current?.syncState(startState, lesson.size);

    let working = startState;
    const delayPerStep = 780;

    lesson.targetMoves.forEach((m, idx) => {
      const tId = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 340);
        working = applyMove(working, m);
        setCubies(working);
        setStepIndex(idx + 1);
        setFeedback({
          type: 'info',
          text: `👀 Mẫu bước ${idx + 1}/${lesson.targetMoves.length}: ${lesson.stepNotes[idx]}`,
        });

        if (idx === lesson.targetMoves.length - 1) {
          const resetId = window.setTimeout(() => {
            resetLesson(lesson);
            setFeedback({
              type: 'good',
              text: '✨ Đến lượt bé tự thử ngay nào! Bấm nút nhấp nháy hoặc kéo trên khối 3D nhé!',
            });
          }, 1100);
          timersRef.current.push(resetId);
        }
      }, idx * delayPerStep + 350);
      timersRef.current.push(tId);
    });
  };

  const handlePracticeMove = useCallback(
    (move: Move) => {
      if (isDemoPlaying || isRevertingWrong || isFinished) return;
      const target = lesson.targetMoves[stepIndex];

      if (move === target) {
        sound.playStepCorrect();
        canvasRef.current?.animateMove(move, 220);
        const nextCubies = applyMove(cubiesRef.current, move);
        setCubies(nextCubies);
        const nextIdx = stepIndex + 1;
        setStepIndex(nextIdx);

        if (nextIdx >= lesson.targetMoves.length) {
          setFeedback({
            type: 'done',
            text: `🎉 Hoan hô! Bé đã thuộc bài "${lesson.title}" và nhận thưởng +${lesson.starsReward} ⭐!`,
          });
          sound.playVictory();
          voice.speak(`Hoan hô! Bé đã hoàn thành bài ${lesson.title}!`);
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
          onLessonCompleted(lesson.id, lesson.starsReward);
        } else {
          setFeedback({
            type: 'good',
            text: `👏 Chính xác! Tiếp theo: ${lesson.stepNotes[nextIdx]}`,
          });
          voice.speak(lesson.stepNotes[nextIdx]);
        }
      } else {
        // Gentle bounce back so a 6-10yo child never gets stuck in a scrambled mess!
        sound.playWrong();
        voice.speak(`Ối nhầm rồi, bước này bé bấm ${target}, ${MOVE_INFO[target].kidName} nhé!`);
        setIsRevertingWrong(true);
        canvasRef.current?.animateMove(move, 160);
        setFeedback({
          type: 'wrong',
          text: `😅 Ối, bé vừa bấm ${move}! Bước đúng là ${target} (${MOVE_INFO[target].kidName}). Máy xoay lại giúp bé thử tiếp nhé!`,
        });
        const undoId = window.setTimeout(() => {
          canvasRef.current?.animateMove(invertMove(move), 180);
          const doneId = window.setTimeout(() => {
            setIsRevertingWrong(false);
          }, 220);
          timersRef.current.push(doneId);
        }, 360);
        timersRef.current.push(undoId);
      }
    },
    [
      isDemoPlaying,
      isFinished,
      isRevertingWrong,
      lesson,
      onLessonCompleted,
      stepIndex,
    ]
  );

  const nextLesson = useMemo(() => {
    const idx = LESSONS.findIndex((l) => l.id === lesson.id);
    return idx >= 0 && idx < LESSONS.length - 1 ? LESSONS[idx + 1] : null;
  }, [lesson.id]);

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-navigation: Real-World Layers vs 12 Formula Lessons */}
      <div className="toy-card rounded-3xl p-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            setLearnTab('real-layers');
          }}
          className={`toy-btn flex-1 py-2.5 px-4 rounded-2xl border-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
            learnTab === 'real-layers'
              ? 'bg-emerald-500 text-white border-emerald-700'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          Giải Các Tầng Trong Thực Tế (Tầng 1 → Tầng 2 → Tầng 3)
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playPop();
            setLearnTab('lessons');
          }}
          className={`toy-btn flex-1 py-2.5 px-4 rounded-2xl border-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
            learnTab === 'lessons'
              ? 'bg-violet-500 text-white border-violet-700'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          12 Bài Học Công Thức Từng Bước ({completedLessons.length}/{LESSONS.length})
        </button>
      </div>

      {learnTab === 'real-layers' ? (
        <RealLayersMode
          themeId={themeId}
          emojiEnabled={emojiEnabled}
          onPracticeCompleted={onLessonCompleted}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Lesson Roadmap List */}
      <div className="lg:col-span-4 toy-card rounded-3xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-slate-800">
            🎓 Lộ Trình Học Giải
          </h2>
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
            {completedLessons.length}/{LESSONS.length} bài
          </span>
        </div>

        <div className="flex flex-col gap-2 max-h-[560px] overflow-y-auto pr-1">
          {LESSONS.map((item) => {
            const active = item.id === lesson.id;
            const done = completedLessons.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectLesson(item)}
                className={`w-full text-left p-3 rounded-2xl border-2 transition-all flex items-center gap-3 cursor-pointer ${
                  active
                    ? 'bg-sky-50 border-sky-400 shadow-sm'
                    : 'bg-white border-slate-100 hover:border-slate-300'
                }`}
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0 shadow-xs"
                  style={{ backgroundColor: `${item.badgeColor}20` }}
                >
                  {item.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-black uppercase text-slate-400">
                      Bài {item.order} • {item.size}×{item.size}
                    </span>
                    {done && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                  </div>
                  <div className="font-extrabold text-sm text-slate-800 truncate">
                    {item.title}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 truncate">
                    {item.subtitle}
                  </div>
                </div>
                <div className="text-xs font-extrabold text-amber-600 flex items-center gap-0.5 shrink-0">
                  +{item.starsReward}
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Interactive 3D Practice Studio */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Story & Step Progress Card */}
        <div className="toy-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-4xl">{lesson.emoji}</span>
              <div>
                <div className="text-xs font-black uppercase text-sky-600">
                  Bài {lesson.order} • Khối {lesson.size}×{lesson.size}
                </div>
                <h3 className="font-display font-bold text-xl text-slate-900">
                  {lesson.title}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isDemoPlaying}
                onClick={handleWatchDemo}
                className="toy-btn bg-indigo-500 hover:bg-indigo-600 text-white border-2 border-indigo-700 rounded-2xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Xem Máy Làm Mẫu
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  resetLesson(lesson);
                }}
                className="toy-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-2 border-slate-200 rounded-2xl px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Tập Lại
              </button>
            </div>
          </div>

          <p className="text-sm font-semibold text-slate-700 bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5">
            {lesson.story}
          </p>

          {/* Formula Sequence Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-slate-500 mr-1">
              Công thức:
            </span>
            {lesson.targetMoves.map((m, idx) => {
              const completed = idx < stepIndex;
              const current = idx === stepIndex && !isFinished;
              return (
                <div
                  key={`${m}-${idx}`}
                  className={`px-3 py-1.5 rounded-xl font-black text-sm border-2 transition-all ${
                    completed
                      ? 'bg-emerald-500 text-white border-emerald-600'
                      : current
                      ? 'bg-yellow-300 text-slate-900 border-yellow-500 scale-110 shadow-sm'
                      : 'bg-slate-100 text-slate-400 border-slate-200'
                  }`}
                >
                  {completed ? `✓ ${m}` : m}
                </div>
              );
            })}
          </div>

          {/* Live Feedback Banner */}
          <div
            className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold border-2 flex items-center justify-between gap-3 ${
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
            {isFinished && nextLesson && (
              <button
                type="button"
                onClick={() => handleSelectLesson(nextLesson)}
                className="toy-btn bg-emerald-500 text-white border-2 border-emerald-700 px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                Bài tiếp
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Interactive 3D + Move Buttons side by side */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 toy-card rounded-3xl overflow-hidden">
            <div className="cube-stage-bg h-[320px] sm:h-[360px] w-full relative">
              <RubikCanvas
                ref={canvasRef}
                size={lesson.size}
                initialCubies={cubies}
                hintMove={expectedMove}
                interactive={!isDemoPlaying && !isRevertingWrong && !isFinished}
                onUserMove={handlePracticeMove}
                themeId={themeId}
                emojiEnabled={emojiEnabled}
              />
              {expectedMove && (
                <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
                  <div className="bg-white/90 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-extrabold text-slate-700 border border-slate-200 shadow-sm">
                    Bước {stepIndex + 1}/{lesson.targetMoves.length}: Bấm{' '}
                    <span className="text-amber-600">{expectedMove}</span> ({MOVE_INFO[expectedMove].kidName})
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-5 toy-card rounded-3xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-slate-500 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Bấm nút đang phát sáng để xoay:
              </div>
              <MoveControls
                onMove={handlePracticeMove}
                highlightedMove={expectedMove}
                disabled={isDemoPlaying || isRevertingWrong || isFinished}
                compact
                size={lesson.size}
                showMiddleSlices={false}
              />
            </div>

            <div className="bg-violet-50 border border-violet-200 rounded-2xl p-3 text-xs font-bold text-violet-900">
              💡 <span className="font-black">Mẹo dễ nhớ:</span> {lesson.tip}
            </div>
          </div>
        </div>
      </div>
    </div>
      )}
    </div>
  );
};
