export type CubeSize = 2 | 3;

export type Face = 'U' | 'D' | 'L' | 'R' | 'F' | 'B';

export type SliceFace = 'M' | 'E' | 'S';

export type MoveFace = Face | SliceFace;

export type Move =
  | 'U' | "U'"
  | 'D' | "D'"
  | 'L' | "L'"
  | 'R' | "R'"
  | 'F' | "F'"
  | 'B' | "B'"
  | 'M' | "M'"
  | 'E' | "E'"
  | 'S' | "S'";

export type StickerColor = 'W' | 'Y' | 'O' | 'R' | 'G' | 'B' | 'K';

export interface CubieColors {
  U: StickerColor;
  D: StickerColor;
  L: StickerColor;
  R: StickerColor;
  F: StickerColor;
  B: StickerColor;
}

export interface CubieState {
  id: string;
  /** Integer coordinates: {-1, 0, 1} for 3x3; {-1, 1} for 2x2 */
  x: number;
  y: number;
  z: number;
  colors: CubieColors;
}

export interface MoveInfo {
  move: Move;
  face: MoveFace;
  axis: 'x' | 'y' | 'z';
  layer: number; // +1, 0 (middle slice), or -1
  angle: number; // +Math.PI/2 or -Math.PI/2 in Three.js right-handed coordinates
  label: string;
  kidName: string;
  directionHint: string;
  faceColorHex: string;
  faceNameVi: string;
}

export const STICKER_HEX: Record<StickerColor, string> = {
  W: '#FFFFFF', // Trắng (Trên - U)
  Y: '#FFD600', // Vàng (Dưới - D)
  G: '#00C853', // Xanh lá (Trước - F)
  B: '#2979FF', // Xanh dương (Sau - B)
  R: '#FF3D3D', // Đỏ (Phải - R)
  O: '#FF8A00', // Cam (Trái - L)
  K: '#1E2433', // Nhựa bên trong
};

export const STICKER_NAME_VI: Record<StickerColor, string> = {
  W: 'Trắng',
  Y: 'Vàng',
  G: 'Xanh lá',
  B: 'Xanh dương',
  R: 'Đỏ',
  O: 'Cam',
  K: 'Đen',
};

export const FACE_META: Record<
  Face,
  {
    nameVi: string;
    color: StickerColor;
    hex: string;
    badgeBg: string;
    badgeText: string;
    border: string;
  }
> = {
  U: {
    nameVi: 'Trên',
    color: 'W',
    hex: '#FFFFFF',
    badgeBg: '#F8FAFC',
    badgeText: '#334155',
    border: '#CBD5E1',
  },
  D: {
    nameVi: 'Dưới',
    color: 'Y',
    hex: '#FFD600',
    badgeBg: '#FEF9C3',
    badgeText: '#854D0E',
    border: '#FACC15',
  },
  F: {
    nameVi: 'Trước',
    color: 'G',
    hex: '#00C853',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
    border: '#4ADE80',
  },
  B: {
    nameVi: 'Sau',
    color: 'B',
    hex: '#2979FF',
    badgeBg: '#DBEAFE',
    badgeText: '#1E40AF',
    border: '#60A5FA',
  },
  R: {
    nameVi: 'Phải',
    color: 'R',
    hex: '#FF3D3D',
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    border: '#F87171',
  },
  L: {
    nameVi: 'Trái',
    color: 'O',
    hex: '#FF8A00',
    badgeBg: '#FFEDD5',
    badgeText: '#9A3412',
    border: '#FB923C',
  },
};

export const SLICE_META: Record<
  SliceFace,
  {
    nameVi: string;
    badgeBg: string;
    badgeText: string;
    border: string;
    accent: string;
  }
> = {
  M: {
    nameVi: 'Giữa Dọc',
    badgeBg: '#F3E8FF',
    badgeText: '#6B21A8',
    border: '#C084FC',
    accent: '#A855F7',
  },
  E: {
    nameVi: 'Giữa Ngang',
    badgeBg: '#E0F2FE',
    badgeText: '#075985',
    border: '#38BDF8',
    accent: '#0EA5E9',
  },
  S: {
    nameVi: 'Giữa Đứng',
    badgeBg: '#FCE7F3',
    badgeText: '#9D174D',
    border: '#F472B6',
    accent: '#EC4899',
  },
};

export const MOVE_INFO: Record<Move, MoveInfo> = {
  R: {
    move: 'R',
    face: 'R',
    axis: 'x',
    layer: 1,
    angle: -Math.PI / 2,
    label: 'R',
    kidName: 'Phải lên',
    directionHint: 'Đẩy mặt Phải (Đỏ) xoay lên trên',
    faceColorHex: '#FF3D3D',
    faceNameVi: 'Mặt Phải',
  },
  "R'": {
    move: "R'",
    face: 'R',
    axis: 'x',
    layer: 1,
    angle: Math.PI / 2,
    label: "R'",
    kidName: 'Phải xuống',
    directionHint: 'Kéo mặt Phải (Đỏ) xoay xuống dưới',
    faceColorHex: '#FF3D3D',
    faceNameVi: 'Mặt Phải',
  },
  L: {
    move: 'L',
    face: 'L',
    axis: 'x',
    layer: -1,
    angle: Math.PI / 2,
    label: 'L',
    kidName: 'Trái xuống',
    directionHint: 'Kéo mặt Trái (Cam) xoay xuống dưới',
    faceColorHex: '#FF8A00',
    faceNameVi: 'Mặt Trái',
  },
  "L'": {
    move: "L'",
    face: 'L',
    axis: 'x',
    layer: -1,
    angle: -Math.PI / 2,
    label: "L'",
    kidName: 'Trái lên',
    directionHint: 'Đẩy mặt Trái (Cam) xoay lên trên',
    faceColorHex: '#FF8A00',
    faceNameVi: 'Mặt Trái',
  },
  U: {
    move: 'U',
    face: 'U',
    axis: 'y',
    layer: 1,
    angle: -Math.PI / 2,
    label: 'U',
    kidName: 'Trên sang trái',
    directionHint: 'Xoay tầng Trên (Trắng) sang bên trái',
    faceColorHex: '#E2E8F0',
    faceNameVi: 'Mặt Trên',
  },
  "U'": {
    move: "U'",
    face: 'U',
    axis: 'y',
    layer: 1,
    angle: Math.PI / 2,
    label: "U'",
    kidName: 'Trên sang phải',
    directionHint: 'Xoay tầng Trên (Trắng) sang bên phải',
    faceColorHex: '#E2E8F0',
    faceNameVi: 'Mặt Trên',
  },
  D: {
    move: 'D',
    face: 'D',
    axis: 'y',
    layer: -1,
    angle: Math.PI / 2,
    label: 'D',
    kidName: 'Dưới sang phải',
    directionHint: 'Xoay tầng Dưới (Vàng) sang bên phải',
    faceColorHex: '#FFD600',
    faceNameVi: 'Mặt Dưới',
  },
  "D'": {
    move: "D'",
    face: 'D',
    axis: 'y',
    layer: -1,
    angle: -Math.PI / 2,
    label: "D'",
    kidName: 'Dưới sang trái',
    directionHint: 'Xoay tầng Dưới (Vàng) sang bên trái',
    faceColorHex: '#FFD600',
    faceNameVi: 'Mặt Dưới',
  },
  F: {
    move: 'F',
    face: 'F',
    axis: 'z',
    layer: 1,
    angle: -Math.PI / 2,
    label: 'F',
    kidName: 'Trước sang phải',
    directionHint: 'Xoay mặt Trước (Xanh lá) theo chiều kim đồng hồ',
    faceColorHex: '#00C853',
    faceNameVi: 'Mặt Trước',
  },
  "F'": {
    move: "F'",
    face: 'F',
    axis: 'z',
    layer: 1,
    angle: Math.PI / 2,
    label: "F'",
    kidName: 'Trước sang trái',
    directionHint: 'Xoay mặt Trước (Xanh lá) ngược chiều kim đồng hồ',
    faceColorHex: '#00C853',
    faceNameVi: 'Mặt Trước',
  },
  B: {
    move: 'B',
    face: 'B',
    axis: 'z',
    layer: -1,
    angle: Math.PI / 2,
    label: 'B',
    kidName: 'Sau sang trái',
    directionHint: 'Xoay mặt Sau (Xanh dương) theo chiều kim đồng hồ (nhìn từ sau)',
    faceColorHex: '#2979FF',
    faceNameVi: 'Mặt Sau',
  },
  "B'": {
    move: "B'",
    face: 'B',
    axis: 'z',
    layer: -1,
    angle: -Math.PI / 2,
    label: "B'",
    kidName: 'Sau sang phải',
    directionHint: 'Xoay mặt Sau (Xanh dương) ngược chiều kim đồng hồ (nhìn từ sau)',
    faceColorHex: '#2979FF',
    faceNameVi: 'Mặt Sau',
  },
  // Middle slice moves (3x3)
  M: {
    move: 'M',
    face: 'M',
    axis: 'x',
    layer: 0,
    angle: Math.PI / 2, // Same direction as L (downward in front)
    label: 'M',
    kidName: 'Giữa dọc xuống',
    directionHint: 'Kéo dãy Giữa Dọc xoay xuống dưới (cùng chiều mặt Trái)',
    faceColorHex: '#A855F7',
    faceNameVi: 'Dãy Giữa Dọc',
  },
  "M'": {
    move: "M'",
    face: 'M',
    axis: 'x',
    layer: 0,
    angle: -Math.PI / 2, // Same direction as R (upward in front)
    label: "M'",
    kidName: 'Giữa dọc lên',
    directionHint: 'Đẩy dãy Giữa Dọc xoay lên trên (cùng chiều mặt Phải)',
    faceColorHex: '#A855F7',
    faceNameVi: 'Dãy Giữa Dọc',
  },
  E: {
    move: 'E',
    face: 'E',
    axis: 'y',
    layer: 0,
    angle: Math.PI / 2, // Same direction as D (rightward in front)
    label: 'E',
    kidName: 'Giữa ngang sang phải',
    directionHint: 'Xoay dãy Giữa Ngang sang bên phải (cùng chiều mặt Dưới)',
    faceColorHex: '#0EA5E9',
    faceNameVi: 'Dãy Giữa Ngang',
  },
  "E'": {
    move: "E'",
    face: 'E',
    axis: 'y',
    layer: 0,
    angle: -Math.PI / 2, // Same direction as U (leftward in front)
    label: "E'",
    kidName: 'Giữa ngang sang trái',
    directionHint: 'Xoay dãy Giữa Ngang sang bên trái (cùng chiều mặt Trên)',
    faceColorHex: '#0EA5E9',
    faceNameVi: 'Dãy Giữa Ngang',
  },
  S: {
    move: 'S',
    face: 'S',
    axis: 'z',
    layer: 0,
    angle: -Math.PI / 2, // Same direction as F (clockwise from front)
    label: 'S',
    kidName: 'Giữa đứng sang phải',
    directionHint: 'Xoay dãy Giữa Đứng theo chiều kim đồng hồ (cùng chiều mặt Trước)',
    faceColorHex: '#EC4899',
    faceNameVi: 'Dãy Giữa Đứng',
  },
  "S'": {
    move: "S'",
    face: 'S',
    axis: 'z',
    layer: 0,
    angle: Math.PI / 2, // Counter-clockwise from front
    label: "S'",
    kidName: 'Giữa đứng sang trái',
    directionHint: 'Xoay dãy Giữa Đứng ngược chiều kim đồng hồ',
    faceColorHex: '#EC4899',
    faceNameVi: 'Dãy Giữa Đứng',
  },
};

export const ALL_MOVES: Move[] = [
  'U', "U'", 'D', "D'", 'L', "L'", 'R', "R'", 'F', "F'", 'B', "B'",
  'M', "M'", 'E', "E'", 'S', "S'",
];
