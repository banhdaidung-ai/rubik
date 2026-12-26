import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Download,
  Flame,
  GraduationCap,
  MessageSquareHeart,
  ShoppingBag,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { AchievementsView } from './components/AchievementsView';
import { LearnMode } from './components/LearnMode';
import { PlayMode } from './components/PlayMode';
import { ShopMode } from './components/ShopMode';
import { SolverMode } from './components/SolverMode';
import { TimerMode } from './components/TimerMode';
import type { CubeSize } from './cube/types';
import {
  DAILY_QUESTS,
  computeNewBadges,
  createFreshProfile,
  getTodayKey,
  loadStore,
  saveStore,
} from './store/progress';
import type {
  BadgeDef,
  MultiProfileStore,
  ProgressState,
  TimerRecord,
} from './store/progress';
import { sound } from './utils/sound';
import { voice } from './utils/voice';

type Tab = 'play' | 'solver' | 'learn' | 'timer' | 'shop' | 'badges';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: {
  id: Tab;
  label: string;
  icon: React.ReactNode;
  activeBg: string;
}[] = [
  {
    id: 'play',
    label: 'Chơi 3D',
    icon: <Box className="w-4 h-4" />,
    activeBg: 'bg-sky-500 text-white border-sky-700',
  },
  {
    id: 'solver',
    label: 'Giải Rubik Thật',
    icon: <Wand2 className="w-4 h-4" />,
    activeBg: 'bg-teal-500 text-white border-teal-700',
  },
  {
    id: 'learn',
    label: 'Học Giải',
    icon: <GraduationCap className="w-4 h-4" />,
    activeBg: 'bg-emerald-500 text-white border-emerald-700',
  },
  {
    id: 'timer',
    label: 'Bấm Giờ',
    icon: <Timer className="w-4 h-4" />,
    activeBg: 'bg-orange-500 text-white border-orange-700',
  },
  {
    id: 'shop',
    label: 'Cửa Hàng',
    icon: <ShoppingBag className="w-4 h-4" />,
    activeBg: 'bg-pink-500 text-white border-pink-700',
  },
  {
    id: 'badges',
    label: 'Thành Tích',
    icon: <Trophy className="w-4 h-4" />,
    activeBg: 'bg-violet-500 text-white border-violet-700',
  },
];

export function App() {
  const [tab, setTab] = useState<Tab>('play');
  const [soundOn, setSoundOn] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  const [store, setStore] = useState<MultiProfileStore>(() => loadStore());
  const [badgeToast, setBadgeToast] = useState<BadgeDef | null>(null);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallTip, setShowInstallTip] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const progress: ProgressState = useMemo(() => {
    return (
      store.profiles.find((p) => p.profileId === store.activeProfileId) ??
      store.profiles[0]
    );
  }, [store]);

  const unclaimedQuestCount = useMemo(() => {
    return DAILY_QUESTS.filter(
      (q) =>
        q.getValue(progress.daily) >= q.target &&
        !progress.daily.claimedIds.includes(q.id)
    ).length;
  }, [progress.daily]);

  const updateActiveProfile = useCallback(
    (updater: (prev: ProgressState) => ProgressState) => {
      setStore((prevStore) => {
        const today = getTodayKey();
        const updatedProfiles = prevStore.profiles.map((prof) => {
          if (prof.profileId !== prevStore.activeProfileId) return prof;
          const ensuredDaily =
            prof.daily.dateKey === today
              ? prof.daily
              : {
                  dateKey: today,
                  movesToday: 0,
                  lessonsOrPatternsToday: 0,
                  solvesOrTimersToday: 0,
                  claimedIds: [],
                };
          const next = updater({ ...prof, daily: ensuredDaily });
          const newlyUnlocked = computeNewBadges(next);
          if (newlyUnlocked.length > 0) {
            setBadgeToast(newlyUnlocked[0]);
            return {
              ...next,
              unlockedBadges: [
                ...next.unlockedBadges,
                ...newlyUnlocked.map((b) => b.id),
              ],
              stars: next.stars + newlyUnlocked.length * 10,
            };
          }
          return next;
        });

        const nextStore: MultiProfileStore = {
          ...prevStore,
          profiles: updatedProfiles,
        };
        saveStore(nextStore);
        return nextStore;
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

  const handleToggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    voice.enabled = next;
    sound.playPop();
    if (next) {
      voice.speak(`Xin chào ${progress.profileName}! Trợ lý giọng nói đã sẵn sàng!`);
    } else {
      voice.stop();
    }
  };

  const handleInstallClick = async () => {
    sound.playPop();
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
    } else {
      setShowInstallTip(true);
    }
  };

  const handleMoveExecuted = useCallback(() => {
    updateActiveProfile((prev) => ({
      ...prev,
      totalMoves: prev.totalMoves + 1,
      daily: {
        ...prev.daily,
        movesToday: prev.daily.movesToday + 1,
      },
    }));
  }, [updateActiveProfile]);

  const handleCubeSolved = useCallback(
    (size: CubeSize, _movesCount: number, usedAutoSolve: boolean) => {
      updateActiveProfile((prev) => ({
        ...prev,
        stars: prev.stars + (usedAutoSolve ? 5 : size === 3 ? 25 : 15),
        solves2x2:
          !usedAutoSolve && size === 2 ? prev.solves2x2 + 1 : prev.solves2x2,
        solves3x3:
          !usedAutoSolve && size === 3 ? prev.solves3x3 + 1 : prev.solves3x3,
        daily: {
          ...prev.daily,
          solvesOrTimersToday: usedAutoSolve
            ? prev.daily.solvesOrTimersToday
            : prev.daily.solvesOrTimersToday + 1,
        },
      }));
    },
    [updateActiveProfile]
  );

  const handlePyraminxSolved = useCallback(
    (usedAutoSolve: boolean) => {
      updateActiveProfile((prev) => ({
        ...prev,
        stars: prev.stars + (usedAutoSolve ? 5 : 20),
        pyraminxSolves: usedAutoSolve
          ? prev.pyraminxSolves
          : prev.pyraminxSolves + 1,
        daily: {
          ...prev.daily,
          solvesOrTimersToday: usedAutoSolve
            ? prev.daily.solvesOrTimersToday
            : prev.daily.solvesOrTimersToday + 1,
        },
      }));
    },
    [updateActiveProfile]
  );

  const handleRobotRaceWon = useCallback(() => {
    updateActiveProfile((prev) => ({
      ...prev,
      stars: prev.stars + 30,
      robotWins: prev.robotWins + 1,
      daily: {
        ...prev.daily,
        solvesOrTimersToday: prev.daily.solvesOrTimersToday + 1,
      },
    }));
  }, [updateActiveProfile]);

  const handlePatternCompleted = useCallback(
    (patternId: string, starsReward: number) => {
      updateActiveProfile((prev) => {
        const done = prev.completedPatterns.includes(patternId);
        return {
          ...prev,
          stars: prev.stars + (done ? 5 : starsReward),
          completedPatterns: done
            ? prev.completedPatterns
            : [...prev.completedPatterns, patternId],
          daily: {
            ...prev.daily,
            lessonsOrPatternsToday: prev.daily.lessonsOrPatternsToday + 1,
          },
        };
      });
    },
    [updateActiveProfile]
  );

  const handleRealCubeSolved = useCallback(() => {
    updateActiveProfile((prev) => ({
      ...prev,
      stars: prev.stars + 20,
      realCubeSolves: prev.realCubeSolves + 1,
      daily: {
        ...prev.daily,
        solvesOrTimersToday: prev.daily.solvesOrTimersToday + 1,
      },
    }));
  }, [updateActiveProfile]);

  const handleLessonCompleted = useCallback(
    (lessonId: string, starsReward: number) => {
      updateActiveProfile((prev) => {
        const isOfficialLesson = lessonId.startsWith('lesson-');
        const alreadyDone = prev.completedLessons.includes(lessonId);
        return {
          ...prev,
          stars: prev.stars + (isOfficialLesson && alreadyDone ? 5 : starsReward),
          completedLessons:
            isOfficialLesson && !alreadyDone
              ? [...prev.completedLessons, lessonId]
              : prev.completedLessons,
          daily: {
            ...prev.daily,
            lessonsOrPatternsToday: prev.daily.lessonsOrPatternsToday + 1,
          },
        };
      });
    },
    [updateActiveProfile]
  );

  const handleSaveTimerRecord = useCallback(
    (record: TimerRecord) => {
      updateActiveProfile((prev) => ({
        ...prev,
        stars: prev.stars + 5,
        timerRecords: [record, ...prev.timerRecords].slice(0, 60),
        daily: {
          ...prev.daily,
          solvesOrTimersToday: prev.daily.solvesOrTimersToday + 1,
        },
      }));
    },
    [updateActiveProfile]
  );

  const handleDeleteTimerRecord = useCallback(
    (id: string) => {
      updateActiveProfile((prev) => ({
        ...prev,
        timerRecords: prev.timerRecords.filter((r) => r.id !== id),
      }));
    },
    [updateActiveProfile]
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Cheerful Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b-2 border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            {/* Mascot & Brand */}
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-500 to-purple-500 p-1.5 shadow-md flex items-center justify-center shrink-0">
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
                <h1 className="font-display font-bold text-lg sm:text-xl leading-none bg-gradient-to-r from-sky-600 via-violet-600 to-rose-500 bg-clip-text text-transparent">
                  Rubik Nhí
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setTab('badges');
                  }}
                  className="text-[11px] font-extrabold text-slate-500 hover:text-sky-600 flex items-center gap-1 cursor-pointer"
                  title="Đổi hồ sơ bé"
                >
                  <span>{progress.profileAvatar}</span>
                  <span>{progress.profileName}</span>
                </button>
              </div>
            </div>

            {/* Right Status & Quick Settings */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setTab('shop');
                }}
                title="Chuỗi ngày chăm chỉ & Nhiệm vụ mỗi ngày"
                className="flex items-center gap-1 bg-orange-100 hover:bg-orange-200 border-2 border-orange-300 px-2.5 py-1 rounded-2xl font-black text-xs sm:text-sm text-orange-800 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-600" />
                <span>{progress.streakDays}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setTab('shop');
                }}
                className="flex items-center gap-1 bg-amber-100 hover:bg-amber-200 border-2 border-amber-300 px-2.5 py-1 rounded-2xl font-black text-xs sm:text-sm text-amber-800 cursor-pointer"
                title="Mở cửa hàng đổi Sao"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-600" />
                <span>{progress.stars}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleVoice}
                title={
                  voiceOn
                    ? 'Đang bật giọng đọc tiếng Việt'
                    : 'Bật trợ lý giọng đọc tiếng Việt'
                }
                className={`px-2.5 py-1.5 rounded-2xl border-2 cursor-pointer flex items-center gap-1 text-xs font-extrabold transition-colors ${
                  voiceOn
                    ? 'bg-emerald-500 border-emerald-700 text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <MessageSquareHeart className="w-4 h-4" />
                <span className="hidden sm:inline">Giọng đọc</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSound}
                title={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className={`p-1.5 rounded-2xl border-2 cursor-pointer transition-colors ${
                  soundOn
                    ? 'bg-sky-50 border-sky-200 text-sky-600 hover:bg-sky-100'
                    : 'bg-slate-100 border-slate-200 text-slate-400'
                }`}
              >
                {soundOn ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={handleInstallClick}
                title="Cài ứng dụng lên điện thoại / máy tính để chơi offline"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-2xl border-2 bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span className="hidden md:inline">Cài App</span>
              </button>
            </div>
          </div>

          {/* Main 6-Tab Navigation Row */}
          <nav className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              const hasBadgeDot = item.id === 'shop' && unclaimedQuestCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setTab(item.id);
                  }}
                  className={`toy-btn relative shrink-0 flex-1 px-2.5 sm:px-3.5 py-1.5 rounded-2xl border-2 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    active
                      ? item.activeBg
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {hasBadgeDot && (
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-white animate-ping absolute -top-1 -right-1" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5">
        {tab === 'play' && (
          <PlayMode
            themeId={progress.selectedTheme}
            emojiEnabled={progress.emojiEnabled}
            completedPatterns={progress.completedPatterns}
            onMoveExecuted={handleMoveExecuted}
            onCubeSolved={handleCubeSolved}
            onPyraminxSolved={handlePyraminxSolved}
            onRobotRaceWon={handleRobotRaceWon}
            onPatternCompleted={handlePatternCompleted}
          />
        )}
        {tab === 'solver' && (
          <SolverMode
            themeId={progress.selectedTheme}
            emojiEnabled={progress.emojiEnabled}
            onRealCubeSolved={handleRealCubeSolved}
          />
        )}
        {tab === 'learn' && (
          <LearnMode
            themeId={progress.selectedTheme}
            emojiEnabled={progress.emojiEnabled}
            completedLessons={progress.completedLessons}
            onLessonCompleted={handleLessonCompleted}
          />
        )}
        {tab === 'timer' && (
          <TimerMode
            themeId={progress.selectedTheme}
            emojiEnabled={progress.emojiEnabled}
            records={progress.timerRecords}
            onSaveRecord={handleSaveTimerRecord}
            onDeleteRecord={handleDeleteTimerRecord}
          />
        )}
        {tab === 'shop' && (
          <ShopMode
            progress={progress}
            onClaimQuest={(qId, stars) =>
              updateActiveProfile((p) => ({
                ...p,
                stars: p.stars + stars,
                daily: {
                  ...p.daily,
                  claimedIds: [...p.daily.claimedIds, qId],
                },
              }))
            }
            onUnlockTheme={(thId, cost) =>
              updateActiveProfile((p) => ({
                ...p,
                stars: Math.max(0, p.stars - cost),
                unlockedThemes: [...p.unlockedThemes, thId],
                selectedTheme: thId,
              }))
            }
            onSelectTheme={(thId) =>
              updateActiveProfile((p) => ({ ...p, selectedTheme: thId }))
            }
            onUnlockEmoji={(cost) =>
              updateActiveProfile((p) => ({
                ...p,
                stars: Math.max(0, p.stars - cost),
                emojiUnlocked: true,
                emojiEnabled: true,
              }))
            }
            onToggleEmoji={() =>
              updateActiveProfile((p) => ({
                ...p,
                emojiEnabled: !p.emojiEnabled,
              }))
            }
          />
        )}
        {tab === 'badges' && (
          <AchievementsView
            progress={progress}
            allProfiles={store.profiles}
            onSwitchProfile={(id) => {
              setStore((prev) => {
                const next = { ...prev, activeProfileId: id };
                saveStore(next);
                return next;
              });
            }}
            onCreateProfile={(name, avatar) => {
              const fresh = createFreshProfile(name, avatar);
              setStore((prev) => {
                const next = {
                  activeProfileId: fresh.profileId,
                  profiles: [...prev.profiles, fresh],
                };
                saveStore(next);
                return next;
              });
            }}
          />
        )}
      </main>

      {/* PWA Install Guide Modal for iOS / Browsers */}
      {showInstallTip && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 border-2 border-slate-200 shadow-2xl flex flex-col gap-3">
            <h3 className="font-display font-bold text-xl text-slate-800">
              📲 Cài "Rubik Nhí" Lên Màn Hình Chính
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
              Sau khi cài, bé có thể mở toàn màn hình như ứng dụng thật và <strong>chơi offline ngay cả khi không có mạng Wi-Fi</strong>:
            </p>
            <ul className="text-xs sm:text-sm font-bold text-slate-700 bg-sky-50 border border-sky-200 rounded-2xl p-3.5 flex flex-col gap-2">
              <li>
                🍎 <strong>iPhone / iPad (Safari):</strong> Bấm nút <strong>Chia sẻ (Share)</strong> ở thanh trình duyệt → chọn <strong>"Thêm vào MH chính" (Add to Home Screen)</strong>.
              </li>
              <li>
                🤖 <strong>Android (Chrome):</strong> Bấm biểu tượng <strong>⋮ (3 chấm)</strong> ở góc trên → chọn <strong>"Cài đặt ứng dụng"</strong> hoặc <strong>"Thêm vào màn hình chính"</strong>.
              </li>
              <li>
                💻 <strong>Máy tính (Chrome / Edge):</strong> Bấm biểu tượng <strong>Cài đặt ⊕</strong> ở góc phải thanh địa chỉ web.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowInstallTip(false)}
              className="toy-btn bg-sky-500 text-white border-2 border-sky-700 py-2.5 rounded-2xl font-extrabold text-sm cursor-pointer"
            >
              Đã Hiểu
            </button>
          </div>
        </div>
      )}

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
