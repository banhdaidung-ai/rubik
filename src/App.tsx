import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  GraduationCap,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AchievementsView } from './components/AchievementsView';
import { LearnMode } from './components/LearnMode';
import { PlayMode } from './components/PlayMode';
import { TimerMode } from './components/TimerMode';
import type { CubeSize } from './cube/types';
import {
  computeNewBadges,
  loadProgress,
  saveProgress,
} from './store/progress';
import type {
  BadgeDef,
  ProgressState,
  TimerRecord,
} from './store/progress';
import { sound } from './utils/sound';

type Tab = 'play' | 'learn' | 'timer' | 'badges';

const NAV_ITEMS: {
  id: Tab;
  label: string;
  icon: React.ReactNode;
  activeBg: string;
}[] = [
  {
    id: 'play',
    label: 'Chơi 3D',
    icon: <Box className="w-4 h-4 sm:w-5 sm:h-5" />,
    activeBg: 'bg-sky-500 text-white border-sky-700',
  },
  {
    id: 'learn',
    label: 'Học Giải',
    icon: <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />,
    activeBg: 'bg-emerald-500 text-white border-emerald-700',
  },
  {
    id: 'timer',
    label: 'Bấm Giờ',
    icon: <Timer className="w-4 h-4 sm:w-5 sm:h-5" />,
    activeBg: 'bg-orange-500 text-white border-orange-700',
  },
  {
    id: 'badges',
    label: 'Thành Tích',
    icon: <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />,
    activeBg: 'bg-violet-500 text-white border-violet-700',
  },
];

export function App() {
  const [tab, setTab] = useState<Tab>('play');
  const [soundOn, setSoundOn] = useState(true);
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [badgeToast, setBadgeToast] = useState<BadgeDef | null>(null);

  const updateProgress = useCallback(
    (updater: (prev: ProgressState) => ProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        const newlyUnlocked = computeNewBadges(next);
        const finalState: ProgressState =
          newlyUnlocked.length > 0
            ? {
                ...next,
                unlockedBadges: [
                  ...next.unlockedBadges,
                  ...newlyUnlocked.map((b) => b.id),
                ],
                stars: next.stars + newlyUnlocked.length * 10,
              }
            : next;

        saveProgress(finalState);
        if (newlyUnlocked.length > 0) {
          setBadgeToast(newlyUnlocked[0]);
        }
        return finalState;
      });
    },
    []
  );

  useEffect(() => {
    if (!badgeToast) return;
    const id = window.setTimeout(() => setBadgeToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [badgeToast]);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    sound.enabled = next;
    if (next) sound.playPop();
  };

  const handleMoveExecuted = useCallback(() => {
    updateProgress((prev) => ({
      ...prev,
      totalMoves: prev.totalMoves + 1,
    }));
  }, [updateProgress]);

  const handleCubeSolved = useCallback(
    (size: CubeSize, _movesCount: number, usedAutoSolve: boolean) => {
      updateProgress((prev) => ({
        ...prev,
        stars: prev.stars + (usedAutoSolve ? 5 : size === 3 ? 25 : 15),
        solves2x2:
          !usedAutoSolve && size === 2 ? prev.solves2x2 + 1 : prev.solves2x2,
        solves3x3:
          !usedAutoSolve && size === 3 ? prev.solves3x3 + 1 : prev.solves3x3,
      }));
    },
    [updateProgress]
  );

  const handleLessonCompleted = useCallback(
    (lessonId: string, starsReward: number) => {
      updateProgress((prev) => {
        const alreadyDone = prev.completedLessons.includes(lessonId);
        return {
          ...prev,
          stars: prev.stars + (alreadyDone ? 5 : starsReward),
          completedLessons: alreadyDone
            ? prev.completedLessons
            : [...prev.completedLessons, lessonId],
        };
      });
    },
    [updateProgress]
  );

  const handleSaveTimerRecord = useCallback(
    (record: TimerRecord) => {
      updateProgress((prev) => ({
        ...prev,
        stars: prev.stars + 5,
        timerRecords: [record, ...prev.timerRecords].slice(0, 60),
      }));
    },
    [updateProgress]
  );

  const handleDeleteTimerRecord = useCallback(
    (id: string) => {
      updateProgress((prev) => ({
        ...prev,
        timerRecords: prev.timerRecords.filter((r) => r.id !== id),
      }));
    },
    [updateProgress]
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Cheerful Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-white/88 backdrop-blur-md border-b-2 border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Mascot & Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-500 to-purple-500 p-1.5 shadow-md flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full">
                <rect x="2" y="2" width="10" height="10" rx="2.5" fill="#FF3D3D" />
                <rect x="13" y="2" width="10" height="10" rx="2.5" fill="#FFD600" />
                <rect x="24" y="2" width="10" height="10" rx="2.5" fill="#00C853" />
                <rect x="2" y="13" width="10" height="10" rx="2.5" fill="#2979FF" />
                <rect x="13" y="13" width="10" height="10" rx="2.5" fill="#FFFFFF" />
                <rect x="24" y="13" width="10" height="10" rx="2.5" fill="#FF8A00" />
                <rect x="2" y="24" width="10" height="10" rx="2.5" fill="#FFD600" />
                <rect x="13" y="24" width="10" height="10" rx="2.5" fill="#00C853" />
                <rect x="24" y="24" width="10" height="10" rx="2.5" fill="#FF3D3D" />
                {/* Cute smiling eyes on center white tile */}
                <circle cx="16.3" cy="17.2" r="1.1" fill="#1E293B" />
                <circle cx="19.7" cy="17.2" r="1.1" fill="#1E293B" />
                <path
                  d="M16.2 19.6 Q18 21.3 19.8 19.6"
                  stroke="#1E293B"
                  strokeWidth="1.2"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <h1 className="font-display font-bold text-xl sm:text-2xl leading-none bg-gradient-to-r from-sky-600 via-violet-600 to-rose-500 bg-clip-text text-transparent">
                Rubik Nhí
              </h1>
              <p className="text-[11px] font-extrabold text-slate-400 hidden sm:block">
                Vừa chơi 3D • Vừa học giải siêu vui
              </p>
            </div>
          </div>

          {/* Main Navigation Tabs */}
          <nav className="flex items-center gap-1.5 sm:gap-2 order-3 md:order-2 w-full md:w-auto justify-center">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setTab(item.id);
                  }}
                  className={`toy-btn flex-1 md:flex-none px-3 sm:px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    active
                      ? item.activeBg
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Star Counter & Sound Toggle */}
          <div className="flex items-center gap-2 order-2 md:order-3">
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setTab('badges');
              }}
              className="flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200 border-2 border-amber-300 px-3 py-1.5 rounded-2xl font-black text-sm text-amber-800 cursor-pointer"
              title="Xem số sao và huy hiệu của bé"
            >
              <Star className="w-4 h-4 fill-amber-400 text-amber-600" />
              <span>{progress.stars}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              title={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className={`p-2 rounded-2xl border-2 cursor-pointer transition-colors ${
                soundOn
                  ? 'bg-sky-50 border-sky-200 text-sky-600 hover:bg-sky-100'
                  : 'bg-slate-100 border-slate-200 text-slate-400'
              }`}
            >
              {soundOn ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5">
        {tab === 'play' && (
          <PlayMode
            onMoveExecuted={handleMoveExecuted}
            onCubeSolved={handleCubeSolved}
          />
        )}
        {tab === 'learn' && (
          <LearnMode
            completedLessons={progress.completedLessons}
            onLessonCompleted={handleLessonCompleted}
          />
        )}
        {tab === 'timer' && (
          <TimerMode
            records={progress.timerRecords}
            onSaveRecord={handleSaveTimerRecord}
            onDeleteRecord={handleDeleteTimerRecord}
          />
        )}
        {tab === 'badges' && <AchievementsView progress={progress} />}
      </main>

      {/* Unlocked Badge Toast */}
      {badgeToast && (
        <div className="fixed bottom-5 right-5 z-50 animate-bounce">
          <div className="bg-gradient-to-r from-amber-400 to-orange-500 text-white px-5 py-3.5 rounded-3xl shadow-2xl border-2 border-white flex items-center gap-3">
            <span className="text-3xl">{badgeToast.emoji}</span>
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-100">
                Mở Khóa Huy Hiệu Mới (+10 ⭐)
              </div>
              <div className="font-display font-bold text-base">
                {badgeToast.title}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
