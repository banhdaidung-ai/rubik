import React from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { FACE_META, MOVE_INFO } from '../cube/types';
import type { Face, Move } from '../cube/types';

interface MoveControlsProps {
  onMove: (move: Move) => void;
  highlightedMove?: Move | null;
  disabled?: boolean;
  compact?: boolean;
}

const FACE_ORDER: Face[] = ['U', 'F', 'R', 'L', 'D', 'B'];

export const MoveControls: React.FC<MoveControlsProps> = ({
  onMove,
  highlightedMove = null,
  disabled = false,
  compact = false,
}) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {FACE_ORDER.map((face) => {
        const meta = FACE_META[face];
        const cwMove = face as Move;
        const ccwMove = `${face}'` as Move;
        const cwActive = highlightedMove === cwMove;
        const ccwActive = highlightedMove === ccwMove;

        return (
          <div
            key={face}
            className="rounded-2xl p-2 border-2 flex flex-col gap-1.5 transition-colors"
            style={{
              backgroundColor: meta.badgeBg,
              borderColor:
                cwActive || ccwActive ? '#FACC15' : meta.border,
            }}
          >
            <div className="flex items-center justify-between px-1">
              <span
                className="text-xs font-extrabold flex items-center gap-1.5"
                style={{ color: meta.badgeText }}
              >
                <span
                  className="inline-block w-3.5 h-3.5 rounded-md border border-slate-400/50 shadow-xs"
                  style={{ backgroundColor: meta.hex }}
                />
                Mặt {meta.nameVi}
              </span>
              <span
                className="text-[11px] font-black opacity-70"
                style={{ color: meta.badgeText }}
              >
                {face}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onMove(cwMove)}
                title={MOVE_INFO[cwMove].directionHint}
                className={`toy-btn rounded-xl font-extrabold flex items-center justify-center gap-1 cursor-pointer border-2 ${
                  compact ? 'py-1.5 text-xs' : 'py-2 text-sm'
                } ${
                  cwActive
                    ? 'bg-yellow-300 text-slate-900 border-yellow-500 hint-pulse'
                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5 shrink-0" />
                <span>{cwMove}</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onMove(ccwMove)}
                title={MOVE_INFO[ccwMove].directionHint}
                className={`toy-btn rounded-xl font-extrabold flex items-center justify-center gap-1 cursor-pointer border-2 ${
                  compact ? 'py-1.5 text-xs' : 'py-2 text-sm'
                } ${
                  ccwActive
                    ? 'bg-yellow-300 text-slate-900 border-yellow-500 hint-pulse'
                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{ccwMove}</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
