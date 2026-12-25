import type { CubeSize } from '../cube/types';

export interface TimerRecord {
  id: string;
  timeMs: number;
  size: CubeSize;
  scramble: string;
  createdAt: number;
}

export interface DailyQuestProgress {
  dateKey: string; // YYYY-MM-DD
  movesToday: number;
  lessonsOrPatternsToday: number;
  solvesOrTimersToday: number;
  claimedIds: string[];
}

export interface ProgressState {
  profileId: string;
  profileName: string;
  profileAvatar: string;
  stars: number;
  solves2x2: number;
  solves3x3: number;
  pyraminxSolves: number;
  robotWins: number;
  realCubeSolves: number;
  totalMoves: number;
  completedLessons: string[];
  completedPatterns: string[];
  timerRecords: TimerRecord[];
  unlockedBadges: string[];
  unlockedThemes: string[];
  selectedTheme: string;
  emojiUnlocked: boolean;
  emojiEnabled: boolean;
  streakDays: number;
  lastActiveDate: string;
  daily: DailyQuestProgress;
}

export interface MultiProfileStore {
  activeProfileId: string;
  profiles: ProgressState[];
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  color: string;
  check: (p: ProgressState) => boolean;
}

export interface DailyQuestDef {
  id: string;
  title: string;
  emoji: string;
  target: number;
  rewardStars: number;
  getValue: (d: DailyQuestProgress) => number;
}

export const DAILY_QUESTS: DailyQuestDef[] = [
  {
    id: 'dq-moves',
    title: 'Khởi động 20 bước xoay Rubik 3D',
    emoji: '🖐️',
    target: 20,
    rewardStars: 15,
    getValue: (d) => d.movesToday,
  },
  {
    id: 'dq-learn',
    title: 'Tập xong 1 bài học hoặc xếp 1 mẫu đẹp',
    emoji: '🎓',
    target: 1,
    rewardStars: 20,
    getValue: (d) => d.lessonsOrPatternsToday,
  },
  {
    id: 'dq-solve',
    title: 'Giải 1 khối Rubik hoặc bấm giờ 1 lượt',
    emoji: '🏆',
    target: 1,
    rewardStars: 20,
    getValue: (d) => d.solvesOrTimersToday,
  },
];

export const BADGES: BadgeDef[] = [
  {
    id: 'first-twist',
    title: 'Bàn Tay Khéo Léo',
    description: 'Thực hiện ít nhất 10 bước xoay khối Rubik 3D',
    emoji: '✋',
    color: '#38BDF8',
    check: (p) => p.totalMoves >= 10,
  },
  {
    id: 'first-solve',
    title: 'Chiến Thắng Đầu Tiên',
    description: 'Giải thành công khối Rubik 3D lần đầu tiên',
    emoji: '🎉',
    color: '#22C55E',
    check: (p) => p.solves2x2 + p.solves3x3 + p.pyraminxSolves >= 1,
  },
  {
    id: 'first-lesson',
    title: 'Học Trò Chăm Chỉ',
    description: 'Hoàn thành bài học đầu tiên trong mục Học Giải',
    emoji: '📚',
    color: '#F59E0B',
    check: (p) => p.completedLessons.length >= 1,
  },
  {
    id: 'lesson-explorer',
    title: 'Thạc Sĩ Công Thức',
    description: 'Hoàn thành ít nhất 6 bài học giải Rubik',
    emoji: '🧭',
    color: '#8B5CF6',
    check: (p) => p.completedLessons.length >= 6,
  },
  {
    id: 'lesson-graduate',
    title: 'Tốt Nghiệp Học Viện 3×3',
    description: 'Hoàn thành trọn bộ 12 bài học giải Rubik',
    emoji: '🎓',
    color: '#6366F1',
    check: (p) => p.completedLessons.length >= 12,
  },
  {
    id: 'master-2x2',
    title: 'Cao Thủ Nhí 2×2',
    description: 'Giải thành công khối 2×2 từ 3 lần trở lên',
    emoji: '🧩',
    color: '#06B6D4',
    check: (p) => p.solves2x2 >= 3,
  },
  {
    id: 'master-3x3',
    title: 'Nhà Vô Địch 3×3',
    description: 'Giải thành công khối 3×3 lần đầu tiên',
    emoji: '👑',
    color: '#EF4444',
    check: (p) => p.solves3x3 >= 1,
  },
  {
    id: 'pyraminx-star',
    title: 'Chinh Phục Kim Tự Tháp',
    description: 'Giải thành công khối Rubik Tam Giác (Pyraminx)',
    emoji: '🔺',
    color: '#10B981',
    check: (p) => p.pyraminxSolves >= 1,
  },
  {
    id: 'robot-racer',
    title: 'Chiến Thắng Robot Nhí',
    description: 'Đua thắng Robot Nhí ít nhất 1 lần',
    emoji: '🤖',
    color: '#F97316',
    check: (p) => p.robotWins >= 1,
  },
  {
    id: 'pattern-artist',
    title: 'Nghệ Sĩ Khối Vuông',
    description: 'Xếp thành công ít nhất 2 mẫu hình nghệ thuật',
    emoji: '🎨',
    color: '#EC4899',
    check: (p) => p.completedPatterns.length >= 2,
  },
  {
    id: 'real-detective',
    title: 'Thám Tử Giải Cứu Rubik',
    description: 'Nhập màu và giải cứu thành công 1 cục Rubik thật',
    emoji: '🔍',
    color: '#14B8A6',
    check: (p) => p.realCubeSolves >= 1,
  },
  {
    id: 'sub-60',
    title: 'Siêu Tốc Dưới 1 Phút',
    description: 'Hoàn thành 1 lần bấm giờ dưới 60 giây',
    emoji: '🚀',
    color: '#EAB308',
    check: (p) => p.timerRecords.some((r) => r.timeMs < 60000),
  },
];

export function getKidRank(stars: number): {
  title: string;
  emoji: string;
  nextStars: number | null;
} {
  if (stars < 30) return { title: 'Tân Binh Rubik', emoji: '🌱', nextStars: 30 };
  if (stars < 90) return { title: 'Bé Khám Phá Sắc Màu', emoji: '🎨', nextStars: 90 };
  if (stars < 180) return { title: 'Phù Thủy Khối Vuông', emoji: '🪄', nextStars: 180 };
  if (stars < 320) return { title: 'Cao Thủ Rubik Nhí', emoji: '🏅', nextStars: 320 };
  if (stars < 500) return { title: 'Kiện Tướng Vũ Trụ', emoji: '🚀', nextStars: 500 };
  return { title: 'Siêu Sao Rubik Huyền Thoại', emoji: '🌟', nextStars: null };
}

export function getTodayKey(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function createFreshProfile(
  name = 'Bé Yêu',
  avatar = '🦊',
  id?: string
): ProgressState {
  const today = getTodayKey();
  return {
    profileId: id ?? `kid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    profileName: name,
    profileAvatar: avatar,
    stars: 0,
    solves2x2: 0,
    solves3x3: 0,
    pyraminxSolves: 0,
    robotWins: 0,
    realCubeSolves: 0,
    totalMoves: 0,
    completedLessons: [],
    completedPatterns: [],
    timerRecords: [],
    unlockedBadges: [],
    unlockedThemes: ['classic'],
    selectedTheme: 'classic',
    emojiUnlocked: false,
    emojiEnabled: false,
    streakDays: 1,
    lastActiveDate: today,
    daily: {
      dateKey: today,
      movesToday: 0,
      lessonsOrPatternsToday: 0,
      solvesOrTimersToday: 0,
      claimedIds: [],
    },
  };
}

export function normalizeProfile(raw: Partial<ProgressState>): ProgressState {
  const base = createFreshProfile(
    raw.profileName || 'Bé Yêu',
    raw.profileAvatar || '🦊',
    raw.profileId || 'default-kid'
  );
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  let streakDays = typeof raw.streakDays === 'number' && raw.streakDays > 0 ? raw.streakDays : 1;
  const prevDate = raw.lastActiveDate || today;
  if (prevDate !== today) {
    if (prevDate === yesterday) {
      streakDays += 1;
    } else {
      streakDays = 1;
    }
  }

  const prevDaily = raw.daily;
  const daily: DailyQuestProgress =
    prevDaily && prevDaily.dateKey === today
      ? {
          dateKey: today,
          movesToday: prevDaily.movesToday ?? 0,
          lessonsOrPatternsToday: prevDaily.lessonsOrPatternsToday ?? 0,
          solvesOrTimersToday: prevDaily.solvesOrTimersToday ?? 0,
          claimedIds: Array.isArray(prevDaily.claimedIds) ? prevDaily.claimedIds : [],
        }
      : {
          dateKey: today,
          movesToday: 0,
          lessonsOrPatternsToday: 0,
          solvesOrTimersToday: 0,
          claimedIds: [],
        };

  return {
    ...base,
    ...raw,
    completedLessons: Array.isArray(raw.completedLessons) ? raw.completedLessons : [],
    completedPatterns: Array.isArray(raw.completedPatterns) ? raw.completedPatterns : [],
    timerRecords: Array.isArray(raw.timerRecords) ? raw.timerRecords : [],
    unlockedBadges: Array.isArray(raw.unlockedBadges) ? raw.unlockedBadges : [],
    unlockedThemes:
      Array.isArray(raw.unlockedThemes) && raw.unlockedThemes.length > 0
        ? raw.unlockedThemes
        : ['classic'],
    selectedTheme: raw.selectedTheme || 'classic',
    streakDays,
    lastActiveDate: today,
    daily,
  };
}

const STORE_KEY_V2 = 'rubik-nhi-store-v2';
const LEGACY_KEY_V1 = 'rubik-nhi-progress-v1';

export function loadStore(): MultiProfileStore {
  try {
    const rawV2 = localStorage.getItem(STORE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<MultiProfileStore>;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const profiles = parsed.profiles.map((p) => normalizeProfile(p));
        const activeId =
          profiles.find((p) => p.profileId === parsed.activeProfileId)?.profileId ??
          profiles[0].profileId;
        return { activeProfileId: activeId, profiles };
      }
    }

    // Migrate seamlessly from v1 single profile if present
    const rawV1 = localStorage.getItem(LEGACY_KEY_V1);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<ProgressState>;
      const migrated = normalizeProfile({
        ...legacy,
        profileId: 'default-kid',
        profileName: 'Bé Yêu',
        profileAvatar: '🦊',
      });
      return { activeProfileId: migrated.profileId, profiles: [migrated] };
    }
  } catch {
    // fallback below
  }

  const fresh = createFreshProfile('Bé Yêu', '🦊', 'default-kid');
  return { activeProfileId: fresh.profileId, profiles: [fresh] };
}

export function saveStore(store: MultiProfileStore): void {
  try {
    localStorage.setItem(STORE_KEY_V2, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

export function computeNewBadges(state: ProgressState): BadgeDef[] {
  return BADGES.filter(
    (b) => !state.unlockedBadges.includes(b.id) && b.check(state)
  );
}
