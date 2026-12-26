import { applyMoves, createSolvedCube, invertMove } from './cubeLogic';
import type { CubieState, Face, Move, StickerColor } from './types';

/**
 * Creates a solved 3x3 cube held in the standard real-world beginner orientation:
 * White (W) on Bottom (D), Yellow (Y) on Top (U), Green (G) in Front (F),
 * Blue (B) in Back (B), Orange (O) on Right (R), Red (R) on Left (L).
 * (Matches exact physical chirality of a standard WCA Rubik's cube flipped upside-down!)
 */
export function createYellowTopCube(): CubieState[] {
  return createSolvedCube(3).map((c) => ({
    ...c,
    colors: {
      U: c.y === 1 ? 'Y' : ('K' as StickerColor),
      D: c.y === -1 ? 'W' : ('K' as StickerColor),
      F: c.z === 1 ? 'G' : ('K' as StickerColor),
      B: c.z === -1 ? 'B' : ('K' as StickerColor),
      R: c.x === 1 ? 'O' : ('K' as StickerColor),
      L: c.x === -1 ? 'R' : ('K' as StickerColor),
    },
  }));
}

export interface RealLayerCase {
  id: string;
  name: string;
  badge: string;
  holdGuide: string;
  formulaLabel: string;
  explanation: string;
  setupMoves: Move[];
  solutionMoves: Move[];
  stepNotes: string[];
  /** Optional verification key for automated test suite */
  goalCheck:
    | 'white-cross'
    | 'first-layer'
    | 'second-layer'
    | 'yellow-cross'
    | 'yellow-edges'
    | 'yellow-corner-pos'
    | 'full-solved';
}

export interface RealLayerStage {
  id: string;
  stageNumber: number;
  layerGroup: 'Tầng 1' | 'Tầng 2' | 'Tầng 3';
  title: string;
  emoji: string;
  color: string;
  summary: string;
  cases: RealLayerCase[];
}

function rev(moves: Move[]): Move[] {
  return moves.slice().reverse().map(invertMove);
}

// Helper: verify specific layer goals on a Yellow-Top / White-Bottom cube
export function checkRealLayerGoal(
  cubies: CubieState[],
  goal: RealLayerCase['goalCheck']
): boolean {
  const at = (x: number, y: number, z: number) =>
    cubies.find((c) => c.x === x && c.y === y && c.z === z)!;

  const target: Record<Face, StickerColor> = {
    U: at(0, 1, 0).colors.U,
    D: at(0, -1, 0).colors.D,
    F: at(0, 0, 1).colors.F,
    B: at(0, 0, -1).colors.B,
    R: at(1, 0, 0).colors.R,
    L: at(-1, 0, 0).colors.L,
  };

  const whiteCrossOk =
    at(0, -1, 1).colors.D === target.D &&
    at(0, -1, 1).colors.F === target.F &&
    at(1, -1, 0).colors.D === target.D &&
    at(1, -1, 0).colors.R === target.R &&
    at(0, -1, -1).colors.D === target.D &&
    at(0, -1, -1).colors.B === target.B &&
    at(-1, -1, 0).colors.D === target.D &&
    at(-1, -1, 0).colors.L === target.L;

  if (goal === 'white-cross') return whiteCrossOk;

  const firstLayerOk =
    whiteCrossOk &&
    at(1, -1, 1).colors.D === target.D &&
    at(1, -1, 1).colors.F === target.F &&
    at(1, -1, 1).colors.R === target.R &&
    at(-1, -1, 1).colors.D === target.D &&
    at(-1, -1, 1).colors.F === target.F &&
    at(-1, -1, 1).colors.L === target.L &&
    at(1, -1, -1).colors.D === target.D &&
    at(1, -1, -1).colors.B === target.B &&
    at(1, -1, -1).colors.R === target.R &&
    at(-1, -1, -1).colors.D === target.D &&
    at(-1, -1, -1).colors.B === target.B &&
    at(-1, -1, -1).colors.L === target.L;

  if (goal === 'first-layer') return firstLayerOk;

  const secondLayerOk =
    firstLayerOk &&
    at(1, 0, 1).colors.F === target.F &&
    at(1, 0, 1).colors.R === target.R &&
    at(-1, 0, 1).colors.F === target.F &&
    at(-1, 0, 1).colors.L === target.L &&
    at(1, 0, -1).colors.B === target.B &&
    at(1, 0, -1).colors.R === target.R &&
    at(-1, 0, -1).colors.B === target.B &&
    at(-1, 0, -1).colors.L === target.L;

  if (goal === 'second-layer') return secondLayerOk;

  const yellowCrossOk =
    secondLayerOk &&
    at(0, 1, 1).colors.U === target.U &&
    at(1, 1, 0).colors.U === target.U &&
    at(0, 1, -1).colors.U === target.U &&
    at(-1, 1, 0).colors.U === target.U;

  if (goal === 'yellow-cross') return yellowCrossOk;

  const yellowEdgesOk =
    yellowCrossOk &&
    at(0, 1, 1).colors.F === target.F &&
    at(1, 1, 0).colors.R === target.R &&
    at(0, 1, -1).colors.B === target.B &&
    at(-1, 1, 0).colors.L === target.L;

  if (goal === 'yellow-edges') return yellowEdgesOk;

  const hasColors = (x: number, z: number, fX: Face, fZ: Face) => {
    const vals = Object.values(at(x, 1, z).colors).filter((v) => v !== 'K');
    return (
      vals.includes(target.U) &&
      vals.includes(target[fX]) &&
      vals.includes(target[fZ])
    );
  };

  const yellowCornerPosOk =
    yellowEdgesOk &&
    hasColors(1, 1, 'R', 'F') &&
    hasColors(-1, 1, 'L', 'F') &&
    hasColors(1, -1, 'R', 'B') &&
    hasColors(-1, -1, 'L', 'B');

  if (goal === 'yellow-corner-pos') return yellowCornerPosOk;

  return (
    yellowCornerPosOk &&
    at(1, 1, 1).colors.U === target.U &&
    at(-1, 1, 1).colors.U === target.U &&
    at(1, 1, -1).colors.U === target.U &&
    at(-1, 1, -1).colors.U === target.U
  );
}

// Precomputed real-world move sequences
const c1_top: Move[] = ['F', 'F'];
const c1_flip: Move[] = ["F'", 'U', "L'", "U'"];
const c1_mid: Move[] = ['R', 'U', "R'", 'F', 'F'];

const c2_right: Move[] = ['R', 'U', "R'"];
const c2_front: Move[] = ['U', 'R', "U'", "R'"];
const c2_up: Move[] = ['R', 'U', 'U', "R'", "U'", 'R', 'U', "R'"];

const c3_right: Move[] = ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'];
const c3_left: Move[] = ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"];
const c3_stuck: Move[] = [
  'R', 'U', "R'", "U'", "F'", 'U', 'F',
  'U', 'U',
  'U', 'R', "U'", "R'", "U'", "F'", 'U', 'F',
];

const c4_line: Move[] = ['F', 'R', 'U', "R'", "U'", "F'"];
const c4_lshape: Move[] = ['F', 'U', 'R', "U'", "R'", "F'"];
const c4_dot: Move[] = [
  'F', 'R', 'U', "R'", "U'", "F'",
  'U', 'U',
  'F', 'U', 'R', "U'", "R'", "F'",
];

const c5_adj: Move[] = ['R', 'U', "R'", 'U', 'R', 'U', 'U', "R'", 'U'];
const c5_opp: Move[] = [
  'R', 'U', "R'", 'U', 'R', 'U', 'U', "R'",
  'U',
  'R', 'U', "R'", 'U', 'R', 'U', 'U', "R'", 'U',
];

const c6_one: Move[] = ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'];
const c6_double: Move[] = [
  'U', 'R', "U'", "L'", 'U', "R'", "U'", 'L',
  'U', 'R', "U'", "L'", 'U', "R'", "U'", 'L',
];

const c7_two: Move[] = [
  "R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D',
  'U',
  "D'", "R'", 'D', 'R', "D'", "R'", 'D', 'R',
  "U'",
];
const c7_three: Move[] = [
  "R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D',
  'U',
  "R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D',
  'U',
  "R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D',
  'U', 'U',
];

export const REAL_LAYER_STAGES: RealLayerStage[] = [
  {
    id: 'stage-1-cross',
    stageNumber: 1,
    layerGroup: 'Tầng 1',
    title: 'Chữ Thập Trắng (Mặt Đáy)',
    emoji: '🌼',
    color: '#10B981',
    summary:
      'Đặt mặt Trắng xuống ĐÁY, mặt Vàng lên ĐỈNH. Đưa 4 viên cạnh Trắng xuống đáy sao cho màu bên hông khớp đúng tâm!',
    cases: [
      {
        id: 's1-top-drop',
        name: 'Cạnh Trắng ở Đỉnh (Khớp tâm)',
        badge: 'Dễ nhất',
        holdGuide:
          'Xoay tầng Trên (U) cho màu hông của viên Trắng trùng tâm mặt Trước (Xanh lá), rồi lật 2 vòng xuống đáy!',
        formulaLabel: 'F2 (F F)',
        explanation: 'Lật thẳng 180° từ đỉnh xuống đáy tạo cánh chữ thập Trắng.',
        setupMoves: rev(c1_top),
        solutionMoves: c1_top,
        stepNotes: [
          'Xoay mặt Trước sang phải lần 1 (F)',
          'Xoay mặt Trước sang phải lần 2 (F) — Cạnh Trắng xuống đáy khít tâm!',
        ],
        goalCheck: 'white-cross',
      },
      {
        id: 's1-flipped',
        name: 'Cạnh Trắng ở Đỉnh bị lật ngược',
        badge: 'Rất hay gặp',
        holdGuide:
          'Viên Trắng đã ở trên mặt Trước nhưng mặt Trắng lại quay ra trước thay vì hướng lên trời.',
        formulaLabel: "F' U L' U'",
        explanation: 'Nghiêng sang bên Trái rồi hạ xuống khít đúng màu tâm Xanh lá.',
        setupMoves: rev(c1_flip),
        solutionMoves: c1_flip,
        stepNotes: [
          'Xoay mặt Trước sang trái (F\')',
          'Xoay tầng Trên sang trái (U)',
          'Đẩy mặt Trái lên (L\') để mở đường',
          'Trả tầng Trên sang phải (U\') — Khớp chữ thập Trắng!',
        ],
        goalCheck: 'white-cross',
      },
      {
        id: 's1-middle',
        name: 'Cạnh Trắng kẹt ở Tầng Giữa',
        badge: 'Xử lý kẹt',
        holdGuide:
          'Cạnh Trắng-Xanh lá đang nằm kẹt ở khe giữa bên Phải: đẩy lên tầng Trên trước rồi lật xuống Đáy!',
        formulaLabel: "R U R' F2",
        explanation: 'Nhấc viên cạnh lên đỉnh bằng mặt Phải, trả mặt Phải về, rồi lật xuống đáy.',
        setupMoves: rev(c1_mid),
        solutionMoves: c1_mid,
        stepNotes: [
          'Đẩy mặt Phải lên (R) nhấc viên Trắng lên tầng Trên',
          'Xoay tầng Trên sang trái (U) đưa về mặt Trước',
          'Trả mặt Phải xuống (R\') giữ nguyên các cánh cũ',
          'Lật mặt Trước lần 1 (F)',
          'Lật mặt Trước lần 2 (F) — Về đúng đáy Trắng!',
        ],
        goalCheck: 'white-cross',
      },
    ],
  },
  {
    id: 'stage-2-corners',
    stageNumber: 2,
    layerGroup: 'Tầng 1',
    title: 'Hoàn Thiện 4 Góc Tầng 1',
    emoji: '🏠',
    color: '#06B6D4',
    summary:
      'Đưa từng viên góc có màu Trắng lên ngay phía trên ngôi nhà của nó (góc Trên-Phải-Trước), rồi dùng Vũ Điệu Tay Phải đưa xuống!',
    cases: [
      {
        id: 's2-white-right',
        name: 'Màu Trắng quay sang bên Phải',
        badge: '3 bước siêu nhanh',
        holdGuide:
          'Đặt viên góc Trắng ở Trên-Phải-Trước với ô Trắng nhìn sang mặt Phải (Cam).',
        formulaLabel: "R U R'",
        explanation: 'Mở thang máy Phải lên đón góc rồi hạ ngay xuống Tầng 1!',
        setupMoves: rev(c2_right),
        solutionMoves: c2_right,
        stepNotes: [
          'Nhấc mặt Phải lên (R)',
          'Xoay tầng Trên sang trái (U) đưa góc vào thang máy',
          'Hạ mặt Phải xuống (R\') — Khớp khít Tầng 1!',
        ],
        goalCheck: 'first-layer',
      },
      {
        id: 's2-white-front',
        name: 'Màu Trắng quay thẳng về Trước',
        badge: '4 bước',
        holdGuide:
          'Viên góc ở Trên-Phải-Trước với ô Trắng nhìn thẳng vào mặt bé (phía Trước).',
        formulaLabel: "U R U' R'",
        explanation: 'Cho góc lùi qua trái, mở thang máy Phải, đón vào rồi hạ xuống!',
        setupMoves: rev(c2_front),
        solutionMoves: c2_front,
        stepNotes: [
          'Xoay tầng Trên sang trái (U)',
          'Nhấc mặt Phải lên (R)',
          'Xoay tầng Trên sang phải (U\') đón góc vào',
          'Hạ mặt Phải xuống (R\') — Hoàn chỉnh góc Tầng 1!',
        ],
        goalCheck: 'first-layer',
      },
      {
        id: 's2-white-up',
        name: 'Màu Trắng hướng thẳng Lên Trời',
        badge: 'Lật góc trên',
        holdGuide:
          'Ô màu Trắng đang nằm ngửa hẳn lên mặt Đỉnh — xoay 2 vòng U để lật sang bên Phải rồi hạ xuống!',
        formulaLabel: "R U2 R' U' R U R'",
        explanation: 'Lật viên góc úp xuống trước, rồi dùng công thức 3 bước quen thuộc.',
        setupMoves: rev(c2_up),
        solutionMoves: c2_up,
        stepNotes: [
          'Nhấc mặt Phải lên (R)',
          'Xoay tầng Trên sang trái lần 1 (U)',
          'Xoay tầng Trên sang trái lần 2 (U) để lật ô Trắng',
          'Hạ mặt Phải xuống (R\')',
          'Xoay tầng Trên sang phải (U\') đưa góc về góc chờ',
          'Nhấc mặt Phải lên (R)',
          'Đón góc vào (U)',
          'Hạ mặt Phải xuống (R\') — Đẹp xuất sắc!',
        ],
        goalCheck: 'first-layer',
      },
    ],
  },
  {
    id: 'stage-3-f2l',
    stageNumber: 3,
    layerGroup: 'Tầng 2',
    title: 'Ghép 4 Viên Cạnh Tầng 2',
    emoji: '🏢',
    color: '#0EA5E9',
    summary:
      'Tìm viên cạnh ở tầng Trên KHÔNG có màu Vàng, xoay cho màu trước trùng tâm tạo chữ T ngược, rồi đưa sang khe Phải hoặc Trái!',
    cases: [
      {
        id: 's3-go-right',
        name: 'Đưa cạnh xuống khe bên Phải',
        badge: 'Phổ biến nhất',
        holdGuide:
          'Màu mặt Trước của viên cạnh trùng tâm Xanh lá; màu trên đỉnh (Cam) trùng tâm bên Phải.',
        formulaLabel: "U R U' R' U' F' U F",
        explanation: 'Lùi xa sang trái -> Vũ Điệu Tay Phải -> Mở cửa Trước đón cặp viên xuống!',
        setupMoves: rev(c3_right),
        solutionMoves: c3_right,
        stepNotes: [
          'Lùi ra xa bên phải: Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang phải (U\')',
          'Phải xuống (R\')',
          'Trên sang phải (U\')',
          'Mở cửa Trước sang trái (F\')',
          'Đưa cặp viên vào: Trên sang trái (U)',
          'Đóng cửa Trước sang phải (F) — Xong khe Phải Tầng 2!',
        ],
        goalCheck: 'second-layer',
      },
      {
        id: 's3-go-left',
        name: 'Đưa cạnh xuống khe bên Trái',
        badge: 'Đối xứng trái',
        holdGuide:
          'Màu mặt Trước của viên cạnh trùng tâm Xanh lá; màu trên đỉnh (Đỏ) trùng tâm bên Trái.',
        formulaLabel: "U' L' U L U F U' F'",
        explanation: 'Lùi xa sang phải -> Vũ Điệu Tay Trái -> Mở cửa Trước đón cặp viên xuống!',
        setupMoves: rev(c3_left),
        solutionMoves: c3_left,
        stepNotes: [
          'Lùi ra xa bên trái: Trên sang phải (U\')',
          'Trái lên (L\')',
          'Trên sang trái (U)',
          'Trái xuống (L)',
          'Trên sang trái (U)',
          'Mở cửa Trước sang phải (F)',
          'Đưa cặp viên vào: Trên sang phải (U\')',
          'Đóng cửa Trước sang trái (F\') — Xong khe Trái Tầng 2!',
        ],
        goalCheck: 'second-layer',
      },
      {
        id: 's3-flipped-in-slot',
        name: 'Cạnh bị kẹt ngược màu trong khe',
        badge: 'Gỡ kẹt thực tế',
        holdGuide:
          'Viên cạnh Xanh-Cam đã nằm ở khe Phải nhưng bị lộn ngược 2 màu! Ta đẩy ra tầng Trên rồi lắp lại cho đúng.',
        formulaLabel: "(Đẩy ra) → U2 → (Lắp vào Phải)",
        explanation: 'Dùng công thức khe Phải đẩy viên bị lộn lên đỉnh, xoay U2 rồi chèn lại!',
        setupMoves: rev(c3_stuck),
        solutionMoves: c3_stuck,
        stepNotes: [
          'Đẩy ra 1/7: Phải lên (R)',
          'Đẩy ra 2/7: Trên sang trái (U)',
          'Đẩy ra 3/7: Phải xuống (R\')',
          'Đẩy ra 4/7: Trên sang phải (U\')',
          'Đẩy ra 5/7: Trước sang trái (F\')',
          'Đẩy ra 6/7: Trên sang trái (U)',
          'Đẩy ra 7/7: Trước sang phải (F) — Đã đẩy lên đỉnh!',
          'Xoay tầng Trên nửa vòng lần 1 (U)',
          'Xoay tầng Trên nửa vòng lần 2 (U)',
          'Lắp lại 1/8: Trên sang trái (U)',
          'Lắp lại 2/8: Phải lên (R)',
          'Lắp lại 3/8: Trên sang phải (U\')',
          'Lắp lại 4/8: Phải xuống (R\')',
          'Lắp lại 5/8: Trên sang phải (U\')',
          'Lắp lại 6/8: Trước sang trái (F\')',
          'Lắp lại 7/8: Trên sang trái (U)',
          'Lắp lại 8/8: Trước sang phải (F) — Gỡ ngược hoàn hảo!',
        ],
        goalCheck: 'second-layer',
      },
    ],
  },
  {
    id: 'stage-4-yellow-cross',
    stageNumber: 4,
    layerGroup: 'Tầng 3',
    title: 'Tạo Chữ Thập Vàng Mặt Đỉnh',
    emoji: '⭐',
    color: '#EAB308',
    summary:
      'Nhìn xuống mặt Vàng trên đỉnh (chỉ nhìn 4 viên cạnh + tâm, bỏ qua 4 góc): sẽ ra 1 trong 3 hình kinh điển: Đường Thẳng, Chữ L, hoặc Chấm Tròn!',
    cases: [
      {
        id: 's4-line',
        name: 'Hình Đường Thẳng Ngang (—)',
        badge: '1 công thức xong ngay',
        holdGuide:
          'Cầm cục Rubik sao cho đường thẳng 3 ô Vàng nằm NGANG (từ Trái sang Phải), KHÔNG để dọc!',
        formulaLabel: "F (R U R' U') F'",
        explanation: 'Mở cửa Trước -> 1 lần Vũ Điệu Tay Phải -> Đóng cửa Trước!',
        setupMoves: rev(c4_line),
        solutionMoves: c4_line,
        stepNotes: [
          'Mở cửa: Mặt Trước sang phải (F)',
          'Phải lên (R)',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang phải (U\')',
          'Đóng cửa: Mặt Trước sang trái (F\') — Hiện Chữ Thập Vàng!',
        ],
        goalCheck: 'yellow-cross',
      },
      {
        id: 's4-lshape',
        name: 'Hình Chữ L (Góc 9 Giờ ┘)',
        badge: 'Đặt đúng góc 9h',
        holdGuide:
          'Xoay mặt Đỉnh sao cho 2 cánh Vàng tạo hình góc 9 giờ (1 cánh ở Sau, 1 cánh ở Trái) rồi làm công thức ngắn!',
        formulaLabel: "F (U R U' R') F'",
        explanation: 'Mở cửa Trước -> Xoay Trên trước rồi Phải lên -> Đóng cửa Trước là ra Chữ Thập ngay!',
        setupMoves: rev(c4_lshape),
        solutionMoves: c4_lshape,
        stepNotes: [
          'Mở cửa: Mặt Trước sang phải (F)',
          'Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang phải (U\')',
          'Phải xuống (R\')',
          'Đóng cửa: Mặt Trước sang trái (F\') — Xong Chữ Thập Vàng!',
        ],
        goalCheck: 'yellow-cross',
      },
      {
        id: 's4-dot',
        name: 'Hình Chấm Tròn (Chỉ mỗi tâm Vàng)',
        badge: 'Kết hợp 2 bước',
        holdGuide:
          'Cầm hướng nào cũng được: làm công thức Đường Thẳng để biến thành Chữ L, xoay U2 về góc 9h rồi làm công thức Chữ L!',
        formulaLabel: "F R U R' U' F' → U2 → F U R U' R' F'",
        explanation: 'Biến Chấm Tròn → Chữ L → Chữ Thập Vàng siêu mượt!',
        setupMoves: rev(c4_dot),
        solutionMoves: c4_dot,
        stepNotes: [
          'Bước 1 (Tạo chữ L): Trước sang phải (F)',
          'Phải lên (R)',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang phải (U\')',
          'Trước sang trái (F\') — Đã ra chữ L!',
          'Xoay mặt Đỉnh về góc 9 giờ: U lần 1',
          'Xoay mặt Đỉnh về góc 9 giờ: U lần 2',
          'Bước 2 (Tạo chữ thập): Trước sang phải (F)',
          'Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang phải (U\')',
          'Phải xuống (R\')',
          'Trước sang trái (F\') — Rực rỡ Chữ Thập Vàng!',
        ],
        goalCheck: 'yellow-cross',
      },
    ],
  },
  {
    id: 'stage-5-yellow-edges',
    stageNumber: 5,
    layerGroup: 'Tầng 3',
    title: 'Xếp 4 Cạnh Vàng Trùng Màu Tâm',
    emoji: '🧭',
    color: '#8B5CF6',
    summary:
      'Xoay tầng Trên (U) để tìm ít nhất 2 viên cạnh Vàng trùng màu với tâm bên hông: hoặc 2 cạnh KỀ NHAU, hoặc 2 cạnh ĐỐI DIỆN nhau!',
    cases: [
      {
        id: 's5-adjacent',
        name: '2 Cạnh Đúng Kề Nhau',
        badge: 'Hay gặp nhất',
        holdGuide:
          'Đặt 2 cạnh đã đúng ở mặt SAU và mặt PHẢI (2 cạnh sai ở Trước và Trái), rồi dùng công thức Chú Cá Vàng + U!',
        formulaLabel: "R U R' U R U2 R' U",
        explanation: 'Hoán đổi 2 viên cạnh Trước và Trái để cả 4 cạnh trùng tâm!',
        setupMoves: rev(c5_adj),
        solutionMoves: c5_adj,
        stepNotes: [
          'Phải lên (R)',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang trái lần 1 (U)',
          'Trên sang trái lần 2 (U)',
          'Phải xuống (R\')',
          'Khóa cạnh trùng tâm: Trên sang trái (U) — Đúng cả 4 cạnh!',
        ],
        goalCheck: 'yellow-edges',
      },
      {
        id: 's5-opposite',
        name: '2 Cạnh Đúng Đối Diện Nhau',
        badge: 'Làm 2 nhịp',
        holdGuide:
          'Khi 2 cạnh đúng nằm đối diện (Trước-Sau hoặc Trái-Phải), làm 1 lần Sune để biến về 2 cạnh kề nhau, rồi làm thêm 1 lần nữa!',
        formulaLabel: "Sune → U → Sune → U",
        explanation: 'Nhịp 1 biến đối diện thành kề nhau; nhịp 2 khóa chặt cả 4 cạnh!',
        setupMoves: rev(c5_opp),
        solutionMoves: c5_opp,
        stepNotes: [
          'Nhịp 1: Phải lên (R)',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang trái lần 1 (U)',
          'Trên sang trái lần 2 (U)',
          'Phải xuống (R\')',
          'Xoay U đặt 2 cạnh đúng về Sau & Phải',
          'Nhịp 2: Phải lên (R)',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang trái lần 1 (U)',
          'Trên sang trái lần 2 (U)',
          'Phải xuống (R\')',
          'Khóa cuối: Trên sang trái (U) — Khớp cả 4 tâm!',
        ],
        goalCheck: 'yellow-edges',
      },
    ],
  },
  {
    id: 'stage-6-corner-pos',
    stageNumber: 6,
    layerGroup: 'Tầng 3',
    title: 'Đưa 4 Góc Vàng Về Đúng Vị Trí',
    emoji: '📐',
    color: '#EC4899',
    summary:
      'Tìm 1 viên góc có đúng 3 màu của 3 mặt xung quanh (chưa cần quay vàng lên trời), giữ góc đó ở Trên-Phải-Trước rồi xoay vòng 3 góc kia!',
    cases: [
      {
        id: 's6-niklas-1',
        name: 'Đổi vòng 3 góc (1 lần Niklas)',
        badge: 'Chuẩn thực tế',
        holdGuide:
          'Giữ góc đã đúng vị trí ở Trên-Phải-Trước (UFR) để không bị xê dịch, 3 góc kia sẽ đổi vòng về đúng chỗ!',
        formulaLabel: "U R U' L' U R' U' L",
        explanation: 'Nhấc lần lượt thang máy Phải rồi thang máy Trái, hạ Phải rồi hạ Trái!',
        setupMoves: rev(c6_one),
        solutionMoves: c6_one,
        stepNotes: [
          'Trên sang trái (U)',
          'Nhấc Phải lên (R)',
          'Trên sang phải (U\')',
          'Nhấc Trái lên (L\')',
          'Trên sang trái (U)',
          'Hạ Phải xuống (R\')',
          'Trên sang phải (U\')',
          'Hạ Trái xuống (L) — Cả 4 góc đã đứng đúng vị trí!',
        ],
        goalCheck: 'yellow-corner-pos',
      },
      {
        id: 's6-niklas-2',
        name: 'Đổi vòng 3 góc (Cần 2 lần Niklas)',
        badge: 'Xoay ngược vòng',
        holdGuide:
          'Nếu sau 1 lần Niklas mà 3 góc chưa vào đúng chỗ, chỉ cần làm thêm 1 lần y hệt nữa là chắc chắn khớp!',
        formulaLabel: "(U R U' L' U R' U' L) × 2",
        explanation: 'Lặp đúng công thức Niklas 2 lần giữ nguyên góc Trên-Phải-Trước.',
        setupMoves: rev(c6_double),
        solutionMoves: c6_double,
        stepNotes: [
          'Lần 1: Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang phải (U\')',
          'Trái lên (L\')',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang phải (U\')',
          'Trái xuống (L)',
          'Lần 2: Trên sang trái (U)',
          'Phải lên (R)',
          'Trên sang phải (U\')',
          'Trái lên (L\')',
          'Trên sang trái (U)',
          'Phải xuống (R\')',
          'Trên sang phải (U\')',
          'Trái xuống (L) — 4 góc vào đúng nhà 100%!',
        ],
        goalCheck: 'yellow-corner-pos',
      },
    ],
  },
  {
    id: 'stage-7-finish',
    stageNumber: 7,
    layerGroup: 'Tầng 3',
    title: 'Lật Góc Vàng Về Đích Hoàn Thành!',
    emoji: '🏆',
    color: '#F59E0B',
    summary:
      'Bước cuối cùng: Cầm cố định cục Rubik, lật từng góc tại Trên-Phải-Trước bằng nhịp R\' D\' R D, xong góc nào thì CHỈ XOAY tầng U đón góc tiếp theo!',
    cases: [
      {
        id: 's7-two-corners',
        name: 'Còn 2 góc cuối chưa lật Vàng',
        badge: 'Về đích!',
        holdGuide:
          'Đặt góc chưa đúng đầu tiên ở Trên-Phải-Trước. Nhớ: tuyệt đối không xoay cả cục Rubik trên tay, chỉ xoay U để đón góc thứ 2!',
        formulaLabel: "(R' D' R D)×2 → U → (D' R' D R)×2 → U'",
        explanation: 'Lật xong góc 2 là tầng dưới tự động khớp lại hoàn hảo cả 6 mặt!',
        setupMoves: rev(c7_two),
        solutionMoves: c7_two,
        stepNotes: [
          'Lật góc 1 (nhịp 1): Phải xuống (R\')',
          'Dưới sang trái (D\')',
          'Phải lên (R)',
          'Dưới sang phải (D)',
          'Lật góc 1 (nhịp 2): Phải xuống (R\')',
          'Dưới sang trái (D\')',
          'Phải lên (R)',
          'Dưới sang phải (D) — Góc 1 đã lên Vàng!',
          'Đón góc 2: CHỈ xoay tầng Trên sang trái (U)',
          'Lật góc 2 (nhịp 1): Dưới sang trái (D\')',
          'Phải xuống (R\')',
          'Dưới sang phải (D)',
          'Phải lên (R)',
          'Lật góc 2 (nhịp 2): Dưới sang trái (D\')',
          'Phải xuống (R\')',
          'Dưới sang phải (D)',
          'Phải lên (R)',
          'Khóa tầng Trên về đúng màu (U\') — HOÀN THÀNH 100%!',
        ],
        goalCheck: 'full-solved',
      },
      {
        id: 's7-three-corners',
        name: 'Còn 3 góc cuối cùng chiều',
        badge: '3 góc về đích',
        holdGuide:
          'Đặt 3 góc cần lật lần lượt vào góc Trên-Phải-Trước bằng bước xoay U, mỗi góc lặp đúng 2 lần (R\' D\' R D)!',
        formulaLabel: "[(R' D' R D)×2 → U] × 3 → U",
        explanation: 'Tổng 6 lần R\' D\' R D sẽ vừa lật xong cả 3 góc vừa tự hồi phục toàn bộ tầng dưới!',
        setupMoves: rev(c7_three),
        solutionMoves: c7_three,
        stepNotes: [
          'Góc 1 (1/2): R\'',
          'D\'',
          'R',
          'D',
          'Góc 1 (2/2): R\'',
          'D\'',
          'R',
          'D — Góc 1 lên Vàng!',
          'Xoay U đón Góc 2',
          'Góc 2 (1/2): R\'',
          'D\'',
          'R',
          'D',
          'Góc 2 (2/2): R\'',
          'D\'',
          'R',
          'D — Góc 2 lên Vàng!',
          'Xoay U đón Góc 3',
          'Góc 3 (1/2): R\'',
          'D\'',
          'R',
          'D',
          'Góc 3 (2/2): R\'',
          'D\'',
          'R',
          'D — Góc 3 lên Vàng!',
          'Khóa mặt Đỉnh lần 1 (U)',
          'Khóa mặt Đỉnh lần 2 (U) — CHIẾN THẮNG HOÀN HẢO!',
        ],
        goalCheck: 'full-solved',
      },
    ],
  },
];

export function buildRealCaseInitialCubies(c: RealLayerCase): CubieState[] {
  return applyMoves(createYellowTopCube(), c.setupMoves);
}
