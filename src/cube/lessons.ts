import { invertMove } from './cubeLogic';
import type { CubeSize, Move } from './types';

export interface RubikLesson {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  emoji: string;
  size: CubeSize;
  badgeColor: string;
  story: string;
  tip: string;
  /** The exact sequence of moves the child will learn and practice */
  targetMoves: Move[];
  /** Setup moves applied to a solved cube before the lesson starts */
  setupMoves: Move[];
  /** Kid-friendly explanation for each step in targetMoves */
  stepNotes: string[];
  starsReward: number;
}

function makeReverseSetup(moves: Move[]): Move[] {
  return moves.slice().reverse().map(invertMove);
}

const rightSexy: Move[] = ['R', 'U', "R'", "U'"];
const leftSexy: Move[] = ["L'", "U'", 'L', 'U'];
const yellowCrossAlg: Move[] = ['F', 'R', 'U', "R'", "U'", "F'"];
const suneAlg: Move[] = ['R', 'U', "R'", 'U', 'R', 'U', 'U', "R'"];
const daisyToCross: Move[] = ['F', 'F', 'R', 'R'];
const firstLayerCorner: Move[] = ['U', 'R', "U'", "R'"];
const mini2x2Solve: Move[] = ['R', 'U', "R'", "U'", 'R', 'U', "R'"];

export const LESSONS: RubikLesson[] = [
  {
    id: 'lesson-1-intro',
    order: 1,
    title: 'Làm Quen 2×2 Siêu Dễ',
    subtitle: 'Khởi động 3 bước xoay cơ bản',
    emoji: '🌱',
    size: 2,
    badgeColor: '#22C55E',
    story:
      'Chào bé! Trước khi chinh phục khối 3×3, mình cùng thử xoay 3 bước siêu dễ trên khối Rubik 2×2 nhỏ xinh nhé!',
    tip: 'Nhìn mũi tên vàng phát sáng trên khối Rubik hoặc bấm vào nút đang nhấp nháy bên dưới!',
    targetMoves: ['R', 'U', "R'"],
    setupMoves: makeReverseSetup(['R', 'U', "R'"]),
    stepNotes: [
      'Đẩy mặt Phải (Đỏ) đi lên trên (R)',
      'Xoay tầng Trên (Trắng) sang bên trái (U)',
      'Kéo mặt Phải (Đỏ) đi xuống dưới (R\') — Hoàn thành!',
    ],
    starsReward: 10,
  },
  {
    id: 'lesson-2-right-dance',
    order: 2,
    title: 'Vũ Điệu Tay Phải',
    subtitle: 'Công thức thần kỳ R U R\' U\'',
    emoji: '🕺',
    size: 3,
    badgeColor: '#EF4444',
    story:
      'Đây là "bùa phép" quan trọng nhất khi chơi Rubik! Bé chỉ cần nhớ 4 nhịp: Lên — Sang trái — Xuống — Sang phải!',
    tip: 'Đọc thành vè cho dễ nhớ: "Phải Lên (R) - Trên Trái (U) - Phải Xuống (R\') - Trên Phải (U\')"!',
    targetMoves: rightSexy,
    setupMoves: makeReverseSetup(rightSexy),
    stepNotes: [
      'Nhịp 1: Đẩy mặt Phải lên trên (R)',
      'Nhịp 2: Xoay tầng Trên sang trái (U)',
      'Nhịp 3: Kéo mặt Phải xuống dưới (R\')',
      'Nhịp 4: Xoay tầng Trên sang phải (U\') — Tuyệt vời!',
    ],
    starsReward: 15,
  },
  {
    id: 'lesson-3-left-dance',
    order: 3,
    title: 'Vũ Điệu Tay Trái',
    subtitle: 'Công thức đối xứng L\' U\' L U',
    emoji: '💃',
    size: 3,
    badgeColor: '#F97316',
    story:
      'Giống hệt Vũ Điệu Tay Phải nhưng làm bằng tay trái! Nhớ 4 nhịp: Trái Lên — Trên Phải — Trái Xuống — Trên Trái!',
    tip: 'Cả hai tay đều dẻo dai thì bé giải tầng 1 và tầng 2 nhanh như chớp!',
    targetMoves: leftSexy,
    setupMoves: makeReverseSetup(leftSexy),
    stepNotes: [
      'Nhịp 1: Đẩy mặt Trái lên trên (L\')',
      'Nhịp 2: Xoay tầng Trên sang phải (U\')',
      'Nhịp 3: Kéo mặt Trái xuống dưới (L)',
      'Nhịp 4: Xoay tầng Trên sang trái (U) — Xuất sắc!',
    ],
    starsReward: 15,
  },
  {
    id: 'lesson-4-white-cross',
    order: 4,
    title: 'Bông Hoa Cúc & Chữ Thập',
    subtitle: 'Đưa cánh hoa trắng về đúng nhà',
    emoji: '🌼',
    size: 3,
    badgeColor: '#EAB308',
    story:
      'Khi xếp được các viên cạnh Trắng thẳng hàng với tâm màu, ta chỉ cần xoay 2 vòng (180 độ) để đưa chúng về đúng nhà!',
    tip: 'Xoay 2 lần liên tiếp cùng một mặt gọi là F2 hoặc R2 — viên Rubik sẽ lật thẳng từ dưới lên trên!',
    targetMoves: daisyToCross,
    setupMoves: makeReverseSetup(daisyToCross),
    stepNotes: [
      'Xoay mặt Trước (F) nửa đường',
      'Xoay mặt Trước (F) thêm lần nữa cho cánh trắng lên đỉnh!',
      'Xoay mặt Phải (R) nửa đường',
      'Xoay mặt Phải (R) thêm lần nữa — Xong chữ thập hoàn hảo!',
    ],
    starsReward: 15,
  },
  {
    id: 'lesson-5-corner-home',
    order: 5,
    title: 'Đưa Góc Về Nhà (Tầng 1)',
    subtitle: 'Ghép viên góc vào đúng vị trí',
    emoji: '🏠',
    size: 3,
    badgeColor: '#06B6D4',
    story:
      'Một viên góc đang chờ ở tầng trên để về nhà. Ta xoay tầng Trên đón bạn ấy, mở cửa mặt Phải, mời vào rồi đóng cửa lại!',
    tip: 'Tưởng tượng mặt Phải là cái thang máy đi lên đón viên góc xuống tầng dưới nhé!',
    targetMoves: firstLayerCorner,
    setupMoves: makeReverseSetup(firstLayerCorner),
    stepNotes: [
      'Xoay tầng Trên sang trái (U) để đặt góc vào vị trí chờ',
      'Mở thang máy: Đẩy mặt Phải lên (R)',
      'Mời góc vào thang máy: Xoay tầng Trên sang phải (U\')',
      'Đóng thang máy: Kéo mặt Phải xuống (R\') — Về nhà an toàn!',
    ],
    starsReward: 20,
  },
  {
    id: 'lesson-6-yellow-cross',
    order: 6,
    title: 'Bùa Phép Chữ Thập Vàng',
    subtitle: 'Công thức F (R U R\' U\') F\'',
    emoji: '⭐',
    size: 3,
    badgeColor: '#8B5CF6',
    story:
      'Bí quyết cực hay: Mở cửa mặt Trước (F), nhảy 1 lần Vũ Điệu Tay Phải (R U R\' U\'), rồi đóng cửa mặt Trước (F\')!',
    tip: 'Chỉ cần nhớ: "Mở cửa Trước -> Vũ Điệu Tay Phải -> Đóng cửa Trước" là thuộc làu ngay!',
    targetMoves: yellowCrossAlg,
    setupMoves: makeReverseSetup(yellowCrossAlg),
    stepNotes: [
      'Mở cửa: Xoay mặt Trước sang phải (F)',
      'Vũ điệu Tay Phải 1/4: Phải lên (R)',
      'Vũ điệu Tay Phải 2/4: Trên sang trái (U)',
      'Vũ điệu Tay Phải 3/4: Phải xuống (R\')',
      'Vũ điệu Tay Phải 4/4: Trên sang phải (U\')',
      'Đóng cửa: Xoay mặt Trước sang trái (F\') — Phép màu thành công!',
    ],
    starsReward: 25,
  },
  {
    id: 'lesson-7-golden-fish',
    order: 7,
    title: 'Chú Cá Vàng (Sune)',
    subtitle: 'Công thức cao thủ nhí hoàn thiện mặt cuối',
    emoji: '🐠',
    size: 3,
    badgeColor: '#EC4899',
    story:
      'Đây là công thức "Chú Cá Vàng" nổi tiếng thế giới giúp các cao thủ giải xong mặt cuối cùng chỉ trong vài giây!',
    tip: 'Nhớ câu chuyện: Thang máy đi lên (R), chú cá bơi đi (U), thang máy đi xuống (R\'), cá bơi tiếp (U), thang máy lên đón (R), cá quay 2 vòng về nhà (U U), thang máy hạ cánh (R\')!',
    targetMoves: suneAlg,
    setupMoves: makeReverseSetup(suneAlg),
    stepNotes: [
      'Thang máy đi lên: Phải lên (R)',
      'Chú cá bơi ra ngoài: Trên sang trái (U)',
      'Thang máy hạ xuống: Phải xuống (R\')',
      'Chú cá bơi xa thêm bước nữa: Trên sang trái (U)',
      'Thang máy đi lên đón cá: Phải lên (R)',
      'Cá quay vòng thứ nhất: Trên sang trái (U)',
      'Cá quay vòng thứ hai về cửa: Trên sang trái (U)',
      'Thang máy hạ cánh an toàn: Phải xuống (R\') — Siêu đẳng!',
    ],
    starsReward: 30,
  },
  {
    id: 'lesson-8-2x2-challenge',
    order: 8,
    title: 'Thử Thách Combo 2×2',
    subtitle: 'Luyện phản xạ nhanh 7 bước trên 2×2',
    emoji: '🚀',
    size: 2,
    badgeColor: '#3B82F6',
    story:
      'Cùng kết hợp Vũ Điệu Tay Phải liên hoàn để giải nhanh một khối 2×2 bị xáo trộn nhé!',
    tip: 'Thử tự xoay trực tiếp bằng cách kéo ngón tay hoặc chuột ngay trên mặt khối Rubik 3D!',
    targetMoves: mini2x2Solve,
    setupMoves: makeReverseSetup(mini2x2Solve),
    stepNotes: [
      'Phải lên (R)',
      'Trên sang trái (U)',
      'Phải xuống (R\')',
      'Trên sang phải (U\')',
      'Phải lên (R)',
      'Trên sang trái (U)',
      'Phải xuống (R\') — Quá đỉnh!',
    ],
    starsReward: 25,
  },
];
