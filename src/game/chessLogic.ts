export type ChessColor = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

export interface ChessPiece {
  type: PieceType;
  color: ChessColor;
  id: number;
}

export interface ChessMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  capture?: boolean;
  castle?: 'K' | 'Q';
  enPassant?: boolean;
  promotion?: PieceType;
}

export interface CastleRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessState {
  board: Array<Array<ChessPiece | null>>;
  turn: ChessColor;
  castle: CastleRights;
  ep: { r: number; c: number } | null;
  halfMoves: number;
  fullMoves: number;
}

export type ChessStatus = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw';

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

// Mild center-control bonus table (from White's perspective, row 0 = top)
const CENTER_BONUS = [
  [0, 2, 4, 5, 5, 4, 2, 0],
  [2, 6, 8, 10, 10, 8, 6, 2],
  [4, 8, 14, 18, 18, 14, 8, 4],
  [5, 10, 18, 24, 24, 18, 10, 5],
  [5, 10, 18, 24, 24, 18, 10, 5],
  [4, 8, 14, 18, 18, 14, 8, 4],
  [2, 6, 8, 10, 10, 8, 6, 2],
  [0, 2, 4, 5, 5, 4, 2, 0],
];

export function createInitialChessState(): ChessState {
  const board: Array<Array<ChessPiece | null>> = Array.from({ length: 8 }, () =>
    Array<ChessPiece | null>(8).fill(null),
  );
  let nextId = 1;
  const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

  for (let c = 0; c < 8; c++) {
    board[0][c] = { type: backRank[c], color: 'b', id: nextId++ };
    board[1][c] = { type: 'P', color: 'b', id: nextId++ };
    board[6][c] = { type: 'P', color: 'w', id: nextId++ };
    board[7][c] = { type: backRank[c], color: 'w', id: nextId++ };
  }

  return {
    board,
    turn: 'w',
    castle: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null,
    halfMoves: 0,
    fullMoves: 1,
  };
}

function cloneState(s: ChessState): ChessState {
  return {
    board: s.board.map((row) => row.map((cell) => (cell ? { ...cell } : null))),
    turn: s.turn,
    castle: { ...s.castle },
    ep: s.ep ? { ...s.ep } : null,
    halfMoves: s.halfMoves,
    fullMoves: s.fullMoves,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function oppColor(c: ChessColor): ChessColor {
  return c === 'w' ? 'b' : 'w';
}

export function isSquareAttacked(
  board: Array<Array<ChessPiece | null>>,
  tr: number,
  tc: number,
  byColor: ChessColor,
): boolean {
  // Pawn attacks
  const pDir = byColor === 'w' ? 1 : -1; // attacker sits at tr + pDir
  for (const dc of [-1, 1]) {
    const pr = tr + pDir;
    const pc = tc + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'P') return true;
    }
  }

  // Knight attacks
  const knightSteps = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightSteps) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'N') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = tr + dr;
      const kc = tc + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'K') return true;
      }
    }
  }

  // Orthogonal rays (R, Q)
  const ortho = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of ortho) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (B, Q)
  const diag = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diag) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function findKing(
  board: Array<Array<ChessPiece | null>>,
  color: ChessColor,
): { r: number; c: number } | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') return { r, c };
    }
  }
  return null;
}

export function isInCheck(board: Array<Array<ChessPiece | null>>, color: ChessColor): boolean {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, oppColor(color));
}

function generatePseudoMoves(state: ChessState, r: number, c: number): ChessMove[] {
  const p = state.board[r][c];
  if (!p) return [];
  const moves: ChessMove[] = [];
  const enemy = oppColor(p.color);

  if (p.type === 'P') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRank = p.color === 'w' ? 6 : 1;
    const promoRank = p.color === 'w' ? 0 : 7;

    const r1 = r + dir;
    if (inBounds(r1, c) && !state.board[r1][c]) {
      moves.push({
        fromR: r,
        fromC: c,
        toR: r1,
        toC: c,
        promotion: r1 === promoRank ? 'Q' : undefined,
      });
      const r2 = r + dir * 2;
      if (r === startRank && inBounds(r2, c) && !state.board[r2][c]) {
        moves.push({ fromR: r, fromC: c, toR: r2, toC: c });
      }
    }

    for (const dc of [-1, 1]) {
      const tc = c + dc;
      if (!inBounds(r1, tc)) continue;
      const target = state.board[r1][tc];
      if (target && target.color === enemy) {
        moves.push({
          fromR: r,
          fromC: c,
          toR: r1,
          toC: tc,
          capture: true,
          promotion: r1 === promoRank ? 'Q' : undefined,
        });
      } else if (state.ep && state.ep.r === r1 && state.ep.c === tc) {
        moves.push({
          fromR: r,
          fromC: c,
          toR: r1,
          toC: tc,
          capture: true,
          enPassant: true,
        });
      }
    }
    return moves;
  }

  if (p.type === 'N') {
    const steps = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of steps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = state.board[nr][nc];
      if (!target || target.color === enemy) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: Boolean(target) });
      }
    }
    return moves;
  }

  if (p.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = state.board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: Boolean(target) });
        }
      }
    }

    // Castling
    const homeRow = p.color === 'w' ? 7 : 0;
    if (r === homeRow && c === 4 && !isSquareAttacked(state.board, homeRow, 4, enemy)) {
      const canK = p.color === 'w' ? state.castle.wK : state.castle.bK;
      const canQ = p.color === 'w' ? state.castle.wQ : state.castle.bQ;
      if (
        canK &&
        !state.board[homeRow][5] &&
        !state.board[homeRow][6] &&
        state.board[homeRow][7]?.type === 'R' &&
        state.board[homeRow][7]?.color === p.color &&
        !isSquareAttacked(state.board, homeRow, 5, enemy) &&
        !isSquareAttacked(state.board, homeRow, 6, enemy)
      ) {
        moves.push({ fromR: r, fromC: c, toR: homeRow, toC: 6, castle: 'K' });
      }
      if (
        canQ &&
        !state.board[homeRow][3] &&
        !state.board[homeRow][2] &&
        !state.board[homeRow][1] &&
        state.board[homeRow][0]?.type === 'R' &&
        state.board[homeRow][0]?.color === p.color &&
        !isSquareAttacked(state.board, homeRow, 3, enemy) &&
        !isSquareAttacked(state.board, homeRow, 2, enemy)
      ) {
        moves.push({ fromR: r, fromC: c, toR: homeRow, toC: 2, castle: 'Q' });
      }
    }
    return moves;
  }

  const dirs: Array<[number, number]> = [];
  if (p.type === 'R' || p.type === 'Q') {
    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }
  if (p.type === 'B' || p.type === 'Q') {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }

  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const target = state.board[nr][nc];
      if (!target) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
      } else {
        if (target.color === enemy) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return moves;
}

export function applyChessMove(state: ChessState, move: ChessMove): ChessState {
  const next = cloneState(state);
  const piece = next.board[move.fromR][move.fromC];
  if (!piece) return next;

  const target = next.board[move.toR][move.toC];
  next.board[move.fromR][move.fromC] = null;

  // En passant capture removes adjacent pawn
  if (move.enPassant) {
    next.board[move.fromR][move.toC] = null;
  }

  // Promotion
  const placed: ChessPiece = move.promotion
    ? { ...piece, type: move.promotion }
    : piece;
  next.board[move.toR][move.toC] = placed;

  // Castling rook move
  if (move.castle === 'K') {
    const rook = next.board[move.fromR][7];
    next.board[move.fromR][7] = null;
    next.board[move.fromR][5] = rook;
  } else if (move.castle === 'Q') {
    const rook = next.board[move.fromR][0];
    next.board[move.fromR][0] = null;
    next.board[move.fromR][3] = rook;
  }

  // Update castling rights
  if (piece.type === 'K') {
    if (piece.color === 'w') {
      next.castle.wK = false;
      next.castle.wQ = false;
    } else {
      next.castle.bK = false;
      next.castle.bQ = false;
    }
  }
  if (piece.type === 'R') {
    if (move.fromR === 7 && move.fromC === 0) next.castle.wQ = false;
    if (move.fromR === 7 && move.fromC === 7) next.castle.wK = false;
    if (move.fromR === 0 && move.fromC === 0) next.castle.bQ = false;
    if (move.fromR === 0 && move.fromC === 7) next.castle.bK = false;
  }
  if (target?.type === 'R') {
    if (move.toR === 7 && move.toC === 0) next.castle.wQ = false;
    if (move.toR === 7 && move.toC === 7) next.castle.wK = false;
    if (move.toR === 0 && move.toC === 0) next.castle.bQ = false;
    if (move.toR === 0 && move.toC === 7) next.castle.bK = false;
  }

  // Update en passant square
  if (piece.type === 'P' && Math.abs(move.toR - move.fromR) === 2) {
    next.ep = { r: (move.fromR + move.toR) / 2, c: move.fromC };
  } else {
    next.ep = null;
  }

  next.halfMoves = piece.type === 'P' || move.capture ? 0 : state.halfMoves + 1;
  if (state.turn === 'b') next.fullMoves = state.fullMoves + 1;
  next.turn = oppColor(state.turn);
  return next;
}

export function getLegalMovesForSquare(
  state: ChessState,
  r: number,
  c: number,
): ChessMove[] {
  const p = state.board[r][c];
  if (!p || p.color !== state.turn) return [];
  return generatePseudoMoves(state, r, c).filter((mv) => {
    const after = applyChessMove(state, mv);
    return !isInCheck(after.board, p.color);
  });
}

export function getAllLegalMoves(state: ChessState): ChessMove[] {
  const out: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.color === state.turn) {
        out.push(...getLegalMovesForSquare(state, r, c));
      }
    }
  }
  return out;
}

export function getChessStatus(state: ChessState): ChessStatus {
  const legal = getAllLegalMoves(state);
  const inCheck = isInCheck(state.board, state.turn);
  if (legal.length === 0) {
    return inCheck ? 'checkmate' : 'stalemate';
  }
  if (state.halfMoves >= 100) return 'draw';
  return inCheck ? 'check' : 'playing';
}

function evaluateBoard(state: ChessState): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p.type];
      if (p.type !== 'K') {
        val += CENTER_BONUS[r][c];
      }
      if (p.type === 'P') {
        const adv = p.color === 'w' ? 6 - r : r - 1;
        val += adv * 10;
      }
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return moves.sort((a, b) => {
    const sa = (a.capture ? 10 : 0) + (a.promotion ? 8 : 0) + (a.castle ? 3 : 0);
    const sb = (b.capture ? 10 : 0) + (b.promotion ? 8 : 0) + (b.castle ? 3 : 0);
    return sb - sa;
  });
}

function minimax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
): number {
  const moves = getAllLegalMoves(state);
  if (moves.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? -99999 - depth : 99999 + depth;
    }
    return 0;
  }
  if (depth <= 0) return evaluateBoard(state);

  orderMoves(moves);

  if (maximizingWhite) {
    let best = -Infinity;
    for (const mv of moves) {
      const val = minimax(applyChessMove(state, mv), depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of moves) {
      const val = minimax(applyChessMove(state, mv), depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickBestChessMove(state: ChessState, depth = 2): ChessMove | null {
  const moves = orderMoves(getAllLegalMoves(state));
  if (!moves.length) return null;

  const maximizing = state.turn === 'w';
  let bestScore = maximizing ? -Infinity : Infinity;
  let candidates: ChessMove[] = [];

  for (const mv of moves) {
    const next = applyChessMove(state, mv);
    const val = minimax(next, depth - 1, -Infinity, Infinity, !maximizing);
    if (maximizing) {
      if (val > bestScore + 1) {
        bestScore = val;
        candidates = [mv];
      } else if (Math.abs(val - bestScore) <= 1) {
        candidates.push(mv);
      }
    } else {
      if (val < bestScore - 1) {
        bestScore = val;
        candidates = [mv];
      } else if (Math.abs(val - bestScore) <= 1) {
        candidates.push(mv);
      }
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)] ?? moves[0];
}
