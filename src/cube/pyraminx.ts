// 3D Pyraminx (Regular Tetrahedron, 36 triangular stickers, 4 main layers + 4 tips)

export type PyraminxVertex = 'U' | 'L' | 'R' | 'B';

export type PyraminxMove =
  | 'U' | "U'"
  | 'L' | "L'"
  | 'R' | "R'"
  | 'B' | "B'"
  | 'u' | "u'"
  | 'l' | "l'"
  | 'r' | "r'"
  | 'b' | "b'";

export type PyraminxColor = 'R' | 'G' | 'B' | 'Y';

export const PYRAMINX_HEX: Record<PyraminxColor, string> = {
  R: '#FF3D3D', // Mặt Trước
  G: '#00C853', // Mặt Phải
  B: '#2979FF', // Mặt Trái
  Y: '#FFD600', // Mặt Đáy
};

export type Vec3 = [number, number, number];

// Unit vectors pointing to the 4 vertices of a regular tetrahedron centered at origin
// U points straight up (+Y); face opposite B faces directly towards +Z!
const SQRT2 = Math.sqrt(2);
const SQRT6 = Math.sqrt(6);

export const PYRA_UNIT_AXES: Record<PyraminxVertex, Vec3> = {
  U: [0, 1, 0],
  B: [0, -1 / 3, (-2 * SQRT2) / 3],
  L: [-SQRT6 / 3, -1 / 3, SQRT2 / 3],
  R: [SQRT6 / 3, -1 / 3, SQRT2 / 3],
};

const RADIUS = 2.45;

export const PYRA_CORNERS: Record<PyraminxVertex, Vec3> = {
  U: [0, RADIUS, 0],
  B: [0, (-RADIUS) / 3, (-2 * SQRT2 * RADIUS) / 3],
  L: [(-SQRT6 * RADIUS) / 3, (-RADIUS) / 3, (SQRT2 * RADIUS) / 3],
  R: [(SQRT6 * RADIUS) / 3, (-RADIUS) / 3, (SQRT2 * RADIUS) / 3],
};

export interface PyraminxSticker {
  id: string;
  /** Current 3D positions of the 3 triangle vertices (counter-clockwise from outside) */
  verts: [Vec3, Vec3, Vec3];
  /** Current outward unit normal */
  normal: Vec3;
  /** Current 3D centroid */
  centroid: Vec3;
  color: PyraminxColor;
}

export interface PyraminxMoveMeta {
  move: PyraminxMove;
  vertex: PyraminxVertex;
  isTip: boolean;
  /** Threshold on dot(centroid, unitAxis) / RADIUS: > 1/3 for layer, > 5/9 for tip */
  dotThreshold: number;
  /** Rotation angle in radians around outward vertex unit axis (+2pi/3 or -2pi/3) */
  angle: number;
  labelVi: string;
  hintVi: string;
}

// Looking down an outward vertex axis towards the origin:
// Clockwise rotation around outward axis is -120 degrees (-2*Math.PI/3)
const DEG120 = (2 * Math.PI) / 3;

export const PYRA_MOVE_META: Record<PyraminxMove, PyraminxMoveMeta> = {
  U: {
    move: 'U',
    vertex: 'U',
    isTip: false,
    dotThreshold: 0.02, // > 0 selects top 2 layers (barycentric w_U > 1/3 => dot/R > 1/9 = 0.111)
    angle: -DEG120,
    labelVi: 'Đỉnh Trên ↻',
    hintVi: 'Xoay tầng Đỉnh Trên theo chiều kim đồng hồ (U)',
  },
  "U'": {
    move: "U'",
    vertex: 'U',
    isTip: false,
    dotThreshold: 0.02,
    angle: DEG120,
    labelVi: 'Đỉnh Trên ↺',
    hintVi: 'Xoay tầng Đỉnh Trên ngược chiều kim đồng hồ (U\')',
  },
  L: {
    move: 'L',
    vertex: 'L',
    isTip: false,
    dotThreshold: 0.02,
    angle: -DEG120,
    labelVi: 'Góc Trái ↻',
    hintVi: 'Xoay tầng Góc Trái theo chiều kim đồng hồ (L)',
  },
  "L'": {
    move: "L'",
    vertex: 'L',
    isTip: false,
    dotThreshold: 0.02,
    angle: DEG120,
    labelVi: 'Góc Trái ↺',
    hintVi: 'Xoay tầng Góc Trái ngược chiều kim đồng hồ (L\')',
  },
  R: {
    move: 'R',
    vertex: 'R',
    isTip: false,
    dotThreshold: 0.02,
    angle: -DEG120,
    labelVi: 'Góc Phải ↻',
    hintVi: 'Xoay tầng Góc Phải theo chiều kim đồng hồ (R)',
  },
  "R'": {
    move: "R'",
    vertex: 'R',
    isTip: false,
    dotThreshold: 0.02,
    angle: DEG120,
    labelVi: 'Góc Phải ↺',
    hintVi: 'Xoay tầng Góc Phải ngược chiều kim đồng hồ (R\')',
  },
  B: {
    move: 'B',
    vertex: 'B',
    isTip: false,
    dotThreshold: 0.02,
    angle: -DEG120,
    labelVi: 'Góc Sau ↻',
    hintVi: 'Xoay tầng Góc Sau theo chiều kim đồng hồ (B)',
  },
  "B'": {
    move: "B'",
    vertex: 'B',
    isTip: false,
    dotThreshold: 0.02,
    angle: DEG120,
    labelVi: 'Góc Sau ↺',
    hintVi: 'Xoay tầng Góc Sau ngược chiều kim đồng hồ (B\')',
  },
  u: {
    move: 'u',
    vertex: 'U',
    isTip: true,
    dotThreshold: 0.45, // w_U > 2/3 => dot/R > 5/9 = 0.555
    angle: -DEG120,
    labelVi: 'Chóp Trên ↻',
    hintVi: 'Xoay chóp nhỏ Đỉnh Trên theo chiều kim đồng hồ (u)',
  },
  "u'": {
    move: "u'",
    vertex: 'U',
    isTip: true,
    dotThreshold: 0.45,
    angle: DEG120,
    labelVi: 'Chóp Trên ↺',
    hintVi: 'Xoay chóp nhỏ Đỉnh Trên ngược chiều kim đồng hồ (u\')',
  },
  l: {
    move: 'l',
    vertex: 'L',
    isTip: true,
    dotThreshold: 0.45,
    angle: -DEG120,
    labelVi: 'Chóp Trái ↻',
    hintVi: 'Xoay chóp nhỏ Góc Trái theo chiều kim đồng hồ (l)',
  },
  "l'": {
    move: "l'",
    vertex: 'L',
    isTip: true,
    dotThreshold: 0.45,
    angle: DEG120,
    labelVi: 'Chóp Trái ↺',
    hintVi: 'Xoay chóp nhỏ Góc Trái ngược chiều kim đồng hồ (l\')',
  },
  r: {
    move: 'r',
    vertex: 'R',
    isTip: true,
    dotThreshold: 0.45,
    angle: -DEG120,
    labelVi: 'Chóp Phải ↻',
    hintVi: 'Xoay chóp nhỏ Góc Phải theo chiều kim đồng hồ (r)',
  },
  "r'": {
    move: "r'",
    vertex: 'R',
    isTip: true,
    dotThreshold: 0.45,
    angle: DEG120,
    labelVi: 'Chóp Phải ↺',
    hintVi: 'Xoay chóp nhỏ Góc Phải ngược chiều kim đồng hồ (r\')',
  },
  b: {
    move: 'b',
    vertex: 'B',
    isTip: true,
    dotThreshold: 0.45,
    angle: -DEG120,
    labelVi: 'Chóp Sau ↻',
    hintVi: 'Xoay chóp nhỏ Góc Sau theo chiều kim đồng hồ (b)',
  },
  "b'": {
    move: "b'",
    vertex: 'B',
    isTip: true,
    dotThreshold: 0.45,
    angle: DEG120,
    labelVi: 'Chóp Sau ↺',
    hintVi: 'Xoay chóp nhỏ Góc Sau ngược chiều kim đồng hồ (b\')',
  },
};

function lerp3(a: Vec3, b: Vec3, c: Vec3, wa: number, wb: number, wc: number): Vec3 {
  return [
    a[0] * wa + b[0] * wb + c[0] * wc,
    a[1] * wa + b[1] * wb + c[1] * wc,
    a[2] * wa + b[2] * wb + c[2] * wc,
  ];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function rotateAroundAxis(v: Vec3, axis: Vec3, angle: number): Vec3 {
  // Rodrigues' rotation formula
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const kDotV = dot3(axis, v);
  const crossKV: Vec3 = [
    axis[1] * v[2] - axis[2] * v[1],
    axis[2] * v[0] - axis[0] * v[2],
    axis[0] * v[1] - axis[1] * v[0],
  ];
  return [
    v[0] * c + crossKV[0] * s + axis[0] * kDotV * (1 - c),
    v[1] * c + crossKV[1] * s + axis[1] * kDotV * (1 - c),
    v[2] * c + crossKV[2] * s + axis[2] * kDotV * (1 - c),
  ];
}

export function createSolvedPyraminx(): PyraminxSticker[] {
  // 4 faces opposite to each vertex
  const faces: {
    opp: PyraminxVertex;
    v0: Vec3;
    v1: Vec3;
    v2: Vec3;
    color: PyraminxColor;
  }[] = [
    // Face opposite B (Front face — Red): CCW from outside (+Z) is U -> L -> R
    { opp: 'B', v0: PYRA_CORNERS.U, v1: PYRA_CORNERS.L, v2: PYRA_CORNERS.R, color: 'R' },
    // Face opposite L (Right-back face — Green): CCW is U -> R -> B
    { opp: 'L', v0: PYRA_CORNERS.U, v1: PYRA_CORNERS.R, v2: PYRA_CORNERS.B, color: 'G' },
    // Face opposite R (Left-back face — Blue): CCW is U -> B -> L
    { opp: 'R', v0: PYRA_CORNERS.U, v1: PYRA_CORNERS.B, v2: PYRA_CORNERS.L, color: 'B' },
    // Face opposite U (Bottom face — Yellow): CCW from bottom (-Y) is L -> B -> R
    { opp: 'U', v0: PYRA_CORNERS.L, v1: PYRA_CORNERS.B, v2: PYRA_CORNERS.R, color: 'Y' },
  ];

  const stickers: PyraminxSticker[] = [];
  const N = 3;

  for (const f of faces) {
    const uOpp = PYRA_UNIT_AXES[f.opp];
    const normal: Vec3 = [-uOpp[0], -uOpp[1], -uOpp[2]];

    const gridPt = (i: number, j: number): Vec3 => {
      // i in 0..N (down from v0), j in 0..i (across from v1 to v2)
      const w0 = (N - i) / N;
      const w1 = (i - j) / N;
      const w2 = j / N;
      return lerp3(f.v0, f.v1, f.v2, w0, w1, w2);
    };

    let idx = 0;
    for (let row = 0; row < N; row++) {
      for (let col = 0; col <= row; col++) {
        // Upright sub-triangle
        const pA = gridPt(row, col);
        const pB = gridPt(row + 1, col);
        const pC = gridPt(row + 1, col + 1);
        const cent: Vec3 = [
          (pA[0] + pB[0] + pC[0]) / 3,
          (pA[1] + pB[1] + pC[1]) / 3,
          (pA[2] + pB[2] + pC[2]) / 3,
        ];
        stickers.push({
          id: `${f.opp}_${idx++}`,
          verts: [pA, pB, pC],
          normal,
          centroid: cent,
          color: f.color,
        });

        // Inverted sub-triangle if col < row
        if (col < row) {
          const qA = gridPt(row, col);
          const qB = gridPt(row + 1, col + 1);
          const qC = gridPt(row, col + 1);
          const qCent: Vec3 = [
            (qA[0] + qB[0] + qC[0]) / 3,
            (qA[1] + qB[1] + qC[1]) / 3,
            (qA[2] + qB[2] + qC[2]) / 3,
          ];
          stickers.push({
            id: `${f.opp}_${idx++}`,
            verts: [qA, qB, qC],
            normal,
            centroid: qCent,
            color: f.color,
          });
        }
      }
    }
  }

  return stickers;
}

export function isStickerInPyraminxMove(
  sticker: PyraminxSticker,
  move: PyraminxMove
): boolean {
  const meta = PYRA_MOVE_META[move];
  const axis = PYRA_UNIT_AXES[meta.vertex];
  const proj = dot3(sticker.centroid, axis) / RADIUS;
  return proj > meta.dotThreshold;
}

export function applyPyraminxMove(
  stickers: PyraminxSticker[],
  move: PyraminxMove
): PyraminxSticker[] {
  const meta = PYRA_MOVE_META[move];
  const axis = PYRA_UNIT_AXES[meta.vertex];

  return stickers.map((st) => {
    if (!isStickerInPyraminxMove(st, move)) return st;
    return {
      ...st,
      verts: [
        rotateAroundAxis(st.verts[0], axis, meta.angle),
        rotateAroundAxis(st.verts[1], axis, meta.angle),
        rotateAroundAxis(st.verts[2], axis, meta.angle),
      ],
      normal: rotateAroundAxis(st.normal, axis, meta.angle),
      centroid: rotateAroundAxis(st.centroid, axis, meta.angle),
    };
  });
}

export function invertPyraminxMove(move: PyraminxMove): PyraminxMove {
  return (move.endsWith("'") ? move[0] : `${move}'`) as PyraminxMove;
}

export function isPyraminxSolved(stickers: PyraminxSticker[]): boolean {
  for (const opp of ['U', 'L', 'R', 'B'] as PyraminxVertex[]) {
    const uOpp = PYRA_UNIT_AXES[opp];
    const faceNormal: Vec3 = [-uOpp[0], -uOpp[1], -uOpp[2]];
    const onFace = stickers.filter((st) => dot3(st.normal, faceNormal) > 0.85);
    if (onFace.length !== 9) return false;
    const first = onFace[0].color;
    if (!onFace.every((s) => s.color === first)) return false;
  }
  return true;
}

/**
 * Simplifies Pyraminx moves (each axis has order 3: 3 clockwise turns = identity, 2 turns = prime!)
 */
export function simplifyPyraminxMoves(moves: PyraminxMove[]): PyraminxMove[] {
  const stack: { base: string; turns: number }[] = [];
  for (const m of moves) {
    const base = m[0];
    const t = m.endsWith("'") ? 2 : 1; // mod 3!
    if (stack.length > 0 && stack[stack.length - 1].base === base) {
      const merged = (stack[stack.length - 1].turns + t) % 3;
      if (merged === 0) {
        stack.pop();
      } else {
        stack[stack.length - 1].turns = merged;
      }
    } else {
      stack.push({ base, turns: t });
    }
  }

  return stack.map((item) =>
    (item.turns === 1 ? item.base : `${item.base}'`) as PyraminxMove
  );
}

export function getPyraminxSolution(history: PyraminxMove[]): PyraminxMove[] {
  return simplifyPyraminxMoves(history).slice().reverse().map(invertPyraminxMove);
}

export function generatePyraminxScramble(steps: number): PyraminxMove[] {
  const bases = ['U', 'L', 'R', 'B', 'u', 'l', 'r'];
  const res: PyraminxMove[] = [];
  let last = '';
  while (res.length < steps) {
    const cands = bases.filter((b) => b !== last);
    const b = cands[Math.floor(Math.random() * cands.length)];
    const prime = Math.random() < 0.5;
    res.push((prime ? `${b}'` : b) as PyraminxMove);
    last = b;
  }
  return res;
}
