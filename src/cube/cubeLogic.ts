import { ALL_MOVES, MOVE_INFO } from './types';
import type {
  CubeSize,
  CubieColors,
  CubieState,
  Face,
  Move,
  MoveFace,
  StickerColor,
} from './types';

export function getCoords(size: CubeSize): number[] {
  return size === 2 ? [-1, 1] : [-1, 0, 1];
}

export function createSolvedCube(size: CubeSize): CubieState[] {
  const coords = getCoords(size);
  const cubies: CubieState[] = [];
  for (const x of coords) {
    for (const y of coords) {
      for (const z of coords) {
        if (size === 3 && x === 0 && y === 0 && z === 0) continue;
        cubies.push({
          id: `${x}_${y}_${z}`,
          x,
          y,
          z,
          colors: {
            U: y === 1 ? 'W' : 'K',
            D: y === -1 ? 'Y' : 'K',
            R: x === 1 ? 'R' : 'K',
            L: x === -1 ? 'O' : 'K',
            F: z === 1 ? 'G' : 'K',
            B: z === -1 ? 'B' : 'K',
          },
        });
      }
    }
  }
  return cubies;
}

function rotateColors(
  c: CubieColors,
  axis: 'x' | 'y' | 'z',
  angle: number
): CubieColors {
  const positive = angle > 0; // +90 deg vs -90 deg (Three.js right-handed)
  if (axis === 'x') {
    if (!positive) {
      // -90 around X (R, L'): F -> U -> B -> D -> F
      return { ...c, U: c.F, B: c.U, D: c.B, F: c.D };
    } else {
      // +90 around X (L, R'): U -> F -> D -> B -> U
      return { ...c, F: c.U, D: c.F, B: c.D, U: c.B };
    }
  }
  if (axis === 'y') {
    if (!positive) {
      // -90 around Y (U, D'): F -> L -> B -> R -> F
      return { ...c, L: c.F, B: c.L, R: c.B, F: c.R };
    } else {
      // +90 around Y (D, U'): F -> R -> B -> L -> F
      return { ...c, R: c.F, B: c.R, L: c.B, F: c.L };
    }
  }
  // axis === 'z'
  if (!positive) {
    // -90 around Z (F, B'): U -> R -> D -> L -> U
    return { ...c, R: c.U, D: c.R, L: c.D, U: c.L };
  } else {
    // +90 around Z (B, F'): U -> L -> D -> R -> U
    return { ...c, L: c.U, D: c.L, R: c.D, U: c.R };
  }
}

function rotatePosition(
  x: number,
  y: number,
  z: number,
  axis: 'x' | 'y' | 'z',
  angle: number
): [number, number, number] {
  const positive = angle > 0;
  if (axis === 'x') {
    return positive ? [x, -z, y] : [x, z, -y];
  }
  if (axis === 'y') {
    return positive ? [z, y, -x] : [-z, y, x];
  }
  return positive ? [-y, x, z] : [y, -x, z];
}

export function applyMove(cubies: CubieState[], move: Move): CubieState[] {
  const info = MOVE_INFO[move];
  return cubies.map((cubie) => {
    const coord =
      info.axis === 'x' ? cubie.x : info.axis === 'y' ? cubie.y : cubie.z;
    if (coord !== info.layer) return cubie;

    const [nx, ny, nz] = rotatePosition(
      cubie.x,
      cubie.y,
      cubie.z,
      info.axis,
      info.angle
    );
    return {
      ...cubie,
      x: nx,
      y: ny,
      z: nz,
      colors: rotateColors(cubie.colors, info.axis, info.angle),
    };
  });
}

export function applyMoves(cubies: CubieState[], moves: Move[]): CubieState[] {
  return moves.reduce((acc, m) => applyMove(acc, m), cubies);
}

export function invertMove(move: Move): Move {
  return (move.endsWith("'") ? move[0] : `${move}'`) as Move;
}

export function isCubeSolved(cubies: CubieState[]): boolean {
  const faces: { face: Face; axis: 'x' | 'y' | 'z'; val: number }[] = [
    { face: 'U', axis: 'y', val: 1 },
    { face: 'D', axis: 'y', val: -1 },
    { face: 'R', axis: 'x', val: 1 },
    { face: 'L', axis: 'x', val: -1 },
    { face: 'F', axis: 'z', val: 1 },
    { face: 'B', axis: 'z', val: -1 },
  ];

  for (const { face, axis, val } of faces) {
    const stickers = cubies
      .filter((c) => c[axis] === val)
      .map((c) => c.colors[face]);
    if (stickers.length === 0) continue;
    const first = stickers[0];
    if (first === 'K') return false;
    if (!stickers.every((s) => s === first)) return false;
  }
  return true;
}

const FACE_AXIS: Record<MoveFace, 'x' | 'y' | 'z'> = {
  L: 'x',
  M: 'x',
  R: 'x',
  U: 'y',
  E: 'y',
  D: 'y',
  F: 'z',
  S: 'z',
  B: 'z',
};

const OPPOSITE_FACE: Record<Face, Face> = {
  U: 'D',
  D: 'U',
  L: 'R',
  R: 'L',
  F: 'B',
  B: 'F',
};

/**
 * Simplifies a sequence of quarter-turn moves (including M, E, S middle slices)
 * while preserving the exact cube state.
 * Moves sharing the same rotation axis (e.g. L/M/R, U/E/D, F/S/B) commute with each other.
 */
export function simplifyMoves(moves: Move[]): Move[] {
  // Group consecutive moves on the same axis into canonical order per layer
  const stack: { face: MoveFace; axis: 'x' | 'y' | 'z'; turns: number }[] = [];

  const pushEntry = (face: MoveFace, turns: number) => {
    const axis = FACE_AXIS[face];
    const norm = ((turns % 4) + 4) % 4;
    if (norm === 0) return;

    // Look backwards across contiguous moves on the same axis to merge same-face turns
    let idx = stack.length - 1;
    while (idx >= 0 && stack[idx].axis === axis) {
      if (stack[idx].face === face) {
        const merged = (stack[idx].turns + norm) % 4;
        if (merged === 0) {
          stack.splice(idx, 1);
        } else {
          stack[idx].turns = merged;
        }
        return;
      }
      idx--;
    }

    stack.push({ face, axis, turns: norm });
  };

  for (const m of moves) {
    const face = m[0] as MoveFace;
    const turns = m.endsWith("'") ? 3 : 1;
    pushEntry(face, turns);
  }

  // Expand back into quarter turns
  const result: Move[] = [];
  for (const item of stack) {
    if (item.turns === 1) {
      result.push(item.face as Move);
    } else if (item.turns === 2) {
      result.push(item.face as Move, item.face as Move);
    } else if (item.turns === 3) {
      result.push(`${item.face}'` as Move);
    }
  }
  return result;
}

/**
 * Returns the exact sequence of quarter-turn moves that solves the cube
 * given the simplified move history from solved state.
 */
export function getSolutionFromHistory(history: Move[]): Move[] {
  const simplified = simplifyMoves(history);
  return simplified.slice().reverse().map(invertMove);
}

/**
 * Generates a clean scramble without redundant consecutive moves.
 */
export function generateScramble(size: CubeSize, length: number): Move[] {
  const allowedFaces: Face[] =
    size === 2 ? ['U', 'R', 'F'] : ['U', 'D', 'L', 'R', 'F', 'B'];
  const moves: Move[] = [];
  let lastFace: Face | null = null;
  let secondLastFace: Face | null = null;

  while (moves.length < length) {
    const candidates = allowedFaces.filter((f) => {
      if (f === lastFace) return false;
      if (lastFace && secondLastFace && f === secondLastFace && OPPOSITE_FACE[f] === lastFace) {
        return false;
      }
      return true;
    });
    const face = candidates[Math.floor(Math.random() * candidates.length)];
    const prime = Math.random() < 0.5;
    const move = (prime ? `${face}'` : face) as Move;
    moves.push(move);
    secondLastFace = lastFace;
    lastFace = face;
  }

  return moves;
}

/**
 * Formats quarter-turn scramble nicely for display (e.g. R R -> R2).
 */
export function formatMoveSequenceDisplay(moves: Move[]): string[] {
  const display: string[] = [];
  let i = 0;
  while (i < moves.length) {
    if (i + 1 < moves.length && moves[i] === moves[i + 1]) {
      display.push(`${moves[i][0]}2`);
      i += 2;
    } else {
      display.push(moves[i]);
      i += 1;
    }
  }
  return display;
}

/**
 * Computes 2D face sticker matrices (row-major, top-to-bottom, left-to-right when looking directly at each face).
 */
export function getFaceGrids(
  cubies: CubieState[],
  size: CubeSize
): Record<Face, StickerColor[][]> {
  const coords = getCoords(size); // [-1, 1] or [-1, 0, 1]
  const coordsDesc = [...coords].reverse(); // [1, -1] or [1, 0, -1]

  const find = (x: number, y: number, z: number): CubieState | undefined =>
    cubies.find((c) => c.x === x && c.y === y && c.z === z);

  // Looking at U (+Y): top is B (-Z), bottom is F (+Z), left is L (-X), right is R (+X)
  const U = coords.map((z) =>
    coords.map((x) => find(x, 1, z)?.colors.U ?? 'K')
  );

  // Looking at D (-Y): top is F (+Z), bottom is B (-Z), left is L (-X), right is R (+X)
  const D = coordsDesc.map((z) =>
    coords.map((x) => find(x, -1, z)?.colors.D ?? 'K')
  );

  // Looking at F (+Z): top is U (+Y), bottom is D (-Y), left is L (-X), right is R (+X)
  const F = coordsDesc.map((y) =>
    coords.map((x) => find(x, y, 1)?.colors.F ?? 'K')
  );

  // Looking at B (-Z): top is U (+Y), bottom is D (-Y), left is R (+X), right is L (-X)
  const B = coordsDesc.map((y) =>
    coordsDesc.map((x) => find(x, y, -1)?.colors.B ?? 'K')
  );

  // Looking at L (-X): top is U (+Y), bottom is D (-Y), left is B (-Z), right is F (+Z)
  const L = coordsDesc.map((y) =>
    coords.map((z) => find(-1, y, z)?.colors.L ?? 'K')
  );

  // Looking at R (+X): top is U (+Y), bottom is D (-Y), left is F (+Z), right is B (-Z)
  const R = coordsDesc.map((y) =>
    coordsDesc.map((z) => find(1, y, z)?.colors.R ?? 'K')
  );

  return { U, D, L, R, F, B };
}

export function isValidMove(str: string): str is Move {
  return (ALL_MOVES as string[]).includes(str);
}
