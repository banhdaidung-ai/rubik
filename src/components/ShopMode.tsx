import React from 'react';
import confetti from 'canvas-confetti';
import { Check, Flame, Gift, Lock, Sparkles, Star } from 'lucide-react';
import { CUBE_THEMES, STICKER_EMOJI } from '../cube/themes';
import type { StickerColor } from '../cube/types';
import { DAILY_QUESTS } from '../store/progress';
import type { ProgressState } from '../store/progress';
import { sound } from '../utils/sound';
import { voice } from '../utils/voice';

interface ShopModeProps {
  progress: ProgressState;
  onClaimQuest: (questId: string, rewardStars: number) => void;
  onUnlockTheme: (themeId: string, cost: number) => void;
  onSelectTheme: (themeId: string) => void;
  onUnlockEmoji: (cost: number) => void;
  onToggleEmoji: () => void;
}

const PREVIEW_ORDER: StickerColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];
const EMOJI_COST = 40;

export const ShopMode: React.FC<ShopModeProps> = ({
  progress,
  onClaimQuest,
  onUnlockTheme,
  onSelectTheme,
  onUnlockEmoji,
  onToggleEmoji,
}) => {
  return (
    <div className="flex flex-col gap-5">
      {/* Daily Quests & Streak Card */}
      <div className="toy-card rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Flame className="w-7 h-7 fill-orange-500" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl text-slate-800">
                Nhiệm Vụ Mỗi Ngày
              </h2>
              <p className="text-xs font-bold text-slate-500">
                Hoàn thành nhiệm vụ để nhận thêm thật nhiều Sao ⭐ mở khóa giao diện đẹp!
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-orange-500 to-rose-500 text-white px-4 py-2 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 shadow-sm">
            🔥 Chuỗi chăm chỉ: {progress.streakDays} ngày
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {DAILY_QUESTS.map((q) => {
            const val = q.getValue(progress.daily);
            const pct = Math.min(100, Math.round((val / q.target) * 100));
            const done = val >= q.target;
            const claimed = progress.daily.claimedIds.includes(q.id);

            return (
              <div
                key={q.id}
                className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                  claimed
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : done
                    ? 'bg-amber-50 border-amber-400'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="text-2xl">{q.emoji}</span>
                  <div className="flex-1">
                    <div className="font-extrabold text-sm text-slate-800 leading-snug">
                      {q.title}
                    </div>
                    <div className="text-xs font-bold text-slate-500 mt-0.5">
                      Tiến độ: {Math.min(val, q.target)}/{q.target}
                    </div>
                  </div>
                </div>

                <div className="h-2.5 bg-white rounded-full overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {claimed ? (
                  <div className="py-1.5 rounded-xl bg-emerald-100 text-emerald-700 text-xs font-black text-center">
                    ✓ Đã nhận +{q.rewardStars} ⭐ hôm nay
                  </div>
                ) : done ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playVictory();
                      confetti({ particleCount: 60, spread: 60, origin: { y: 0.65 } });
                      voice.speak(`Chúc mừng bé nhận được ${q.rewardStars} ngôi sao!`);
                      onClaimQuest(q.id, q.rewardStars);
                    }}
                    className="toy-btn py-2 rounded-xl bg-amber-400 text-slate-900 border-2 border-amber-600 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hint-pulse"
                  >
                    <Gift className="w-4 h-4" />
                    Nhận Thưởng +{q.rewardStars} ⭐
                  </button>
                ) : (
                  <div className="py-1.5 rounded-xl bg-white text-slate-400 text-xs font-extrabold text-center border border-slate-200">
                    Phần thưởng: +{q.rewardStars} ⭐
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Special Emoji Sticker Pack */}
      <div className="toy-card rounded-3xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-gradient-to-r from-pink-50 via-amber-50 to-sky-50">
        <div className="flex items-center gap-4">
          <div className="grid grid-cols-3 gap-1 p-2 rounded-2xl bg-slate-800 shadow">
            {PREVIEW_ORDER.map((c) => (
              <span
                key={c}
                className="w-7 h-7 rounded-md bg-white flex items-center justify-center text-sm"
              >
                {STICKER_EMOJI[c]}
              </span>
            ))}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-lg text-slate-800">
                Bộ Sticker Biểu Tượng Đáng Yêu
              </h3>
              <span className="text-xs font-black bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full">
                HOT
              </span>
            </div>
            <p className="text-xs font-bold text-slate-600 mt-0.5">
              In hình đám mây, ngôi sao, cỏ 4 lá, cá heo, dâu tây và cam lên từng ô Rubik 3D!
            </p>
          </div>
        </div>

        {progress.emojiUnlocked ? (
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              onToggleEmoji();
            }}
            className={`toy-btn px-5 py-2.5 rounded-2xl border-2 font-extrabold text-sm cursor-pointer shrink-0 ${
              progress.emojiEnabled
                ? 'bg-emerald-500 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {progress.emojiEnabled ? '✓ Đang Bật Sticker Emoji' : 'Bật Sticker Emoji'}
          </button>
        ) : (
          <button
            type="button"
            disabled={progress.stars < EMOJI_COST}
            onClick={() => {
              sound.playVictory();
              confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
              voice.speak('Đã mở khóa bộ Sticker Biểu Tượng đáng yêu!');
              onUnlockEmoji(EMOJI_COST);
            }}
            className="toy-btn px-5 py-2.5 rounded-2xl bg-amber-400 text-slate-900 border-2 border-amber-600 font-black text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            Đổi {EMOJI_COST} ⭐ Mở Khóa
          </button>
        )}
      </div>

      {/* Cube Color Themes Shop */}
      <div className="toy-card rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-xl text-slate-800">
            🎨 Bộ Sưu Tập Sắc Màu Khối Rubik
          </h3>
          <div className="flex items-center gap-1 bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-black">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-600" />
            Bé đang có: {progress.stars} Sao
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CUBE_THEMES.map((th) => {
            const unlocked = progress.unlockedThemes.includes(th.id);
            const selected = progress.selectedTheme === th.id;
            const canAfford = progress.stars >= th.costStars;

            return (
              <div
                key={th.id}
                className={`rounded-3xl p-4 border-2 flex flex-col justify-between gap-3 transition-all ${
                  selected
                    ? 'bg-sky-50 border-sky-500 shadow-md'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base text-slate-800 flex items-center gap-1.5">
                      <span>{th.emoji}</span>
                      <span>{th.name}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      {th.description}
                    </p>
                  </div>
                </div>

                {/* Mini 6-color preview swatch */}
                <div
                  className="p-2.5 rounded-2xl grid grid-cols-6 gap-1.5 shadow-inner"
                  style={{ backgroundColor: th.bodyHex }}
                >
                  {PREVIEW_ORDER.map((c) => (
                    <div
                      key={c}
                      className="h-7 rounded-lg border border-black/15"
                      style={{ backgroundColor: th.stickers[c] }}
                    />
                  ))}
                </div>

                {selected ? (
                  <div className="py-2 rounded-2xl bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-1">
                    <Check className="w-4 h-4" />
                    Đang Sử Dụng
                  </div>
                ) : unlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      onSelectTheme(th.id);
                    }}
                    className="toy-btn py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-300 text-xs font-extrabold cursor-pointer"
                  >
                    Chọn Giao Diện Này
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      sound.playVictory();
                      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
                      voice.speak(`Đã mở khóa giao diện ${th.name}!`);
                      onUnlockTheme(th.id, th.costStars);
                    }}
                    className="toy-btn py-2 rounded-2xl bg-amber-400 text-slate-900 border-2 border-amber-600 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {canAfford ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Mở khóa ({th.costStars} ⭐)
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Cần {th.costStars} ⭐
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
