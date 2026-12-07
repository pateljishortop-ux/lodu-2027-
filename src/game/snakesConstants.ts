export interface SnakeDef {
  from: number;
  to: number;
  bodyColor: number;
  stripeColor: number;
  bellyColor: number;
  bend: number;
}

export interface LadderDef {
  from: number;
  to: number;
  woodColor: number;
  rungColor: number;
}

export const SNAKES: ReadonlyArray<SnakeDef> = [
  { from: 27, to: 5, bodyColor: 0x16c768, stripeColor: 0xffd166, bellyColor: 0xd8ffe6, bend: 0.9 },
  { from: 40, to: 3, bodyColor: 0xff3b5c, stripeColor: 0xffe066, bellyColor: 0xffdce3, bend: -1.1 },
  { from: 43, to: 18, bodyColor: 0x19d3ff, stripeColor: 0x143866, bellyColor: 0xdff8ff, bend: 0.85 },
  { from: 54, to: 31, bodyColor: 0xff8a2b, stripeColor: 0x4a1e00, bellyColor: 0xffe8d1, bend: -0.8 },
  { from: 66, to: 45, bodyColor: 0xa855f7, stripeColor: 0xfde047, bellyColor: 0xf3e8ff, bend: 0.95 },
  { from: 76, to: 58, bodyColor: 0x14b8a6, stripeColor: 0xffffff, bellyColor: 0xd8fff9, bend: -0.75 },
  { from: 89, to: 53, bodyColor: 0xf43f5e, stripeColor: 0x1e1b4b, bellyColor: 0xffe4e8, bend: 1.05 },
  { from: 99, to: 41, bodyColor: 0xe11d48, stripeColor: 0xfacc15, bellyColor: 0xffe4ea, bend: -1.25 },
];

export const LADDERS: ReadonlyArray<LadderDef> = [
  { from: 4, to: 25, woodColor: 0xd99b43, rungColor: 0xf6cf78 },
  { from: 13, to: 46, woodColor: 0xc88635, rungColor: 0xf3c66a },
  { from: 33, to: 49, woodColor: 0xd99b43, rungColor: 0xf6cf78 },
  { from: 42, to: 63, woodColor: 0xb8762c, rungColor: 0xefc062 },
  { from: 50, to: 69, woodColor: 0xd99b43, rungColor: 0xf6cf78 },
  { from: 62, to: 81, woodColor: 0xc88635, rungColor: 0xf3c66a },
  { from: 74, to: 92, woodColor: 0xd99b43, rungColor: 0xf6cf78 },
];

export const SNAKE_BY_HEAD = new Map<number, SnakeDef>(SNAKES.map((s) => [s.from, s]));
export const LADDER_BY_BASE = new Map<number, LadderDef>(LADDERS.map((l) => [l.from, l]));

export const SNAKE_CELL_SIZE = 1.44;

/**
 * Returns (row, col) on the 10x10 boustrophedon Snakes & Ladders board for square 1..100.
 * Square 1 is bottom-left (row=9, col=0); Square 100 is top-left (row=0, col=0).
 */
export function squareToRowCol(sq: number): { row: number; col: number } {
  const clamped = Math.max(1, Math.min(100, sq));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10);
  const posInRow = zeroBased % 10;
  const col = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
  const row = 9 - rowFromBottom;
  return { row, col };
}

/**
 * Returns 3D board coordinates (x, z) for a given square 1..100,
 * or staging coordinates near bottom-left for square 0.
 */
export function squareToWorldXZ(sq: number, playerIdx = 0): [number, number] {
  if (sq <= 0) {
    // Neat staging apron along the bottom edge spanning up to 10 players
    return [-6.48 + playerIdx * 1.44, 7.42];
  }
  const { row, col } = squareToRowCol(sq);
  const x = (col - 4.5) * SNAKE_CELL_SIZE;
  const z = (row - 4.5) * SNAKE_CELL_SIZE;
  return [x, z];
}
