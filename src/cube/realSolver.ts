import {
  applyMove,
  applyMoves,
  createSolvedCube,
  getCoords,
  invertMove,
  isCubeSolved,
  simplifyMoves,
} from './cubeLogic';
import { STICKER_NAME_VI } from './types';
import type {
  CubeSize,
  CubieState,
  Face,
  Move,
  StickerColor,
} from './types';

export type CornerId = 'UFR' | 'UFL' | 'UBR' | 'UBL';

export const CORNER_META: Record<
  CornerId,
  {
    x: number;
    y: number;
    z: number;
    fX: Face;
    fZ: Face;
    nameVi: string;
    shortVi: string;
  }
> = {
  UFR: {
    x: 1,
    y: 1,
    z: 1,
    fX: 'R',
    fZ: 'F',
    nameVi: 'Góc Trên - Phải - Trước (UFR)',
    shortVi: 'Phải-Trước',
  },
  UFL: {
    x: -1,
    y: 1,
    z: 1,
    fX: 'L',
    fZ: 'F',
    nameVi: 'Góc Trên - Trái - Trước (UFL)',
    shortVi: 'Trái-Trước',
  },
  UBR: {
    x: 1,
    y: 1,
    z: -1,
    fX: 'R',
    fZ: 'B',
    nameVi: 'Góc Trên - Phải - Sau (UBR)',
    shortVi: 'Phải-Sau',
  },
  UBL: {
    x: -1,
    y: 1,
    z: -1,
    fX: 'L',
    fZ: 'B',
    nameVi: 'Góc Trên - Trái - Sau (UBL)',
    shortVi: 'Trái-Sau',
  },
};

export type GuideAction =
  | { kind: 'move'; move: Move }
  | {
      kind: 'twist_corner';
      corner: CornerId;
      direction: 'cw' | 'ccw';
      labelVi: string;
    };

export interface SolveStage {
  title: string;
  emoji: string;
  moves: Move[];
}

export interface RealSolveResult {
  ok: boolean;
  error?: string;
  moves: Move[];
  actions: GuideAction[];
  stages: SolveStage[];
  repairedTwist?: {
    corner: CornerId;
    direction: 'cw' | 'ccw';
    labelVi: string;
  } | null;
}

const VALID_COLORS: StickerColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];

const STANDARD_OPPOSITE: Record<StickerColor, StickerColor> = {
  W: 'Y',
  Y: 'W',
  G: 'B',
  B: 'G',
  R: 'O',
  O: 'R',
  K: 'K',
};

/**
 * Physically twists a single top-layer corner in place by 120 degrees CW or CCW
 * (looking directly at that corner from outside the cube).
 */
export function twistCornerInPlace(
  cubies: CubieState[],
  corner: CornerId,
  direction: 'cw' | 'ccw'
): CubieState[] {
  const meta = CORNER_META[corner];
  // For UFR (1,1,1) and UBL (-1,1,-1): sx*sz === +1 -> CW cycle is U -> fX -> fZ -> U
  // For UFL (-1,1,1) and UBR (1,1,-1): sx*sz === -1 -> CW cycle is U -> fZ -> fX -> U
  const cwIsUtoXtoZ = meta.x * meta.z === 1;
  const doUtoXtoZ =
    (direction === 'cw' && cwIsUtoXtoZ) ||
    (direction === 'ccw' && !cwIsUtoXtoZ);

  return cubies.map((cb) => {
    if (cb.x !== meta.x || cb.y !== meta.y || cb.z !== meta.z) return cb;
    const old = cb.colors;
    const nextColors = { ...old };
    if (doUtoXtoZ) {
      // U -> fX -> fZ -> U
      nextColors[meta.fX] = old.U;
      nextColors[meta.fZ] = old[meta.fX];
      nextColors.U = old[meta.fZ];
    } else {
      // U -> fZ -> fX -> U
      nextColors[meta.fZ] = old.U;
      nextColors[meta.fX] = old[meta.fZ];
      nextColors.U = old[meta.fX];
    }
    return { ...cb, colors: nextColors };
  });
}

/**
 * Applies either a standard Rubik move or an in-place physical corner twist.
 */
export function applyGuideAction(
  cubies: CubieState[],
  action: GuideAction
): CubieState[] {
  if (action.kind === 'move') {
    return applyMove(cubies, action.move);
  }
  return twistCornerInPlace(cubies, action.corner, action.direction);
}

export function invertGuideAction(action: GuideAction): GuideAction {
  if (action.kind === 'move') {
    return { kind: 'move', move: invertMove(action.move) };
  }
  return {
    ...action,
    direction: action.direction === 'cw' ? 'ccw' : 'cw',
  };
}

/**
 * Returns how many CW twists (0, 1, or 2) are needed to bring targetU to the U sticker of `corner`.
 * Note: 1 means twist CW 1 step; 2 means twist CCW 1 step.
 */
export function getCornerTwistNeeded(
  cubies: CubieState[],
  corner: CornerId,
  targetU: StickerColor
): 0 | 1 | 2 {
  const meta = CORNER_META[corner];
  const cb = cubies.find(
    (c) => c.x === meta.x && c.y === meta.y && c.z === meta.z
  );
  if (!cb || cb.colors.U === targetU) return 0;
  const afterCW = twistCornerInPlace(cubies, corner, 'cw').find(
    (c) => c.x === meta.x && c.y === meta.y && c.z === meta.z
  )!;
  return afterCW.colors.U === targetU ? 1 : 2;
}

export function formatCornerTwistLabel(
  corner: CornerId,
  direction: 'cw' | 'ccw'
): string {
  const dirText =
    direction === 'cw'
      ? 'theo chiều kim đồng hồ (↻ 1 nấc)'
      : 'ngược chiều kim đồng hồ (↺ 1 nấc)';
  return `Dùng tay bẻ nhẹ ${CORNER_META[corner].nameVi} ${dirText}`;
}

/**
 * Builds a 3x3 cube with only the 4 top-layer corners twisted by specified CW counts (0, 1, 2).
 */
export function createTopCornersTwistedCube(
  twists: Record<CornerId, 0 | 1 | 2>
): CubieState[] {
  let c = createSolvedCube(3);
  for (const cid of ['UFR', 'UFL', 'UBR', 'UBL'] as CornerId[]) {
    const t = twists[cid];
    if (t === 1) c = twistCornerInPlace(c, cid, 'cw');
    if (t === 2) c = twistCornerInPlace(c, cid, 'ccw');
  }
  return c;
}

/**
 * Reconstructs logical 3D CubieState[] from 2D painted face grids (exact inverse of getFaceGrids).
 */
export function buildCubiesFromFaceGrids(
  grids: Record<Face, StickerColor[][]>,
  size: CubeSize
): CubieState[] {
  const coords = getCoords(size);
  const coordsDesc = [...coords].reverse();
  const base = createSolvedCube(size).map((c) => ({
    ...c,
    colors: {
      U: 'K' as StickerColor,
      D: 'K' as StickerColor,
      L: 'K' as StickerColor,
      R: 'K' as StickerColor,
      F: 'K' as StickerColor,
      B: 'K' as StickerColor,
    },
  }));

  const find = (x: number, y: number, z: number) =>
    base.find((c) => c.x === x && c.y === y && c.z === z)!;

  coords.forEach((z, r) =>
    coords.forEach((x, c) => {
      find(x, 1, z).colors.U = grids.U[r][c];
    })
  );
  coordsDesc.forEach((z, r) =>
    coords.forEach((x, c) => {
      find(x, -1, z).colors.D = grids.D[r][c];
    })
  );
  coordsDesc.forEach((y, r) =>
    coords.forEach((x, c) => {
      find(x, y, 1).colors.F = grids.F[r][c];
    })
  );
  coordsDesc.forEach((y, r) =>
    coordsDesc.forEach((x, c) => {
      find(x, y, -1).colors.B = grids.B[r][c];
    })
  );
  coordsDesc.forEach((y, r) =>
    coords.forEach((z, c) => {
      find(-1, y, z).colors.L = grids.L[r][c];
    })
  );
  coordsDesc.forEach((y, r) =>
    coordsDesc.forEach((z, c) => {
      find(1, y, z).colors.R = grids.R[r][c];
    })
  );

  return base;
}

function validateColorCounts(
  grids: Record<Face, StickerColor[][]>,
  size: CubeSize
): string | null {
  const expected = size * size;
  const counts: Record<StickerColor, number> = {
    W: 0,
    Y: 0,
    G: 0,
    B: 0,
    R: 0,
    O: 0,
    K: 0,
  };
  for (const f of ['U', 'D', 'L', 'R', 'F', 'B'] as Face[]) {
    for (const row of grids[f]) {
      for (const col of row) {
        counts[col] = (counts[col] ?? 0) + 1;
      }
    }
  }
  const bad = VALID_COLORS.filter((c) => counts[c] !== expected);
  if (bad.length > 0) {
    const detail = bad
      .map((c) => `${STICKER_NAME_VI[c]} đang có ${counts[c]}/${expected} ô`)
      .join(', ');
    return `Số lượng ô màu chưa khớp (${detail}). Mỗi màu cần đúng ${expected} ô nhé!`;
  }
  return null;
}

function encodeCubiesKey(cubies: CubieState[]): string {
  const sorted = [...cubies].sort(
    (a, b) => a.x - b.x || a.y - b.y || a.z - b.z
  );
  let s = '';
  for (const c of sorted) {
    s +=
      c.colors.U +
      c.colors.D +
      c.colors.L +
      c.colors.R +
      c.colors.F +
      c.colors.B;
  }
  return s;
}

interface HalfTurnAction {
  face: Face;
  moves: Move[];
}

function invertSequence(seq: Move[]): Move[] {
  return seq.slice().reverse().map(invertMove);
}

function movesToActions(moves: Move[]): GuideAction[] {
  return moves.map((move) => ({ kind: 'move', move }));
}

/**
 * Optimal Bi-directional BFS solver for any valid 2x2 cube (God's number = 11 HTM).
 * When allowCornerTwistRepair is true, automatically repairs a single twisted corner parity error!
 */
function solve2x2CubiesInternal(
  startCubies: CubieState[]
): { ok: boolean; error?: string; moves: Move[] } {
  if (isCubeSolved(startCubies)) {
    return { ok: true, moves: [] };
  }

  const dbl = startCubies.find((c) => c.x === -1 && c.y === -1 && c.z === -1);
  if (!dbl) {
    return { ok: false, error: 'Không tìm thấy góc chuẩn của khối 2×2.', moves: [] };
  }

  const colD = dbl.colors.D;
  const colB = dbl.colors.B;
  const colL = dbl.colors.L;
  if (
    colD === colB ||
    colD === colL ||
    colB === colL ||
    STANDARD_OPPOSITE[colD] === colB ||
    STANDARD_OPPOSITE[colD] === colL ||
    STANDARD_OPPOSITE[colB] === colL
  ) {
    return {
      ok: false,
      error:
        'Viên góc Dưới-Sau-Trái có 2 màu đối diện hoặc trùng nhau. Bé kiểm tra lại màu vừa tô nhé!',
      moves: [],
    };
  }

  const targetColors: Record<Face, StickerColor> = {
    D: colD,
    U: STANDARD_OPPOSITE[colD],
    B: colB,
    F: STANDARD_OPPOSITE[colB],
    L: colL,
    R: STANDARD_OPPOSITE[colL],
  };

  const goalCubies = createSolvedCube(2).map((c) => ({
    ...c,
    colors: {
      U: c.y === 1 ? targetColors.U : ('K' as StickerColor),
      D: c.y === -1 ? targetColors.D : ('K' as StickerColor),
      R: c.x === 1 ? targetColors.R : ('K' as StickerColor),
      L: c.x === -1 ? targetColors.L : ('K' as StickerColor),
      F: c.z === 1 ? targetColors.F : ('K' as StickerColor),
      B: c.z === -1 ? targetColors.B : ('K' as StickerColor),
    },
  }));

  const actions: HalfTurnAction[] = [
    { face: 'U', moves: ['U'] },
    { face: 'U', moves: ["U'"] },
    { face: 'U', moves: ['U', 'U'] },
    { face: 'R', moves: ['R'] },
    { face: 'R', moves: ["R'"] },
    { face: 'R', moves: ['R', 'R'] },
    { face: 'F', moves: ['F'] },
    { face: 'F', moves: ["F'"] },
    { face: 'F', moves: ['F', 'F'] },
  ];

  const startKey = encodeCubiesKey(startCubies);
  const goalKey = encodeCubiesKey(goalCubies);
  if (startKey === goalKey) return { ok: true, moves: [] };

  const fwdVisited = new Map<string, Move[]>([[startKey, []]]);
  const bwdVisited = new Map<string, Move[]>([[goalKey, []]]);

  let fwdFrontier: { state: CubieState[]; moves: Move[]; lastFace: Face | null }[] = [
    { state: startCubies, moves: [], lastFace: null },
  ];
  let bwdFrontier: { state: CubieState[]; moves: Move[]; lastFace: Face | null }[] = [
    { state: goalCubies, moves: [], lastFace: null },
  ];

  for (let depth = 1; depth <= 6; depth++) {
    const nextFwd: typeof fwdFrontier = [];
    for (const node of fwdFrontier) {
      for (const act of actions) {
        if (act.face === node.lastFace) continue;
        const ns = applyMoves(node.state, act.moves);
        const key = encodeCubiesKey(ns);
        if (fwdVisited.has(key)) continue;
        const nm = [...node.moves, ...act.moves];
        if (bwdVisited.has(key)) {
          const full = simplifyMoves([
            ...nm,
            ...invertSequence(bwdVisited.get(key)!),
          ]);
          return { ok: true, moves: full };
        }
        fwdVisited.set(key, nm);
        nextFwd.push({ state: ns, moves: nm, lastFace: act.face });
      }
    }
    fwdFrontier = nextFwd;

    const nextBwd: typeof bwdFrontier = [];
    for (const node of bwdFrontier) {
      for (const act of actions) {
        if (act.face === node.lastFace) continue;
        const ns = applyMoves(node.state, act.moves);
        const key = encodeCubiesKey(ns);
        if (bwdVisited.has(key)) continue;
        const nm = [...node.moves, ...act.moves];
        if (fwdVisited.has(key)) {
          const full = simplifyMoves([
            ...fwdVisited.get(key)!,
            ...invertSequence(nm),
          ]);
          return { ok: true, moves: full };
        }
        bwdVisited.set(key, nm);
        nextBwd.push({ state: ns, moves: nm, lastFace: act.face });
      }
    }
    bwdFrontier = nextBwd;
  }

  return {
    ok: false,
    error:
      'Khối 2×2 vừa tô có góc bị bẻ lệch quy luật vật lý! Bật chế độ "Tự sửa nếu bị bẻ góc" để app chỉ góc cần bẻ lại nhé.',
    moves: [],
  };
}

function solve2x2Cubies(
  startCubies: CubieState[],
  allowCornerTwistRepair: boolean
): RealSolveResult {
  const direct = solve2x2CubiesInternal(startCubies);
  if (direct.ok) {
    return {
      ok: true,
      moves: direct.moves,
      actions: movesToActions(direct.moves),
      stages:
        direct.moves.length > 0
          ? [{ title: 'Giải tối ưu khối 2×2', emoji: '🚀', moves: direct.moves }]
          : [],
      repairedTwist: null,
    };
  }

  if (allowCornerTwistRepair) {
    for (const dir of ['cw', 'ccw'] as const) {
      const twisted = twistCornerInPlace(startCubies, 'UFR', dir);
      const attempt = solve2x2CubiesInternal(twisted);
      if (attempt.ok) {
        const labelVi = formatCornerTwistLabel('UFR', dir);
        const actions: GuideAction[] = [
          { kind: 'twist_corner', corner: 'UFR', direction: dir, labelVi },
          ...movesToActions(attempt.moves),
        ];
        return {
          ok: true,
          moves: attempt.moves,
          actions,
          stages: [
            { title: 'Bẻ lại 1 góc & Giải khối 2×2', emoji: '🔧', moves: attempt.moves },
          ],
          repairedTwist: { corner: 'UFR', direction: dir, labelVi },
        };
      }
    }
  }

  return {
    ok: false,
    error: direct.error,
    moves: [],
    actions: [],
    stages: [],
  };
}

/**
 * Generic bounded BFS helper using macro primitives for 3x3 Layer-by-Layer stages.
 */
function bfsWithMacros(
  start: CubieState[],
  macros: Move[][],
  isGoal: (s: CubieState[]) => boolean,
  stateSignature: (s: CubieState[]) => string,
  maxDepth: number
): Move[] | null {
  if (isGoal(start)) return [];
  const visited = new Set<string>([stateSignature(start)]);
  let frontier: { state: CubieState[]; moves: Move[] }[] = [
    { state: start, moves: [] },
  ];

  for (let d = 1; d <= maxDepth; d++) {
    const nextFrontier: typeof frontier = [];
    for (const node of frontier) {
      for (const mac of macros) {
        const ns = applyMoves(node.state, mac);
        const sig = stateSignature(ns);
        if (visited.has(sig)) continue;
        const nm = [...node.moves, ...mac];
        if (isGoal(ns)) return simplifyMoves(nm);
        visited.add(sig);
        nextFrontier.push({ state: ns, moves: nm });
      }
    }
    frontier = nextFrontier;
    if (frontier.length === 0) break;
  }
  return null;
}

/**
 * Solves ONLY the orientation of the 4 top-layer corners (assuming F2L + U edges + U corner positions are solved!).
 * Supports both valid 2/3/4 twisted corners (totalTwist % 3 === 0) AND physically illegal twisted corners
 * (automatically instructs twisting 1 single corner by hand so the rest solves cleanly by standard moves!).
 */
export function solveTopLayerCornerTwists(
  startCubies: CubieState[],
  allowCornerTwistRepair: boolean
): RealSolveResult {
  if (isCubeSolved(startCubies)) {
    return { ok: true, moves: [], actions: [], stages: [], repairedTwist: null };
  }

  const targetU = startCubies.find(
    (c) => c.x === 0 && c.y === 1 && c.z === 0
  )!.colors.U;

  const corners: CornerId[] = ['UFR', 'UFL', 'UBR', 'UBL'];
  const needed = corners.map((cid) => ({
    cid,
    need: getCornerTwistNeeded(startCubies, cid, targetU),
  }));

  const totalMod3 = needed.reduce((acc, item) => acc + item.need, 0) % 3;

  let cur = startCubies;
  let repairedTwist: RealSolveResult['repairedTwist'] = null;
  const preActions: GuideAction[] = [];

  if (totalMod3 !== 0) {
    if (!allowCornerTwistRepair) {
      return {
        ok: false,
        error:
          'Cục Rubik này có góc bị bẻ lệch quy luật vật lý (tổng góc xoắn không chia hết cho 3). Hãy bật chế độ "Tự sửa nếu bị bẻ góc" để app chỉ đúng 1 góc cần bẻ lại bằng tay!',
        moves: [],
        actions: [],
        stages: [],
      };
    }

    // Choose a misaligned corner to physically twist by 1 step so remaining totalMod3 === 0!
    // Prefer a corner whose own needed twist matches totalMod3 (so twisting it fixes it directly!)
    const bestDirect = needed.find((x) => x.need === totalMod3);
    const chosen = bestDirect ?? needed.find((x) => x.need !== 0) ?? needed[0];
    const dir: 'cw' | 'ccw' = totalMod3 === 1 ? 'cw' : 'ccw';
    const labelVi = formatCornerTwistLabel(chosen.cid, dir);

    cur = twistCornerInPlace(cur, chosen.cid, dir);
    repairedTwist = { corner: chosen.cid, direction: dir, labelVi };
    preActions.push({
      kind: 'twist_corner',
      corner: chosen.cid,
      direction: dir,
      labelVi,
    });
  }

  // Now totalMod3 === 0 guaranteed! Solve all remaining twisted corners using standard (R' D' R D)x2 / (D' R' D R)x2
  const twistCW: Move[] = ["R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D'];
  const twistCCW: Move[] = ["D'", "R'", 'D', 'R', "D'", "R'", 'D', 'R'];
  const coMoves: Move[] = [];

  if (!isCubeSolved(cur)) {
    for (let i = 0; i < 4; i++) {
      const ufr = cur.find((cb) => cb.x === 1 && cb.y === 1 && cb.z === 1)!;
      if (ufr.colors.U !== targetU) {
        const tryCW = applyMoves(cur, twistCW);
        const ufrCW = tryCW.find((cb) => cb.x === 1 && cb.y === 1 && cb.z === 1)!;
        if (ufrCW.colors.U === targetU) {
          cur = tryCW;
          coMoves.push(...twistCW);
        } else {
          cur = applyMoves(cur, twistCCW);
          coMoves.push(...twistCCW);
        }
      }
      if (isCubeSolved(cur)) break;
      cur = applyMove(cur, 'U');
      coMoves.push('U');
    }

    // Final AUF alignment in case U needs 1..3 turns to match centers
    for (let k = 0; k < 4 && !isCubeSolved(cur); k++) {
      cur = applyMove(cur, 'U');
      coMoves.push('U');
    }
  }

  if (!isCubeSolved(cur)) {
    return {
      ok: false,
      error: 'Không thể đồng bộ góc tầng trên. Bé kiểm tra lại màu sắc các góc nhé!',
      moves: [],
      actions: [],
      stages: [],
    };
  }

  const cleanMoves = simplifyMoves(coMoves);
  const actions: GuideAction[] = [...preActions, ...movesToActions(cleanMoves)];

  const stages: SolveStage[] = [];
  if (cleanMoves.length > 0) {
    stages.push({
      title: repairedTwist
        ? 'Bẻ 1 góc & Xoay công thức hoàn thiện'
        : 'Xoay công thức sửa hết các góc',
      emoji: '🔧',
      moves: cleanMoves,
    });
  }

  return {
    ok: true,
    moves: cleanMoves,
    actions,
    stages,
    repairedTwist,
  };
}

/**
 * Complete 7-stage Layer-by-Layer solver for any valid 3x3 Rubik's Cube,
 * PLUS optional automatic corner-twist repair for cubes with 1, 2, 3, or 4 physically twisted corners!
 */
function solve3x3Cubies(
  startCubies: CubieState[],
  allowCornerTwistRepair: boolean
): RealSolveResult {
  if (isCubeSolved(startCubies)) {
    return { ok: true, moves: [], actions: [], stages: [], repairedTwist: null };
  }

  const getCenter = (x: number, y: number, z: number, f: Face) =>
    startCubies.find((c) => c.x === x && c.y === y && c.z === z)!.colors[f];

  const target: Record<Face, StickerColor> = {
    U: getCenter(0, 1, 0, 'U'),
    D: getCenter(0, -1, 0, 'D'),
    L: getCenter(-1, 0, 0, 'L'),
    R: getCenter(1, 0, 0, 'R'),
    F: getCenter(0, 0, 1, 'F'),
    B: getCenter(0, 0, -1, 'B'),
  };

  if (new Set(Object.values(target)).size !== 6) {
    return {
      ok: false,
      error:
        '6 ô tâm ở giữa 6 mặt phải là 6 màu khác nhau! Bé kiểm tra lại ô chính giữa mỗi mặt nhé.',
      moves: [],
      actions: [],
      stages: [],
    };
  }

  let cur = startCubies;
  const stages: SolveStage[] = [];
  const preCornerMoves: Move[] = [];

  const recordStage = (title: string, emoji: string, stageMoves: Move[]) => {
    const clean = simplifyMoves(stageMoves);
    if (clean.length > 0) {
      stages.push({ title, emoji, moves: clean });
      preCornerMoves.push(...clean);
    }
  };

  // ---------------- STAGE 1: Bottom (D) Cross ----------------
  const crossTargets: { x: number; z: number; sideFace: Face }[] = [
    { x: 0, z: 1, sideFace: 'F' },
    { x: 1, z: 0, sideFace: 'R' },
    { x: 0, z: -1, sideFace: 'B' },
    { x: -1, z: 0, sideFace: 'L' },
  ];

  const singleTurnMacros: Move[][] = [
    ['U'], ["U'"], ['U', 'U'],
    ['D'], ["D'"], ['D', 'D'],
    ['L'], ["L'"], ['L', 'L'],
    ['R'], ["R'"], ['R', 'R'],
    ['F'], ["F'"], ['F', 'F'],
    ['B'], ["B'"], ['B', 'B'],
  ];

  const isCrossEdgeSolved = (s: CubieState[], idx: number) => {
    const t = crossTargets[idx];
    const c = s.find((cb) => cb.x === t.x && cb.y === -1 && cb.z === t.z)!;
    return c.colors.D === target.D && c.colors[t.sideFace] === target[t.sideFace];
  };

  const crossMoves: Move[] = [];
  for (let k = 0; k < 4; k++) {
    const sideColor = target[crossTargets[k].sideFace];
    const findTargetEdgeSig = (s: CubieState[]) => {
      let sig = '';
      for (let i = 0; i <= k; i++) {
        const sc = target[crossTargets[i].sideFace];
        const edge = s.find((cb) => {
          const vals = Object.values(cb.colors).filter((v) => v !== 'K');
          return vals.length === 2 && vals.includes(target.D) && vals.includes(sc);
        });
        if (!edge) return 'INVALID';
        sig += `${edge.x},${edge.y},${edge.z}:${edge.colors.U}${edge.colors.D}${edge.colors.F}${edge.colors.B}${edge.colors.L}${edge.colors.R}|`;
      }
      return sig;
    };

    if (findTargetEdgeSig(cur) === 'INVALID') {
      return {
        ok: false,
        error: `Không tìm thấy viên cạnh (${STICKER_NAME_VI[target.D]} - ${STICKER_NAME_VI[sideColor]}). Bé kiểm tra lại các viên cạnh nhé!`,
        moves: [],
        actions: [],
        stages: [],
      };
    }

    const step = bfsWithMacros(
      cur,
      singleTurnMacros,
      (s) => {
        for (let i = 0; i <= k; i++) {
          if (!isCrossEdgeSolved(s, i)) return false;
        }
        return true;
      },
      findTargetEdgeSig,
      5
    );
    if (!step) {
      return {
        ok: false,
        error: 'Các viên cạnh bị tô lệch nên không tạo được Chữ thập đáy. Bé kiểm tra lại màu nhé!',
        moves: [],
        actions: [],
        stages: [],
      };
    }
    cur = applyMoves(cur, step);
    crossMoves.push(...step);
  }
  recordStage('Chặng 1: Xếp Chữ Thập Đáy', '➕', crossMoves);

  // ---------------- STAGE 2: First Layer 4 Corners ----------------
  const cornerTargets: {
    x: number;
    z: number;
    fX: Face;
    fZ: Face;
    insertMacros: Move[][];
  }[] = [
    {
      x: 1,
      z: 1,
      fX: 'R',
      fZ: 'F',
      insertMacros: [
        ['R', 'U', "R'"],
        ['R', "U'", "R'"],
        ["F'", "U'", 'F'],
        ["F'", 'U', 'F'],
      ],
    },
    {
      x: 1,
      z: -1,
      fX: 'R',
      fZ: 'B',
      insertMacros: [
        ["R'", "U'", 'R'],
        ["R'", 'U', 'R'],
        ['B', 'U', "B'"],
        ['B', "U'", "B'"],
      ],
    },
    {
      x: -1,
      z: -1,
      fX: 'L',
      fZ: 'B',
      insertMacros: [
        ['L', 'U', "L'"],
        ['L', "U'", "L'"],
        ["B'", "U'", 'B'],
        ["B'", 'U', 'B'],
      ],
    },
    {
      x: -1,
      z: 1,
      fX: 'L',
      fZ: 'F',
      insertMacros: [
        ["L'", "U'", 'L'],
        ["L'", 'U', 'L'],
        ['F', 'U', "F'"],
        ['F', "U'", "F'"],
      ],
    },
  ];

  const isCornerSolved = (s: CubieState[], idx: number) => {
    const t = cornerTargets[idx];
    const c = s.find((cb) => cb.x === t.x && cb.y === -1 && cb.z === t.z)!;
    return (
      c.colors.D === target.D &&
      c.colors[t.fX] === target[t.fX] &&
      c.colors[t.fZ] === target[t.fZ]
    );
  };

  const corner1Moves: Move[] = [];
  for (let k = 0; k < 4; k++) {
    const t = cornerTargets[k];
    const findCornerPiece = (s: CubieState[]) =>
      s.find((cb) => {
        const vals = Object.values(cb.colors).filter((v) => v !== 'K');
        return (
          vals.length === 3 &&
          vals.includes(target.D) &&
          vals.includes(target[t.fX]) &&
          vals.includes(target[t.fZ])
        );
      });

    const curPiece = findCornerPiece(cur);
    if (!curPiece) {
      return {
        ok: false,
        error: `Không tìm thấy viên góc (${STICKER_NAME_VI[target.D]} - ${STICKER_NAME_VI[target[t.fX]]} - ${STICKER_NAME_VI[target[t.fZ]]}). Bé kiểm tra lại các viên góc nhé!`,
        moves: [],
        actions: [],
        stages: [],
      };
    }

    if (curPiece.y === -1 && !isCornerSolved(cur, k)) {
      const stuckSlotIdx = cornerTargets.findIndex(
        (ct) => ct.x === curPiece.x && ct.z === curPiece.z
      );
      if (stuckSlotIdx >= 0) {
        const kick = cornerTargets[stuckSlotIdx].insertMacros[0];
        cur = applyMoves(cur, kick);
        corner1Moves.push(...kick);
      }
    }

    const step = bfsWithMacros(
      cur,
      [['U'], ["U'"], ['U', 'U'], ...t.insertMacros],
      (s) => isCornerSolved(s, k),
      (s) => {
        const p = findCornerPiece(s)!;
        return `${p.x},${p.y},${p.z}:${p.colors.U}${p.colors.D}${p.colors.F}${p.colors.B}${p.colors.L}${p.colors.R}`;
      },
      5
    );

    if (!step) {
      return {
        ok: false,
        error: 'Có viên góc tầng 1 bị tô sai quy luật màu. Bé kiểm tra lại nhé!',
        moves: [],
        actions: [],
        stages: [],
      };
    }
    cur = applyMoves(cur, step);
    corner1Moves.push(...step);
  }
  recordStage('Chặng 2: Hoàn Thiện 4 Góc Tầng 1', '🏠', corner1Moves);

  // ---------------- STAGE 3: Middle Layer 4 Edges ----------------
  const midTargets: {
    x: number;
    z: number;
    fX: Face;
    fZ: Face;
    algs: Move[][];
  }[] = [
    {
      x: 1,
      z: 1,
      fX: 'R',
      fZ: 'F',
      algs: [
        ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'],
        ["U'", "F'", 'U', 'F', 'U', 'R', "U'", "R'"],
      ],
    },
    {
      x: -1,
      z: 1,
      fX: 'L',
      fZ: 'F',
      algs: [
        ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"],
        ['U', 'F', "U'", "F'", "U'", "L'", 'U', 'L'],
      ],
    },
    {
      x: -1,
      z: -1,
      fX: 'L',
      fZ: 'B',
      algs: [
        ['U', 'L', "U'", "L'", "U'", "B'", 'U', 'B'],
        ["U'", "B'", 'U', 'B', 'U', 'L', "U'", "L'"],
      ],
    },
    {
      x: 1,
      z: -1,
      fX: 'R',
      fZ: 'B',
      algs: [
        ["U'", "R'", 'U', 'R', 'U', 'B', "U'", "B'"],
        ['U', 'B', "U'", "B'", "U'", "R'", 'U', 'R'],
      ],
    },
  ];

  const isMidSolved = (s: CubieState[], idx: number) => {
    const t = midTargets[idx];
    const c = s.find((cb) => cb.x === t.x && cb.y === 0 && cb.z === t.z)!;
    return c.colors[t.fX] === target[t.fX] && c.colors[t.fZ] === target[t.fZ];
  };

  const midMoves: Move[] = [];
  for (let k = 0; k < 4; k++) {
    const t = midTargets[k];
    const findMidPiece = (s: CubieState[]) =>
      s.find((cb) => {
        const vals = Object.values(cb.colors).filter((v) => v !== 'K');
        return (
          vals.length === 2 &&
          vals.includes(target[t.fX]) &&
          vals.includes(target[t.fZ])
        );
      });

    const piece = findMidPiece(cur);
    if (!piece) {
      return {
        ok: false,
        error: `Không tìm thấy viên cạnh tầng 2 (${STICKER_NAME_VI[target[t.fX]]} - ${STICKER_NAME_VI[target[t.fZ]]}). Bé kiểm tra lại màu nhé!`,
        moves: [],
        actions: [],
        stages: [],
      };
    }

    if (piece.y === 0 && !isMidSolved(cur, k)) {
      const stuckIdx = midTargets.findIndex(
        (mt) => mt.x === piece.x && mt.z === piece.z
      );
      if (stuckIdx >= 0) {
        const kick = midTargets[stuckIdx].algs[0];
        cur = applyMoves(cur, kick);
        midMoves.push(...kick);
      }
    }

    const step = bfsWithMacros(
      cur,
      [['U'], ["U'"], ['U', 'U'], ...t.algs],
      (s) => isMidSolved(s, k),
      (s) => {
        const p = findMidPiece(s)!;
        return `${p.x},${p.y},${p.z}:${p.colors.U}${p.colors.F}${p.colors.B}${p.colors.L}${p.colors.R}`;
      },
      3
    );

    if (!step) {
      return {
        ok: false,
        error: 'Viên cạnh tầng 2 không thể ghép hợp lệ. Bé kiểm tra lại màu đã tô nhé!',
        moves: [],
        actions: [],
        stages: [],
      };
    }
    cur = applyMoves(cur, step);
    midMoves.push(...step);
  }
  recordStage('Chặng 3: Ghép Xong Tầng 2', '🏢', midMoves);

  // ---------------- STAGE 4: Top (U) Cross Orientation ----------------
  const topEdgeCoords: [number, number, Face][] = [
    [0, 1, 'F'],
    [1, 0, 'R'],
    [0, -1, 'B'],
    [-1, 0, 'L'],
  ];

  const eoStep = bfsWithMacros(
    cur,
    [
      ['U'],
      ["U'"],
      ['U', 'U'],
      ['F', 'R', 'U', "R'", "U'", "F'"],
      ['F', 'U', 'R', "U'", "R'", "F'"],
    ],
    (s) =>
      topEdgeCoords.every(
        ([x, z]) =>
          s.find((cb) => cb.x === x && cb.y === 1 && cb.z === z)!.colors.U ===
          target.U
      ),
    (s) =>
      topEdgeCoords
        .map(([x, z]) =>
          s.find((cb) => cb.x === x && cb.y === 1 && cb.z === z)!.colors.U ===
          target.U
            ? '1'
            : '0'
        )
        .join(''),
    5
  );

  if (!eoStep) {
    return {
      ok: false,
      error:
        'Khối 3×3 có 1 viên cạnh bị lật lẻ (ngoài đời không xoay ra được). Bé kiểm tra lại màu 4 viên cạnh tầng trên nhé!',
      moves: [],
      actions: [],
      stages: [],
    };
  }
  cur = applyMoves(cur, eoStep);
  recordStage('Chặng 4: Tạo Chữ Thập Tầng Cuối', '⭐', eoStep);

  // ---------------- STAGE 5: Top (U) Edge Permutation ----------------
  const sune: Move[] = ['R', 'U', "R'", 'U', 'R', 'U', 'U', "R'"];
  const epStep = bfsWithMacros(
    cur,
    [['U'], ["U'"], ['U', 'U'], sune],
    (s) =>
      topEdgeCoords.every(
        ([x, z, sideF]) =>
          s.find((cb) => cb.x === x && cb.y === 1 && cb.z === z)!.colors[sideF] ===
          target[sideF]
      ),
    (s) =>
      topEdgeCoords
        .map(
          ([x, z, sideF]) =>
            s.find((cb) => cb.x === x && cb.y === 1 && cb.z === z)!.colors[sideF]
        )
        .join(''),
    7
  );

  if (!epStep) {
    return {
      ok: false,
      error: 'Các viên cạnh tầng trên bị trùng màu. Bé kiểm tra lại nhé!',
      moves: [],
      actions: [],
      stages: [],
    };
  }
  cur = applyMoves(cur, epStep);
  recordStage('Chặng 5: Đưa 4 Cạnh Đỉnh Về Đúng Mặt', '🧭', epStep);

  // ---------------- STAGE 6: Top (U) Corner Permutation ----------------
  const topCorners: { x: number; z: number; fX: Face; fZ: Face }[] = [
    { x: 1, z: 1, fX: 'R', fZ: 'F' },
    { x: 1, z: -1, fX: 'R', fZ: 'B' },
    { x: -1, z: -1, fX: 'L', fZ: 'B' },
    { x: -1, z: 1, fX: 'L', fZ: 'F' },
  ];

  const isTopCornerInSpot = (
    s: CubieState[],
    tc: { x: number; z: number; fX: Face; fZ: Face }
  ) => {
    const c = s.find((cb) => cb.x === tc.x && cb.y === 1 && cb.z === tc.z)!;
    const vals = Object.values(c.colors).filter((v) => v !== 'K');
    return (
      vals.includes(target.U) &&
      vals.includes(target[tc.fX]) &&
      vals.includes(target[tc.fZ])
    );
  };

  const cpMacros: Move[][] = [
    ['R', "U'", "L'", 'U', "R'", "U'", 'L', 'U'],
    ['B', "U'", "F'", 'U', "B'", "U'", 'F', 'U'],
    ['L', "U'", "R'", 'U', "L'", "U'", 'R', 'U'],
    ['F', "U'", "B'", 'U', "F'", "U'", 'B', 'U'],
  ];

  const cpStep = bfsWithMacros(
    cur,
    cpMacros,
    (s) => topCorners.every((tc) => isTopCornerInSpot(s, tc)),
    (s) =>
      topCorners
        .map((tc) => {
          const c = s.find((cb) => cb.x === tc.x && cb.y === 1 && cb.z === tc.z)!;
          return [c.colors.U, c.colors[tc.fX], c.colors[tc.fZ]].sort().join('');
        })
        .join('|'),
    4
  );

  if (!cpStep) {
    return {
      ok: false,
      error:
        'Khối 3×3 có 2 viên bị tráo chẵn-lẻ bất hợp lệ (ngoài đời không xoay ra được). Bé kiểm tra lại màu các góc tầng trên nhé!',
      moves: [],
      actions: [],
      stages: [],
    };
  }
  cur = applyMoves(cur, cpStep);
  recordStage('Chặng 6: Đưa 4 Góc Đỉnh Về Đúng Góc', '📐', cpStep);

  // ---------------- STAGE 7: Top (U) Corner Orientation (+ Optional Twist Repair!) ----------------
  const stage7 = solveTopLayerCornerTwists(cur, allowCornerTwistRepair);
  if (!stage7.ok) {
    return stage7;
  }

  const cleanPreMoves = simplifyMoves(preCornerMoves);
  const fullActions: GuideAction[] = [
    ...movesToActions(cleanPreMoves),
    ...stage7.actions,
  ];
  const fullMoves = simplifyMoves([...cleanPreMoves, ...stage7.moves]);

  if (stage7.stages.length > 0) {
    stages.push({
      title: stage7.repairedTwist
        ? 'Chặng 7: Bẻ lại 1 góc & Lật về đích'
        : 'Chặng 7: Lật Góc Về Đích Hoàn Chỉnh',
      emoji: stage7.repairedTwist ? '🔧' : '🏆',
      moves: stage7.moves,
    });
  }

  return {
    ok: true,
    moves: fullMoves,
    actions: fullActions,
    stages,
    repairedTwist: stage7.repairedTwist ?? null,
  };
}

/**
 * Main entry point: validates & solves user-painted 2D face grids for 2x2 or 3x3.
 * Supports `allowCornerTwistRepair` to handle cubes with 1, 2, 3, or 4 physically twisted corners!
 */
export function solvePaintedCube(
  grids: Record<Face, StickerColor[][]>,
  size: CubeSize,
  options?: { allowCornerTwistRepair?: boolean }
): RealSolveResult {
  const countErr = validateColorCounts(grids, size);
  if (countErr) {
    return { ok: false, error: countErr, moves: [], actions: [], stages: [] };
  }
  const cubies = buildCubiesFromFaceGrids(grids, size);
  const repair = options?.allowCornerTwistRepair ?? false;
  return size === 2
    ? solve2x2Cubies(cubies, repair)
    : solve3x3Cubies(cubies, repair);
}
