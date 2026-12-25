import React from 'react';
import { Lock, Star, Trophy } from 'lucide-react';
import { BADGES, getKidRank } from '../store/progress';
import type { ProgressState } from '../store/progress';
import { formatTimeMs } from './TimerMode';

interface AchievementsViewProps {
  progress: ProgressState;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  progress,
}) => {
  const rank = getKidRank(progress.stars);
  const progressPct = rank.nextStars
    ? Math.min(100, Math.round((progress.stars / rank.nextStars) * 100))
    : 100;

  const fastestTimer =
    progress.timerRecords.length > 0
      ? Math.min(...progress.timerRecords.map((r) => r.timeMs))
      : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Rank Banner */}
      <div className="rounded-3xl p-6 bg-gradient-to-r from-violet-500 via-sky-500 to-emerald-500 text-white shadow-xl border-2 border-white/60 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-3xl bg-white/20 backdrop-blur flex items-center justify-center text-5xl shadow-inner animate-float">
            {rank.emoji}
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-sky-100">
              Danh Hiệu Hiện Tại Của Bé
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl">
              {rank.title}
            </h2>
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 bg-amber-300 text-slate-900 px-3 py-1 rounded-full text-sm font-black">
                <Star className="w-4 h-4 fill-amber-600 text-amber-700" />
                {progress.stars} Sao
              </span>
              {rank.nextStars && (
                <span className="text-xs font-bold text-white/90">
                  Còn {Math.max(0, rank.nextStars - progress.stars)} ⭐ nữa để thăng hạng!
                </span>
              )}
            </div>
          </div>
        </div>

        {rank.nextStars && (
          <div className="w-full md:w-64">
            <div className="flex justify-between text-xs font-extrabold mb-1.5">
              <span>Tiến độ lên cấp</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-4 bg-black/20 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-yellow-300 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Fun Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="toy-card rounded-3xl p-4 text-center">
          <div className="text-2xl mb-1">🧩</div>
          <div className="font-display font-bold text-2xl text-sky-600">
            {progress.solves2x2}
          </div>
          <div className="text-xs font-extrabold text-slate-500">
            Lần giải 2×2
          </div>
        </div>

        <div className="toy-card rounded-3xl p-4 text-center">
          <div className="text-2xl mb-1">🎲</div>
          <div className="font-display font-bold text-2xl text-violet-600">
            {progress.solves3x3}
          </div>
          <div className="text-xs font-extrabold text-slate-500">
            Lần giải 3×3
          </div>
        </div>

        <div className="toy-card rounded-3xl p-4 text-center">
          <div className="text-2xl mb-1">🎓</div>
          <div className="font-display font-bold text-2xl text-emerald-600">
            {progress.completedLessons.length}/8
          </div>
          <div className="text-xs font-extrabold text-slate-500">
            Bài học đã xong
          </div>
        </div>

        <div className="toy-card rounded-3xl p-4 text-center">
          <div className="text-2xl mb-1">⚡</div>
          <div className="font-display font-bold text-2xl text-amber-600">
            {fastestTimer !== null ? formatTimeMs(fastestTimer) : '--'}
          </div>
          <div className="text-xs font-extrabold text-slate-500">
            Kỷ lục bấm giờ
          </div>
        </div>
      </div>

      {/* Badges Shelf */}
      <div className="toy-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-xl text-slate-800 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            Bộ Sưu Tập Huy Hiệu
          </h3>
          <span className="text-xs font-extrabold bg-amber-100 text-amber-800 px-3 py-1 rounded-full">
            Đã mở {progress.unlockedBadges.length}/{BADGES.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {BADGES.map((badge) => {
            const unlocked = progress.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-2xl p-4 border-2 transition-all flex flex-col items-center text-center gap-2 ${
                  unlocked
                    ? 'bg-white border-amber-300 shadow-sm'
                    : 'bg-slate-50 border-slate-200 opacity-65'
                }`}
              >
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl relative"
                  style={{
                    backgroundColor: unlocked ? `${badge.color}22` : '#E2E8F0',
                  }}
                >
                  {unlocked ? (
                    badge.emoji
                  ) : (
                    <Lock className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="font-display font-bold text-base text-slate-800">
                  {badge.title}
                </div>
                <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                  {badge.description}
                </p>
                {unlocked && (
                  <span className="text-[11px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    ✓ Đã đạt được
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
