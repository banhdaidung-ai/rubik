import type { Move, StickerColor } from './types';

export interface CubeTheme {
  id: string;
  name: string;
  emoji: string;
  costStars: number;
  description: string;
  bodyHex: string;
  stickers: Record<StickerColor, string>;
}

export const CUBE_THEMES: CubeTheme[] = [
  {
    id: 'classic',
    name: 'Cổ Điển Chuẩn',
    emoji: '🧊',
    costStars: 0,
    description: 'Màu sắc thi đấu chuẩn quốc tế, rõ ràng dễ nhìn nhất',
    bodyHex: '#1C2230',
    stickers: {
      W: '#FFFFFF',
      Y: '#FFD600',
      G: '#00C853',
      B: '#2979FF',
      R: '#FF3D3D',
      O: '#FF8A00',
      K: '#1E2433',
    },
  },
  {
    id: 'candy-pastel',
    name: 'Kẹo Ngọt Pastel',
    emoji: '🍬',
    costStars: 25,
    description: 'Sắc màu kẹo bông dịu mắt, thân nhựa trắng sữa đáng yêu',
    bodyHex: '#F1F5F9',
    stickers: {
      W: '#FFFDF9',
      Y: '#FDE047',
      G: '#6EE7B7',
      B: '#7DD3FC',
      R: '#FDA4AF',
      O: '#FDBA74',
      K: '#E2E8F0',
    },
  },
  {
    id: 'space-neon',
    name: 'Vũ Trụ Neon',
    emoji: '🌌',
    costStars: 50,
    description: 'Phát sáng rực rỡ giữa bầu trời đêm huyền ảo',
    bodyHex: '#090D16',
    stickers: {
      W: '#F8FAFC',
      Y: '#EEFF00',
      G: '#00F5A0',
      B: '#00D9F5',
      R: '#FF2A85',
      O: '#FF7B00',
      K: '#0F172A',
    },
  },
  {
    id: 'dino-jungle',
    name: 'Rừng Xanh Khủng Long',
    emoji: '🦖',
    costStars: 75,
    description: 'Tông màu thiên nhiên rừng rậm khỏe khoắn, cá tính',
    bodyHex: '#1E2923',
    stickers: {
      W: '#FAF8F5',
      Y: '#EAB308',
      G: '#16A34A',
      B: '#0284C7',
      R: '#DC2626',
      O: '#EA580C',
      K: '#1E2923',
    },
  },
  {
    id: 'royal-gold',
    name: 'Hoàng Gia Lấp Lánh',
    emoji: '👑',
    costStars: 100,
    description: 'Phiên bản đặc biệt dành cho nhà vô địch Rubik Nhí',
    bodyHex: '#2E1065',
    stickers: {
      W: '#FFFFFF',
      Y: '#FACC15',
      G: '#10B981',
      B: '#6366F1',
      R: '#F43F5E',
      O: '#F59E0B',
      K: '#2E1065',
    },
  },
];

export const STICKER_EMOJI: Record<StickerColor, string> = {
  W: '☁️',
  Y: '⭐',
  G: '🍀',
  B: '🐬',
  R: '🍓',
  O: '🍊',
  K: '',
};

export function getThemeById(id: string): CubeTheme {
  return CUBE_THEMES.find((t) => t.id === id) ?? CUBE_THEMES[0];
}

export interface ArtPattern {
  id: string;
  name: string;
  emoji: string;
  description: string;
  moves: Move[];
  starsReward: number;
}

export const ART_PATTERNS: ArtPattern[] = [
  {
    id: 'checkerboard',
    name: 'Bàn Cờ Vua',
    emoji: '♟️',
    description: 'Xen kẽ màu sắc trên cả 6 mặt chỉ với 6 bước xoay dãy giữa!',
    moves: ['M', 'M', 'E', 'E', 'S', 'S'],
    starsReward: 15,
  },
  {
    id: 'flower-6-spots',
    name: 'Bông Hoa 6 Màu',
    emoji: '🌸',
    description: 'Đổi tâm của cả 6 mặt tạo thành 6 bông hoa rực rỡ!',
    moves: ['E', 'M', "E'", "M'"],
    starsReward: 15,
  },
  {
    id: 'plus-minus',
    name: 'Dấu Cộng Đôi',
    emoji: '➕',
    description: 'Tạo hình chữ thập nổi bật đối xứng đẹp mắt',
    moves: ['U', 'U', 'R', 'R', 'L', 'L', 'D', 'D'],
    starsReward: 15,
  },
  {
    id: 'zigzag',
    name: 'Cầu Thang Ziczac',
    emoji: '⚡',
    description: 'Đường chéo bậc thang chạy vòng quanh 4 mặt bên!',
    moves: ['R', 'L', 'B', 'F', 'R', 'L', 'B', 'F', 'R', 'L', 'B', 'F'],
    starsReward: 20,
  },
  {
    id: 'gift-box',
    name: 'Hộp Quà Dây Ruy-Băng',
    emoji: '🎁',
    description: 'Buộc dải ruy-băng chữ thập quanh khối Rubik như hộp quà!',
    moves: ['M', 'M', 'U', 'M', 'M', 'U', 'U', 'M', 'M', 'U'],
    starsReward: 20,
  },
  {
    id: 'cube-in-cube',
    name: 'Khối Nhỏ Trong Khối Lớn',
    emoji: '📦',
    description: 'Tuyệt kỹ ảo thuật: Một khối 2×2 nằm lọt bên trong khối 3×3!',
    moves: [
      'F', 'L', 'F', "U'", 'R', 'U', 'F', 'F', 'L', 'L',
      "U'", "L'", 'B', "D'", "B'", 'L', 'L', 'U',
    ],
    starsReward: 30,
  },
];
