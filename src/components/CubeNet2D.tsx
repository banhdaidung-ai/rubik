import React from 'react';
import { getFaceGrids } from '../cube/cubeLogic';
import { STICKER_EMOJI, getThemeById } from '../cube/themes';
import type {
  CubeSize,
  CubieState,
  Face,
  StickerColor,
} from '../cube/types';

interface CubeNet2DProps {
  cubies: CubieState[];
  size: CubeSize;
  compact?: boolean;
  themeId?: string;
  emojiEnabled?: boolean;
}

const FACE_LABEL: Record<Face, string> = {
  U: 'Trên',
  D: 'Dưới',
  L: 'Trái',
  R: 'Phải',
  F: 'Trước',
  B: 'Sau',
};

const FaceGrid: React.FC<{
  grid: StickerColor[][];
  label: string;
  compact?: boolean;
  palette: Record<StickerColor, string>;
  bodyHex: string;
  emojiEnabled?: boolean;
}> = ({ grid, label, compact, palette, bodyHex, emojiEnabled }) => {
  const cellSize = compact
    ? grid.length === 2
      ? 16
      : 12
    : grid.length === 2
    ? 22
    : 17;
  return (
    <div className="flex flex-col items-center">
      <div
        className="grid gap-[2px] p-[3px] rounded-md shadow-inner"
        style={{
          backgroundColor: bodyHex,
          gridTemplateColumns: `repeat(${grid.length}, ${cellSize}px)`,
        }}
        title={label}
      >
        {grid.flat().map((color, idx) => (
          <div
            key={idx}
            className="rounded-[3px] flex items-center justify-center leading-none overflow-hidden"
            style={{
              width: cellSize,
              height: cellSize,
              backgroundColor: palette[color],
              boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.45)',
              fontSize: Math.max(8, Math.floor(cellSize * 0.65)),
            }}
          >
            {emojiEnabled ? STICKER_EMOJI[color] : null}
          </div>
        ))}
      </div>
      {!compact && (
        <span className="text-[10px] font-bold text-slate-500 mt-0.5">
          {label}
        </span>
      )}
    </div>
  );
};

export const CubeNet2D: React.FC<CubeNet2DProps> = ({
  cubies,
  size,
  compact = false,
  themeId = 'classic',
  emojiEnabled = false,
}) => {
  const grids = getFaceGrids(cubies, size);
  const theme = getThemeById(themeId);

  return (
    <div className="inline-grid grid-cols-4 gap-1.5 items-center justify-items-center select-none">
      <div />
      <FaceGrid
        grid={grids.U}
        label={FACE_LABEL.U}
        compact={compact}
        palette={theme.stickers}
        bodyHex={theme.bodyHex}
        emojiEnabled={emojiEnabled}
      />
      <div />
      <div />

      <FaceGrid
        grid={grids.L}
        label={FACE_LABEL.L}
        compact={compact}
        palette={theme.stickers}
        bodyHex={theme.bodyHex}
        emojiEnabled={emojiEnabled}
      />
      <FaceGrid
        grid={grids.F}
        label={FACE_LABEL.F}
        compact={compact}
        palette={theme.stickers}
        bodyHex={theme.bodyHex}
        emojiEnabled={emojiEnabled}
      />
      <FaceGrid
        grid={grids.R}
        label={FACE_LABEL.R}
        compact={compact}
        palette={theme.stickers}
        bodyHex={theme.bodyHex}
        emojiEnabled={emojiEnabled}
      />
      <FaceGrid
        grid={grids.B}
        label={FACE_LABEL.B}
        compact={compact}
        palette={theme.stickers}
        bodyHex={theme.bodyHex}
        emojiEnabled={emojiEnabled}
      />

      <div />
      <FaceGrid
        grid={grids.D}
        label={FACE_LABEL.D}
        compact={compact}
        palette={theme.stickers}
        bodyHex={theme.bodyHex}
        emojiEnabled={emojiEnabled}
      />
      <div />
      <div />
    </div>
  );
};
