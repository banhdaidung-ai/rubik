import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Bot,
  Camera,
  Eye,
  Flag,
  Lightbulb,
  Palette,
  Play,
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
import { ART_PATTERNS } from '../cube/themes';
import type { ArtPattern } from '../cube/themes';
import { MOVE_INFO } from '../cube/types';
import type { CubeSize, CubieState, Move } from '../cube/types';
import { sound } from '../utils/sound';
import { voice } from '../utils/voice';
import { CubeNet2D } from './CubeNet2D';
import { MoveControls } from './MoveControls';
import { PyraminxSection } from './PyraminxSection';
import { RubikCanvas } from './RubikCanvas';
import type { RubikCanvasHandle } from './RubikCanvas';

interface PlayModeProps {
  themeId: string;
  emojiEnabled: boolean;
  completedPatterns: string[];
  onMoveExecuted: () => void;
  onCubeSolved: (size: CubeSize, movesCount: number, usedAutoSolve: boolean) => void;
  onPyraminxSolved: (usedAutoSolve: boolean) => void;
  onRobotRaceWon: (botLabel: string) => void;
  onPatternCompleted: (patternId: string, starsReward: number) => void;
}

type Difficulty = 'easy' | 'medium' | 'hard';
type SubMode = 'free' | 'race' | 'pattern';
type RobotTier = 'turtle' | 'fox' | 'flash';

const DIFFICULTY_STEPS: Record<Difficulty, { label: string; steps: number; emoji: string }> = {
  easy: { label: 'Dễ (4 bước)', steps: 4, emoji: '🐣' },
  medium: { label: 'Vừa (8 bước)', steps: 8, emoji: '🦊' },
  hard: { label: 'Thử thách (15 bước)', steps: 15, emoji: '🦁' },
};

const ROBOT_TIERS: Record<
  RobotTier,
  { name: string; emoji: string; scrambleSteps: number; msPerStep: number }
> = {
  turtle: { name: 'Rùa Con', emoji: '🐢', scrambleSteps: 4, msPerStep: 4200 },
  fox: { name: 'Cáo Nhanh', emoji: '🦊', scrambleSteps: 6, msPerStep: 2700 },
  flash: { name: 'Siêu Robot', emoji: '⚡', scrambleSteps: 9, msPerStep: 1700 },
};

export const PlayMode: React.FC<PlayModeProps> = ({
  themeId,
  emojiEnabled,
  completedPatterns,
  onMoveExecuted,
  onCubeSolved,
  onPyraminxSolved,
  onRobotRaceWon,
  onPatternCompleted,
}) => {
  const [puzzleKind, setPuzzleKind] = useState<'cube' | 'pyraminx'>('cube');
  const [size, setSize] = useState<CubeSize>(3);
  const [subMode, setSubMode] = useState<SubMode>('free');

  const [cubies, setCubies] = useState<CubieState[]>(() => createSolvedCube(3));
  const [history, setHistory] = useState<Move[]>([]);
  const [userMoves, setUserMoves] = useState<Move[]>([]);
  const [hasScrambled, setHasScrambled] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showNet, setShowNet] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isAutoSolving, setIsAutoSolving] = useState(false);
  const [solvedBanner, setSolvedBanner] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');

  // Robot Race state
  const [robotTier, setRobotTier] = useState<RobotTier>('turtle');
  const [raceStatus, setRaceStatus] = useState<'idle' | 'racing' | 'won' | 'lost'>('idle');
  const [robotPct, setRobotPct] = useState<number>(0);

  // Pattern Lab state (3x3)
  const [selectedPatternId, setSelectedPatternId] = useState<string>(ART_PATTERNS[0].id);
  const [patternStep, setPatternStep] = useState<number | null>(null);

  const canvasRef = useRef<RubikCanvasHandle | null>(null);
  const cubiesRef = useRef(cubies);
  cubiesRef.current = cubies;
  const historyRef = useRef(history);
  historyRef.current = history;
  const timersRef = useRef<number[]>([]);
  const raceIntervalRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (raceIntervalRef.current) {
      window.clearInterval(raceIntervalRef.current);
      raceIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const solved = useMemo(() => isCubeSolved(cubies), [cubies]);
  const solutionMoves = useMemo(() => getSolutionFromHistory(history), [history]);

  const activePattern: ArtPattern = useMemo(
    () => ART_PATTERNS.find((p) => p.id === selectedPatternId) ?? ART_PATTERNS[0],
    [selectedPatternId]
  );

  // Determine 3D hint move across Free/Race mode vs Pattern mode
  const nextHintMove: Move | null = useMemo(() => {
    if (subMode === 'pattern' && patternStep !== null) {
      return patternStep < activePattern.moves.length
        ? activePattern.moves[patternStep]
        : null;
    }
    if (showHint && !solved && solutionMoves.length > 0) {
      return solutionMoves[0];
    }
    return null;
  }, [activePattern.moves, patternStep, showHint, solved, solutionMoves, subMode]);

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

      // Pattern practice guided mode
      if (subMode === 'pattern' && patternStep !== null) {
        const expected = activePattern.moves[patternStep];
        if (!expected) return;
        if (move !== expected) {
          sound.playWrong();
          voice.speak(`Bước này bé bấm ${expected}, ${MOVE_INFO[expected].kidName} nhé!`);
          return;
        }
        sound.playStepCorrect();
        canvasRef.current?.animateMove(move, 200);
        const nextCubies = applyMove(cubiesRef.current, move);
        setCubies(nextCubies);
        setHistory((p) => simplifyMoves([...p, move]));
        onMoveExecuted();

        const nextStep = patternStep + 1;
        if (nextStep >= activePattern.moves.length) {
          setPatternStep(null);
          fireCelebration();
          setSolvedBanner({
            title: `${activePattern.emoji} Xếp xong mẫu "${activePattern.name}"!`,
            subtitle: `Đẹp quá! Bé nhận thưởng +${activePattern.starsReward} ⭐`,
          });
          voice.speak(`Tuyệt đẹp! Bé đã xếp xong mẫu ${activePattern.name}!`);
          onPatternCompleted(activePattern.id, activePattern.starsReward);
        } else {
          setPatternStep(nextStep);
          voice.speak(MOVE_INFO[activePattern.moves[nextStep]].directionHint);
        }
        return;
      }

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

      // Check win in Robot Race!
      if (subMode === 'race' && raceStatus === 'racing' && isCubeSolved(nextCubies)) {
        if (raceIntervalRef.current) {
          window.clearInterval(raceIntervalRef.current);
          raceIntervalRef.current = null;
        }
        setRaceStatus('won');
        setHasScrambled(false);
        setShowHint(false);
        const bot = ROBOT_TIERS[robotTier];
        setSolvedBanner({
          title: `🏆 Bé thắng ${bot.emoji} ${bot.name} rồi!`,
          subtitle: 'Quá nhanh quá nguy hiểm! Nhận thưởng lớn +30 ⭐',
        });
        fireCelebration();
        voice.speak(`Hoan hô! Bé đã về đích trước ${bot.name}!`);
        onRobotRaceWon(bot.name);
        return;
      }

      if (hasScrambled && isCubeSolved(nextCubies)) {
        setHasScrambled(false);
        setShowHint(false);
        const totalSteps = isUndo ? userMoves.length : userMoves.length + 1;
        const stars = size === 3 ? 25 : 15;
        setSolvedBanner({
          title: 'Hoan hô! Bé giải xong Rubik rồi!',
          subtitle: `Hoàn thành trong ${totalSteps} bước • Nhận +${stars} ⭐`,
        });
        fireCelebration();
        voice.speak('Hoan hô! Bé giải xong khối Rubik rồi!');
        onCubeSolved(size, totalSteps, false);
      } else if (showHint && nextHistory.length > 0) {
        const nextSol = getSolutionFromHistory(nextHistory);
        if (nextSol[0]) {
          voice.speak(MOVE_INFO[nextSol[0]].directionHint);
        }
      }
    },
    [
      activePattern,
      hasScrambled,
      isBusy,
      onCubeSolved,
      onMoveExecuted,
      onPatternCompleted,
      onRobotRaceWon,
      patternStep,
      raceStatus,
      robotTier,
      showHint,
      size,
      subMode,
      userMoves.length,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (puzzleKind !== 'cube') return;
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
  }, [applySingleUserMove, puzzleKind, size]);

  const handleReset = useCallback(
    (targetSize: CubeSize = size) => {
      clearTimers();
      setIsBusy(false);
      setIsAutoSolving(false);
      setRaceStatus('idle');
      setRobotPct(0);
      setPatternStep(null);
      const fresh = createSolvedCube(targetSize);
      setCubies(fresh);
      setHistory([]);
      setUserMoves([]);
      setHasScrambled(false);
      setShowHint(false);
      setSolvedBanner(null);
      canvasRef.current?.syncState(fresh, targetSize);
    },
    [clearTimers, size]
  );

  const handleChangeSize = (newSize: CubeSize) => {
    sound.playPop();
    setPuzzleKind('cube');
    setSize(newSize);
    if (newSize === 2 && subMode === 'pattern') {
      setSubMode('free');
    }
    handleReset(newSize);
  };

  const handleScramble = (diff: Difficulty = difficulty) => {
    if (isBusy) return;
    sound.playPop();
    clearTimers();
    setDifficulty(diff);
    setSolvedBanner(null);
    setShowHint(false);
    setPatternStep(null);
    setIsBusy(true);

    const steps = DIFFICULTY_STEPS[diff].steps;
    const scrambleMoves = generateScramble(size, steps);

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
      }, idx * stepDelay + 50);
      timersRef.current.push(id);
    });
  };

  const handleStartRobotRace = () => {
    if (isBusy) return;
    sound.playPop();
    clearTimers();
    setSolvedBanner(null);
    setShowHint(false);
    setIsBusy(true);
    setRaceStatus('idle');
    setRobotPct(0);

    const bot = ROBOT_TIERS[robotTier];
    const scrambleMoves = generateScramble(size, bot.scrambleSteps);

    let working = createSolvedCube(size);
    canvasRef.current?.syncState(working, size);
    setCubies(working);
    setHistory([]);
    setUserMoves([]);

    scrambleMoves.forEach((m, idx) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 110);
        working = applyMove(working, m);
        setCubies(working);
        setHistory((prev) => simplifyMoves([...prev, m]));

        if (idx === scrambleMoves.length - 1) {
          const goId = window.setTimeout(() => {
            setIsBusy(false);
            setHasScrambled(true);
            setRaceStatus('racing');
            sound.playTimerBeep(true);
            voice.speak(`Cuộc đua với ${bot.name} bắt đầu!`);

            const totalMs = bot.scrambleSteps * bot.msPerStep;
            const startedAt = performance.now();
            raceIntervalRef.current = window.setInterval(() => {
              const pct = Math.min(
                100,
                Math.round(((performance.now() - startedAt) / totalMs) * 100)
              );
              setRobotPct(pct);
              if (pct >= 100) {
                if (raceIntervalRef.current) {
                  window.clearInterval(raceIntervalRef.current);
                  raceIntervalRef.current = null;
                }
                setRaceStatus('lost');
                sound.playWrong();
                voice.speak(`${bot.name} về đích trước mất rồi! Bé đua lại phục thù nhé!`);
              }
            }, 120);
          }, 250);
          timersRef.current.push(goId);
        }
      }, idx * 120 + 40);
      timersRef.current.push(id);
    });
  };

  const handleStartPatternPractice = (pat: ArtPattern) => {
    if (isBusy) return;
    sound.playPop();
    handleReset(3);
    setSize(3);
    setSelectedPatternId(pat.id);
    setPatternStep(0);
    voice.speak(
      `Cùng xếp mẫu ${pat.name}! Bước 1: ${MOVE_INFO[pat.moves[0]].directionHint}`
    );
  };

  const handleAutoPlayPattern = (pat: ArtPattern) => {
    if (isBusy) return;
    sound.playPop();
    clearTimers();
    setSize(3);
    setSelectedPatternId(pat.id);
    setPatternStep(null);
    setSolvedBanner(null);
    setIsBusy(true);

    let working = createSolvedCube(3);
    canvasRef.current?.syncState(working, 3);
    setCubies(working);
    setHistory([]);

    pat.moves.forEach((m, idx) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 210);
        working = applyMove(working, m);
        setCubies(working);
        setHistory((prev) => simplifyMoves([...prev, m]));

        if (idx === pat.moves.length - 1) {
          const doneId = window.setTimeout(() => {
            setIsBusy(false);
            sound.playVictory();
            setSolvedBanner({
              title: `${pat.emoji} Mẫu "${pat.name}" hoàn tất!`,
              subtitle: 'Bé thử bấm "Tự xếp" để tự tay làm lại mẫu này nhé!',
            });
          }, 240);
          timersRef.current.push(doneId);
        }
      }, idx * 250 + 50);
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
    setRaceStatus('idle');
    setPatternStep(null);
    setIsBusy(true);
    setIsAutoSolving(true);
    setShowHint(false);

    let workingCubies = cubiesRef.current;
    const stepDelay = 260;

    plan.forEach((m, idx) => {
      const id = window.setTimeout(() => {
        sound.playTwist();
        canvasRef.current?.animateMove(m, 210);
        workingCubies = applyMove(workingCubies, m);
        setCubies(workingCubies);
        setHistory((prev) => simplifyMoves([...prev, m]));

        if (idx === plan.length - 1) {
          const doneId = window.setTimeout(() => {
            setIsBusy(false);
            setIsAutoSolving(false);
            setHasScrambled(false);
            setSolvedBanner({
              title: 'Robot đã giải xong rồi!',
              subtitle: `Hoàn thành trong ${plan.length} bước • +5 ⭐`,
            });
            sound.playVictory();
            onCubeSolved(size, plan.length, true);
          }, 250);
          timersRef.current.push(doneId);
        }
      }, idx * stepDelay + 50);
      timersRef.current.push(id);
    });
  };

  if (puzzleKind === 'pyraminx') {
    return (
      <PyraminxSection
        onMoveExecuted={onMoveExecuted}
        onPyraminxSolved={onPyraminxSolved}
        onSwitchBackToCube={(sz) => handleChangeSize(sz)}
      />
    );
  }

  const botInfo = ROBOT_TIERS[robotTier];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left/Center: 3D Interactive Stage */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <div className="toy-card rounded-3xl overflow-hidden relative">
          {/* Top toolbar inside 3D card */}
          <div className="px-4 py-3 bg-white/90 border-b-2 border-slate-100 flex flex-wrap items-center justify-between gap-2">
            {/* 2x2 vs 3x3 vs Pyraminx toggle */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl gap-1">
              <button
                type="button"
                onClick={() => handleChangeSize(2)}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  size === 2
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2×2
              </button>
              <button
                type="button"
                onClick={() => handleChangeSize(3)}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  size === 3
                    ? 'bg-violet-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                3×3
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  clearTimers();
                  setPuzzleKind('pyraminx');
                }}
                className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-slate-600 hover:text-emerald-700 cursor-pointer"
              >
                🔺 Tam Giác
              </button>
            </div>

            {/* Status pills & quick camera tools */}
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                Bước: {userMoves.length}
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

          {/* Live Robot Race Track bar if in Race mode */}
          {subMode === 'race' && raceStatus !== 'idle' && (
            <div className="px-4 py-2.5 bg-orange-50 border-b border-orange-200 flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-orange-900">
                  {botInfo.emoji} Tiến độ của {botInfo.name}: {robotPct}%
                </span>
                <span className="text-sky-700">
                  {raceStatus === 'racing' && '🏃 Bé cố lên!!'}
                  {raceStatus === 'won' && '🏆 Bé thắng rồi!'}
                  {raceStatus === 'lost' && '😅 Robot về đích trước!'}
                </span>
              </div>
              <div className="h-3 bg-white rounded-full overflow-hidden border border-orange-300">
                <div
                  className="h-full bg-gradient-to-r from-orange-400 to-rose-500 transition-all duration-150"
                  style={{ width: `${robotPct}%` }}
                />
              </div>
            </div>
          )}

          {/* 3D Canvas Viewport */}
          <div className="cube-stage-bg relative h-[360px] sm:h-[430px] w-full">
            <RubikCanvas
              ref={canvasRef}
              size={size}
              initialCubies={cubies}
              hintMove={nextHintMove}
              interactive={!isBusy}
              onUserMove={(m) => applySingleUserMove(m)}
              themeId={themeId}
              emojiEnabled={emojiEnabled}
            />

            {/* Floating instruction helper */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <div className="bg-white/85 backdrop-blur px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 shadow-sm border border-slate-200/70">
                👆 Kéo lên khối để xoay mặt (cả dãy giữa!) • Kéo nền để xoay góc nhìn
              </div>
              {isAutoSolving && (
                <div className="bg-indigo-600 text-white px-3 py-1.5 rounded-full text-xs font-extrabold shadow animate-pulse">
                  🤖 Robot đang xoay...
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
                      {subMode === 'pattern' && patternStep !== null
                        ? `Xếp mẫu "${activePattern.name}" — Bước ${patternStep + 1}/${activePattern.moves.length}`
                        : `Gợi ý bước tiếp theo (còn ${solutionMoves.length} bước)`}
                    </div>
                    <div className="text-sm font-extrabold">
                      Bấm nút{' '}
                      <span className="px-1.5 py-0.5 rounded bg-white mx-0.5">
                        {nextHintMove}
                      </span>{' '}
                      — {MOVE_INFO[nextHintMove].directionHint}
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
                      {solvedBanner.title}
                    </div>
                    <div className="text-xs font-bold text-emerald-50 mt-0.5">
                      {solvedBanner.subtitle}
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
              <CubeNet2D
                cubies={cubies}
                size={size}
                compact
                themeId={themeId}
                emojiEnabled={emojiEnabled}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right: Mode Selector + Kid-friendly Actions & Move Controls */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="toy-card rounded-3xl p-4 flex flex-col gap-3">
          {/* Sub-mode switcher: Free Play vs Robot Race vs Pattern Lab */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setSubMode('free');
                setPatternStep(null);
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                subMode === 'free'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Tự Do
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setSubMode('race');
                setPatternStep(null);
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                subMode === 'race'
                  ? 'bg-white text-orange-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              Đua Robot
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                if (size !== 3) handleChangeSize(3);
                setSubMode('pattern');
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                subMode === 'pattern'
                  ? 'bg-white text-pink-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Xếp Mẫu
            </button>
          </div>

          {/* SUBMODE 1: FREE PLAY */}
          {subMode === 'free' && (
            <>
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
                    const next = !showHint;
                    setShowHint(next);
                    if (next && solutionMoves[0]) {
                      voice.speak(MOVE_INFO[solutionMoves[0]].directionHint);
                    }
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
            </>
          )}

          {/* SUBMODE 2: ROBOT RACE */}
          {subMode === 'race' && (
            <div className="flex flex-col gap-2.5">
              <div className="text-xs font-extrabold text-slate-600">
                Chọn đối thủ Robot để thi giải nhanh (+30 ⭐ khi thắng):
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ROBOT_TIERS) as RobotTier[]).map((t) => {
                  const b = ROBOT_TIERS[t];
                  const active = robotTier === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={isBusy || raceStatus === 'racing'}
                      onClick={() => {
                        sound.playPop();
                        setRobotTier(t);
                      }}
                      className={`toy-btn rounded-2xl p-2 border-2 flex flex-col items-center cursor-pointer ${
                        active
                          ? 'bg-orange-500 text-white border-orange-700'
                          : 'bg-orange-50 text-orange-900 border-orange-200'
                      }`}
                    >
                      <span className="text-xl">{b.emoji}</span>
                      <span className="text-xs font-extrabold">{b.name}</span>
                      <span className="text-[10px] opacity-80">
                        {b.scrambleSteps} bước
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartRobotRace}
                  className="toy-btn bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-2 border-emerald-700 rounded-2xl py-2.5 px-3 font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                  {raceStatus === 'racing' ? 'Đua Lại!' : 'Bắt Đầu Đua!'}
                </button>

                <button
                  type="button"
                  disabled={isBusy || solved}
                  onClick={() => {
                    sound.playPop();
                    setShowHint((v) => !v);
                  }}
                  className="toy-btn bg-amber-100 text-amber-900 border-2 border-amber-300 rounded-2xl py-2.5 px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4" />
                  {showHint ? 'Tắt Trợ Giúp' : 'Trợ Giúp Nhẹ'}
                </button>
              </div>
            </div>
          )}

          {/* SUBMODE 3: ART PATTERN LAB (3x3) */}
          {subMode === 'pattern' && (
            <div className="flex flex-col gap-2 max-h-[210px] overflow-y-auto pr-1">
              {ART_PATTERNS.map((pat) => {
                const done = completedPatterns.includes(pat.id);
                const active = pat.id === selectedPatternId;
                return (
                  <div
                    key={pat.id}
                    className={`rounded-2xl p-2.5 border-2 flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-pink-50 border-pink-400'
                        : 'bg-white border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl">{pat.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 truncate">
                          {pat.name} {done && '✓'}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 truncate">
                          {pat.moves.length} bước • +{pat.starsReward} ⭐
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAutoPlayPattern(pat)}
                        className="toy-btn bg-indigo-100 text-indigo-800 border border-indigo-200 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Mẫu
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartPatternPractice(pat)}
                        className="toy-btn bg-pink-500 text-white border border-pink-700 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer"
                      >
                        Tự Xếp
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Secondary utility actions */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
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
              onClick={() => {
                sound.playPop();
                handleReset();
              }}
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
