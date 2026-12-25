import type { CubeSize } from '../cube/types';

export interface TimerRecord {
  id: string;
  timeMs: number;
  size: CubeSize;
  scramble: string;
  createdAt: number;
}

export interface ProgressState {
  stars: number;
  solves2x2: number;
  solves3x3: number;
  totalMoves: number;
  completedLessons: string[];
  timerRecords: TimerRecord[];
  unlockedBadges: string[];
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  color: string;
  check: (p: ProgressState) => boolean;
}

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
    check: (p) => p.solves2x2 + p.solves3x3 >= 1,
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
    title: 'Nhà Thám Hiểm Công Thức',
    description: 'Hoàn thành ít nhất 4 bài học giải Rubik',
    emoji: '🧭',
    color: '#8B5CF6',
    check: (p) => p.completedLessons.length >= 4,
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
    id: 'speed-starter',
    title: 'Tia Chớp Bấm Giờ',
    description: 'Ghi nhận ít nhất 3 lần bấm giờ với Rubik thật',
    emoji: '⚡',
    color: '#EAB308',
    check: (p) => p.timerRecords.length >= 3,
  },
  {
    id: 'sub-60',
    title: 'Siêu Tốc Dưới 1 Phút',
    description: 'Hoàn thành 1 lần bấm giờ dưới 60 giây',
    emoji: '🚀',
    color: '#EC4899',
    check: (p) => p.timerRecords.some((r) => r.timeMs < 60000),
  },
];

export function getKidRank(stars: number): {
  title: string;
  emoji: string;
  nextStars: number | null;
} {
  if (stars < 30) return { title: 'Tân Binh Rubik', emoji: '🌱', nextStars: 30 };
  if (stars < 80) return { title: 'Bé Khám Phá Sắc Màu', emoji: '🎨', nextStars: 80 };
  if (stars < 160) return { title: 'Phù Thủy Khối Vuông', emoji: '🪄', nextStars: 160 };
  if (stars < 300) return { title: 'Cao Thủ Rubik Nhí', emoji: '🏅', nextStars: 300 };
  return { title: 'Siêu Sao Rubik Huyền Thoại', emoji: '🌟', nextStars: null };
}

const STORAGE_KEY = 'rubik-nhi-progress-v1';

export const DEFAULT_PROGRESS: ProgressState = {
  stars: 0,
  solves2x2: 0,
  solves3x3: 0,
  totalMoves: 0,
  completedLessons: [],
  timerRecords: [],
  unlockedBadges: [],
};

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      completedLessons: Array.isArray(parsed.completedLessons)
        ? parsed.completedLessons
        : [],
      timerRecords: Array.isArray(parsed.timerRecords)
        ? parsed.timerRecords
        : [],
      unlockedBadges: Array.isArray(parsed.unlockedBadges)
        ? parsed.unlockedBadges
        : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(state: ProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeNewBadges(state: ProgressState): BadgeDef[] {
  return BADGES.filter(
    (b) => !state.unlockedBadges.includes(b.id) && b.check(state)
  );
}
