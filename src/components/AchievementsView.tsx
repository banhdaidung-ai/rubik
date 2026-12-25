import React, { useMemo, useState } from 'react';
import { Lock, Star, TrendingDown, Trophy, UserPlus, Users } from 'lucide-react';
import { LESSONS } from '../cube/lessons';
import { BADGES, getKidRank } from '../store/progress';
import type { ProgressState } from '../store/progress';
import { sound } from '../utils/sound';
import { formatTimeMs } from './TimerMode';

interface AchievementsViewProps {
  progress: ProgressState;
  allProfiles: ProgressState[];
  onSwitchProfile: (profileId: string) => void;
  onCreateProfile: (name: string, avatar: string) => void;
}

const AVATAR_CHOICES = ['🦊', '🐼', '🦁', '🐰', '🦄', '🦖', '🐱', '🐶'];

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  progress,
  allProfiles,
  onSwitchProfile,
  onCreateProfile,
}) => {
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('🐼');
  const [showAddForm, setShowAddForm] = useState(false);

  const rank = getKidRank(progress.stars);
  const progressPct = rank.nextStars
    ? Math.min(100, Math.round((progress.stars / rank.nextStars) * 100))
    : 100;

  const fastestTimer =
    progress.timerRecords.length > 0
      ? Math.min(...progress.timerRecords.map((r) => r.timeMs))
      : null;

  // Chronological last 15 timer records for SVG progress trend chart
  const chartPoints = useMemo(() => {
    const recent = progress.timerRecords.slice(0, 15).reverse();
    if (recent.length < 2) return null;
    const times = recent.map((r) => r.timeMs);
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const span = Math.max(500, maxT - minT);
    const W = 520;
    const H = 130;
    const padX = 26;
    const padY = 20;

    return {
      W,
      H,
      minT,
      maxT,
      coords: recent.map((r, idx) => {
        const x =
          padX + (idx / (recent.length - 1)) * (W - padX * 2);
        const yTime = H - padY - ((r.timeMs - minT) / span) * (H - padY * 2);
        return { x, y: yTime, timeMs: r.timeMs, idx: idx + 1 };
      }),
    };
  }, [progress.timerRecords]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    sound.playVictory();
    onCreateProfile(trimmed, newAvatar);
    setNewName('');
    setShowAddForm(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Rank Banner */}
      <div className="rounded-3xl p-6 bg-gradient-to-r from-violet-500 via-sky-500 to-emerald-500 text-white shadow-xl border-2 border-white/60 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-3xl bg-white/20 backdrop-blur flex items-center justify-center text-5xl shadow-inner animate-float">
            {progress.profileAvatar}
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-sky-100">
              Hồ Sơ: {progress.profileName} • {rank.emoji}
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl">
              {rank.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 bg-amber-300 text-slate-900 px-3 py-1 rounded-full text-sm font-black">
                <Star className="w-4 h-4 fill-amber-600 text-amber-700" />
                {progress.stars} Sao
              </span>
              <span className="inline-flex items-center gap-1 bg-white/20 px-3 py-1 rounded-full text-xs font-extrabold">
                🔥 {progress.streakDays} ngày liên tiếp
              </span>
              {rank.nextStars && (
                <span className="text-xs font-bold text-white/90">
                  Còn {Math.max(0, rank.nextStars - progress.stars)} ⭐ nữa lên hạng!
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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="toy-card rounded-3xl p-3.5 text-center">
          <div className="text-2xl mb-0.5">🧩</div>
          <div className="font-display font-bold text-xl text-sky-600">
            {progress.solves2x2}
          </div>
          <div className="text-[11px] font-extrabold text-slate-500">
            Giải 2×2
          </div>
        </div>

        <div className="toy-card rounded-3xl p-3.5 text-center">
          <div className="text-2xl mb-0.5">🎲</div>
          <div className="font-display font-bold text-xl text-violet-600">
            {progress.solves3x3}
          </div>
          <div className="text-[11px] font-extrabold text-slate-500">
            Giải 3×3
          </div>
        </div>

        <div className="toy-card rounded-3xl p-3.5 text-center">
          <div className="text-2xl mb-0.5">🔺</div>
          <div className="font-display font-bold text-xl text-emerald-600">
            {progress.pyraminxSolves}
          </div>
          <div className="text-[11px] font-extrabold text-slate-500">
            Tam Giác
          </div>
        </div>

        <div className="toy-card rounded-3xl p-3.5 text-center">
          <div className="text-2xl mb-0.5">🤖</div>
          <div className="font-display font-bold text-xl text-orange-600">
            {progress.robotWins}
          </div>
          <div className="text-[11px] font-extrabold text-slate-500">
            Thắng Robot
          </div>
        </div>

        <div className="toy-card rounded-3xl p-3.5 text-center">
          <div className="text-2xl mb-0.5">🎓</div>
          <div className="font-display font-bold text-xl text-indigo-600">
            {progress.completedLessons.length}/{LESSONS.length}
          </div>
          <div className="text-[11px] font-extrabold text-slate-500">
            Bài Học
          </div>
        </div>

        <div className="toy-card rounded-3xl p-3.5 text-center">
          <div className="text-2xl mb-0.5">⚡</div>
          <div className="font-display font-bold text-xl text-amber-600">
            {fastestTimer !== null ? formatTimeMs(fastestTimer) : '--'}
          </div>
          <div className="text-[11px] font-extrabold text-slate-500">
            Kỷ Lục Giờ
          </div>
        </div>
      </div>

      {/* Parent Corner: Multi-Kid Profiles & Speed Progress Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Profiles Switcher */}
        <div className="lg:col-span-5 toy-card rounded-3xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-lg text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-500" />
              Hồ Sơ Các Bé
            </h3>
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setShowAddForm((v) => !v);
              }}
              className="toy-btn bg-sky-100 text-sky-800 border border-sky-300 px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Thêm Bé
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {allProfiles.map((p) => {
              const active = p.profileId === progress.profileId;
              return (
                <button
                  key={p.profileId}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    onSwitchProfile(p.profileId);
                  }}
                  className={`rounded-2xl p-3 border-2 flex items-center justify-between cursor-pointer transition-all ${
                    active
                      ? 'bg-sky-50 border-sky-400'
                      : 'bg-white border-slate-100 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{p.profileAvatar}</span>
                    <div className="text-left">
                      <div className="font-extrabold text-sm text-slate-800">
                        {p.profileName} {active && ' (Đang chơi)'}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500">
                        {p.completedLessons.length}/{LESSONS.length} bài học • 🔥{' '}
                        {p.streakDays} ngày
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
                    {p.stars} ⭐
                  </span>
                </button>
              );
            })}
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddSubmit}
              className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3 flex flex-col gap-2.5 mt-1"
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nhập tên bé (VD: Bé Minh)..."
                maxLength={24}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-bold outline-none focus:border-sky-500"
              />
              <div className="flex items-center justify-between gap-1">
                {AVATAR_CHOICES.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setNewAvatar(av)}
                    className={`w-8 h-8 rounded-xl text-lg flex items-center justify-center cursor-pointer ${
                      newAvatar === av
                        ? 'bg-sky-500 ring-2 ring-sky-300'
                        : 'bg-white border border-slate-200'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="toy-btn bg-emerald-500 text-white border-2 border-emerald-700 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Tạo Hồ Sơ Mới
              </button>
            </form>
          )}
        </div>

        {/* Parent Speed Progression Chart */}
        <div className="lg:col-span-7 toy-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-800 flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-emerald-500" />
                Biểu Đồ Tiến Bộ Tốc Độ (Góc Phụ Huynh)
              </h3>
              <p className="text-xs font-bold text-slate-500">
                Theo dõi 15 lượt bấm giờ gần nhất của {progress.profileName} (đường đi xuống là giải ngày càng nhanh!)
              </p>
            </div>
          </div>

          {chartPoints ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
              <svg
                viewBox={`0 0 ${chartPoints.W} ${chartPoints.H}`}
                className="w-full h-36 overflow-visible"
              >
                <polyline
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartPoints.coords
                    .map((p) => `${p.x},${p.y}`)
                    .join(' ')}
                />
                {chartPoints.coords.map((p) => (
                  <g key={p.idx}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={p.timeMs === chartPoints.minT ? 6 : 4.5}
                      fill={
                        p.timeMs === chartPoints.minT ? '#F59E0B' : '#0284C7'
                      }
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </g>
                ))}
              </svg>
              <div className="flex justify-between text-[11px] font-extrabold text-slate-500 mt-1">
                <span>Chậm nhất gần đây: {formatTimeMs(chartPoints.maxT)}</span>
                <span className="text-amber-600">
                  ★ Nhanh nhất: {formatTimeMs(chartPoints.minT)}
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-xs sm:text-sm font-bold text-slate-400">
              Cần ít nhất 2 lượt ở mục <strong>Bấm Giờ</strong> để vẽ biểu đồ tiến bộ tốc độ của bé!
            </div>
          )}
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
