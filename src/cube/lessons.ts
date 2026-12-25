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
  targetMoves: Move[];
  setupMoves: Move[];
  stepNotes: string[];
  starsReward: number;
}

function makeReverseSetup(moves: Move[]): Move[] {
  return moves.slice().reverse().map(invertMove);
}

const rightSexy: Move[] = ['R', 'U', "R'", "U'"];
const leftSexy: Move[] = ["L'", "U'", 'L', 'U'];
const daisyToCross: Move[] = ['F', 'F', 'R', 'R'];
const firstLayerCorner: Move[] = ['U', 'R', "U'", "R'"];
const secondLayerRight: Move[] = ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'];
const secondLayerLeft: Move[] = ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"];
const yellowCrossAlg: Move[] = ['F', 'R', 'U', "R'", "U'", "F'"];
const edgeSwapAlg: Move[] = ['R', 'U', "R'", 'U', 'R', 'U', 'U', "R'", 'U'];
const suneAlg: Move[] = ['R', 'U', "R'", 'U', 'R', 'U', 'U', "R'"];
const niklasAlg: Move[] = ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'];
const finalCornerTwist: Move[] = [
  "R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D',
  'U',
  "D'", "R'", 'D', 'R', "D'", "R'", 'D', 'R',
  "U'",
];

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
      'Đẩy mặt Phải đi lên trên (R)',
      'Xoay tầng Trên sang bên trái (U)',
      'Kéo mặt Phải đi xuống dưới (R\') — Hoàn thành!',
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
    subtitle: 'Bước 1 giải 3×3: Xếp chữ thập trắng',
    emoji: '🌼',
    size: 3,
    badgeColor: '#EAB308',
    story:
      'Khi xếp được các viên cạnh Trắng thẳng hàng với tâm màu bên hông, ta xoay 2 lần (180 độ) để đưa cánh hoa về đúng chữ thập!',
    tip: 'Xoay 2 lần liên tiếp cùng một mặt gọi là F2 hoặc R2 — viên cạnh sẽ lật thẳng lên đỉnh!',
    targetMoves: daisyToCross,
    setupMoves: makeReverseSetup(daisyToCross),
    stepNotes: [
      'Xoay mặt Trước (F) lần 1',
      'Xoay mặt Trước (F) lần 2 cho cánh trắng lên đỉnh!',
      'Xoay mặt Phải (R) lần 1',
      'Xoay mặt Phải (R) lần 2 — Xong chữ thập hoàn hảo!',
    ],
    starsReward: 15,
  },
  {
    id: 'lesson-5-corner-home',
    order: 5,
    title: 'Đưa Góc Về Nhà (Tầng 1)',
    subtitle: 'Bước 2 giải 3×3: Hoàn thiện tầng 1',
    emoji: '🏠',
    size: 3,
    badgeColor: '#06B6D4',
    story:
      'Một viên góc đang chờ ở tầng trên để về nhà. Ta xoay tầng Trên đón bạn ấy, mở thang máy mặt Phải, mời vào rồi hạ xuống!',
    tip: 'Tưởng tượng mặt Phải là cái thang máy đi lên đón viên góc xuống tầng dưới nhé!',
    targetMoves: firstLayerCorner,
    setupMoves: makeReverseSetup(firstLayerCorner),
    stepNotes: [
      'Xoay tầng Trên sang trái (U) để đặt góc vào vị trí chờ',
      'Mở thang máy: Đẩy mặt Phải lên (R)',
      'Mời góc vào thang máy: Xoay tầng Trên sang phải (U\')',
      'Đóng thang máy: Kéo mặt Phải xuống (R\') — Xong tầng 1!',
    ],
    starsReward: 20,
  },
  {
    id: 'lesson-6-f2l-right',
    order: 6,
    title: 'Ghép Tầng 2 — Sang Phải',
    subtitle: 'Bước 3A giải 3×3: Đưa viên cạnh sang khe phải',
    emoji: '➡️',
    size: 3,
    badgeColor: '#0EA5E9',
    story:
      'Muốn đưa viên cạnh từ tầng Trên xuống khe bên Phải: cho bạn ấy lùi ra xa (U), nhảy Vũ Điệu Tay Phải, rồi đón bằng mặt Trước!',
    tip: 'Mẹo siêu dễ: Lùi xa bên phải -> Vũ điệu tay Phải -> Mở mặt Trước đón về!',
    targetMoves: secondLayerRight,
    setupMoves: makeReverseSetup(secondLayerRight),
    stepNotes: [
      'Lùi viên cạnh ra xa bên trái (U)',
      'Tay phải 1/4: Phải lên (R)',
      'Tay phải 2/4: Trên sang trái (U\')',
      'Tay phải 3/4: Phải xuống (R\')',
      'Tay phải 4/4: Trên sang phải (U\')',
      'Mở cửa Trước sang trái (F\')',
      'Đưa cặp viên vào cửa: Trên sang trái (U)',
      'Đóng cửa Trước sang phải (F) — Khít tầng 2!',
    ],
    starsReward: 25,
  },
  {
    id: 'lesson-7-f2l-left',
    order: 7,
    title: 'Ghép Tầng 2 — Sang Trái',
    subtitle: 'Bước 3B giải 3×3: Đưa viên cạnh sang khe trái',
    emoji: '⬅️',
    size: 3,
    badgeColor: '#14B8A6',
    story:
      'Đối xứng với bài trước! Muốn đưa cạnh xuống khe bên Trái: lùi xa sang phải (U\'), nhảy Vũ Điệu Tay Trái, rồi đón bằng mặt Trước!',
    tip: 'Thuộc 2 bài 6 và 7 là bé giải xong trọn vẹn 2 tầng đầu của cục Rubik 3×3 thật rồi!',
    targetMoves: secondLayerLeft,
    setupMoves: makeReverseSetup(secondLayerLeft),
    stepNotes: [
      'Lùi viên cạnh sang phải (U\')',
      'Tay trái 1/4: Trái lên (L\')',
      'Tay trái 2/4: Trên sang trái (U)',
      'Tay trái 3/4: Trái xuống (L)',
      'Tay trái 4/4: Trên sang trái (U)',
      'Mở cửa Trước sang phải (F)',
      'Đưa cặp viên vào cửa: Trên sang phải (U\')',
      'Đóng cửa Trước sang trái (F\') — Xong cả 2 tầng!',
    ],
    starsReward: 25,
  },
  {
    id: 'lesson-8-yellow-cross',
    order: 8,
    title: 'Bùa Phép Chữ Thập Vàng',
    subtitle: 'Bước 4 giải 3×3: F (R U R\' U\') F\'',
    emoji: '⭐',
    size: 3,
    badgeColor: '#8B5CF6',
    story:
      'Bí quyết cực hay cho tầng cuối: Mở cửa mặt Trước (F), nhảy 1 lần Vũ Điệu Tay Phải (R U R\' U\'), rồi đóng cửa mặt Trước (F\')!',
    tip: 'Chỉ cần nhớ: "Mở cửa Trước -> Vũ Điệu Tay Phải -> Đóng cửa Trước" là có ngay Chữ Thập Vàng!',
    targetMoves: yellowCrossAlg,
    setupMoves: makeReverseSetup(yellowCrossAlg),
    stepNotes: [
      'Mở cửa: Xoay mặt Trước sang phải (F)',
      'Vũ điệu Tay Phải 1/4: Phải lên (R)',
      'Vũ điệu Tay Phải 2/4: Trên sang trái (U)',
      'Vũ điệu Tay Phải 3/4: Phải xuống (R\')',
      'Vũ điệu Tay Phải 4/4: Trên sang phải (U\')',
      'Đóng cửa: Xoay mặt Trước sang trái (F\') — Hiện Chữ Thập!',
    ],
    starsReward: 25,
  },
  {
    id: 'lesson-9-edge-align',
    order: 9,
    title: 'Xếp Đúng 4 Cạnh Tầng Cuối',
    subtitle: 'Bước 5 giải 3×3: Đổi chỗ 2 viên cạnh bên hông',
    emoji: '🧭',
    size: 3,
    badgeColor: '#3B82F6',
    story:
      'Khi chữ thập đã hiện ra nhưng màu bên hông chưa khớp tâm, công thức Cá Vàng + 1 nhịp U sẽ hoán đổi 2 viên cạnh về đúng nhà!',
    tip: 'Giống hệt công thức Chú Cá Vàng và thêm đúng 1 nhịp xoay Trên (U) ở cuối!',
    targetMoves: edgeSwapAlg,
    setupMoves: makeReverseSetup(edgeSwapAlg),
    stepNotes: [
      'Phải lên (R)',
      'Trên sang trái (U)',
      'Phải xuống (R\')',
      'Trên sang trái (U)',
      'Phải lên (R)',
      'Trên sang trái lần 1 (U)',
      'Trên sang trái lần 2 (U)',
      'Phải xuống (R\')',
      'Khóa cạnh về tâm: Trên sang trái (U) — 4 cạnh thẳng tắp!',
    ],
    starsReward: 25,
  },
  {
    id: 'lesson-10-golden-fish',
    order: 10,
    title: 'Chú Cá Vàng (Sune)',
    subtitle: 'Tuyệt chiêu phủ kín màu mặt đỉnh',
    emoji: '🐠',
    size: 3,
    badgeColor: '#EC4899',
    story:
      'Đây là công thức "Chú Cá Vàng" nổi tiếng thế giới giúp các cao thủ nhí làm rực sáng mặt cuối chỉ trong vài giây!',
    tip: 'Thang máy lên (R), cá bơi đi (U), thang xuống (R\'), cá bơi tiếp (U), thang lên đón (R), cá quay 2 vòng về (U U), thang hạ cánh (R\')!',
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
    id: 'lesson-11-niklas',
    order: 11,
    title: 'Đổi Chỗ 3 Góc Đỉnh (Niklas)',
    subtitle: 'Bước 6 giải 3×3: Đưa các góc về đúng vị trí',
    emoji: '📐',
    size: 3,
    badgeColor: '#A855F7',
    story:
      'Giữ viên góc đã đúng ở phía trước bên phải, rồi lần lượt nhấc thang máy Phải lên, thang máy Trái lên, hạ Phải xuống, hạ Trái xuống!',
    tip: 'Nhịp điệu cực dễ thuộc: U -> Phải lên -> U\' -> Trái lên -> U -> Phải xuống -> U\' -> Trái xuống!',
    targetMoves: niklasAlg,
    setupMoves: makeReverseSetup(niklasAlg),
    stepNotes: [
      'Xoay Trên sang trái (U)',
      'Nhấc thang máy Phải lên (R)',
      'Xoay Trên sang phải (U\')',
      'Nhấc thang máy Trái lên (L\')',
      'Xoay Trên sang trái (U)',
      'Hạ thang máy Phải xuống (R\')',
      'Xoay Trên sang phải (U\')',
      'Hạ thang máy Trái xuống (L) — Các góc về đúng nhà!',
    ],
    starsReward: 30,
  },
  {
    id: 'lesson-12-final-twist',
    order: 12,
    title: 'Lật Góc Về Đích & Tốt Nghiệp!',
    subtitle: 'Bước 7 cuối cùng: Hoàn thành 100% khối 3×3',
    emoji: '🏆',
    size: 3,
    badgeColor: '#F59E0B',
    story:
      'Bước cuối cùng để giải xong cục 3×3! Giữ khối cố định, lật từng góc tại góc Trên-Phải bằng nhịp R\' D\' R D rồi xoay U đón góc cuối vào!',
    tip: 'Đừng lo khi thấy tầng dưới tạm xáo trộn ở giữa chừng — ngay khi lật xong góc cuối cùng, cả 6 mặt sẽ tự khớp lại như phép màu!',
    targetMoves: finalCornerTwist,
    setupMoves: makeReverseSetup(finalCornerTwist),
    stepNotes: [
      'Nhịp lật 1: Phải xuống (R\')',
      'Dưới sang trái (D\')',
      'Phải lên (R)',
      'Dưới sang phải (D)',
      'Nhịp lật 2: Phải xuống (R\')',
      'Dưới sang trái (D\')',
      'Phải lên (R)',
      'Dưới sang phải (D) — Xong góc đầu tiên!',
      'Chỉ xoay tầng Trên (U) để đưa góc tiếp theo vào vị trí!',
      'Lật ngược 1: Dưới sang trái (D\')',
      'Phải xuống (R\')',
      'Dưới sang phải (D)',
      'Phải lên (R)',
      'Lật ngược 2: Dưới sang trái (D\')',
      'Phải xuống (R\')',
      'Dưới sang phải (D)',
      'Phải lên (R)',
      'Trả tầng Trên về khớp màu (U\') — CHÚC MỪNG TỐT NGHIỆP 3×3!',
    ],
    starsReward: 40,
  },
];
