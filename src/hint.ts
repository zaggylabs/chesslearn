// Graduated hints for the Play board, built only from Stockfish's best line
// and board facts (no AI): 1) the idea, 2) which piece, 3) the move itself.
import { Chess, type Move, type Square } from "chess.js";
import type { Score } from "./engine";
import { PIECE_NAME, PIECE_VALUE, forkTargets, hangingPieces, materialAfterLine, uciToMove } from "./facts";

export interface Hint {
  /** Level 1: the idea, without naming the move. */
  idea: string;
  /** Level 2: which piece to move. */
  piece: string;
  /** Level 3: the move. */
  move: string;
  from: Square;
  to: Square;
  san: string;
}

/**
 * @param fen position with the player to move
 * @param bestLine engine's best line (UCI), first move is the hint move
 * @param score engine's score for the best line, from the player's point of view
 */
export function buildHint(fen: string, bestLine: string[], score: Score): Hint | null {
  const uci = bestLine[0];
  if (!uci) return null;
  const pre = new Chess(fen);
  const me = pre.turn();
  const them = me === "w" ? "b" : "w";
  const after = new Chess(fen);
  let move: Move;
  try {
    move = after.move(uciToMove(uci));
  } catch {
    return null;
  }
  const name = PIECE_NAME[move.piece];
  const base = {
    piece: `Move your ${name} on ${move.from}.`,
    move: `Best move: ${move.san}.`,
    from: move.from,
    to: move.to,
    san: move.san,
  };
  return { idea: idea(pre, after, move, bestLine, score, me, them), ...base };
}

function idea(
  pre: Chess,
  after: Chess,
  move: Move,
  bestLine: string[],
  score: Score,
  me: "w" | "b",
  them: "w" | "b",
): string {
  if (after.isCheckmate()) return "You can checkmate right now. Look at every check.";
  if (score.mate !== undefined && score.mate > 0 && score.mate <= 4) {
    return `There's a forced checkmate in ${score.mate}. Start with checks.`;
  }

  const freePiece = move.captured && hangingPieces(pre, them).find((h) => h.square === move.to);
  if (freePiece) {
    return freePiece.reason === "undefended"
      ? "One of your opponent's pieces is undefended and you can take it."
      : "You can win material: one of the opponent's pieces is attacked by a cheaper piece of yours.";
  }

  if (forkTargets(after, move.to).length) return "There's a fork: one move can attack two things at once.";

  const mine = hangingPieces(pre, me).sort((a, b) => PIECE_VALUE[b.type] - PIECE_VALUE[a.type]);
  if (mine.length && (mine.some((h) => h.square === move.from) || !hangingPieces(after, me).some((h) => h.square === mine[0].square))) {
    const h = mine[0];
    return `Your ${PIECE_NAME[h.type]} on ${h.square} is in danger. Keep it safe first.`;
  }

  const { start, end } = materialAfterLine(pre.fen(), bestLine, me);
  if (end - start >= 2) return "There's a way to win material in the next few moves. Look for forcing moves: checks, captures and threats.";

  if (after.inCheck()) return "A check is strong here. Look at the forcing moves.";
  if (move.captured) return "There's a good capture available.";
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "Think about your king's safety.";
  const backRank = me === "w" ? "1" : "8";
  if ((move.piece === "n" || move.piece === "b") && move.from.endsWith(backRank)) {
    return "Bring a new piece into the game.";
  }
  if (move.piece === "p" && ["d4", "e4", "d5", "e5", "c4", "c5", "f4", "f5"].includes(move.to) && pre.moveNumber() <= 12) {
    return "Fight for the center with a pawn.";
  }
  const targets = after.moves({ square: move.to, verbose: true }).filter((m) => m.captured && m.captured !== "p");
  if (targets.length) return "You can create a threat against one of the opponent's pieces.";
  return "No quick tactic here. Find a calm move that improves one of your pieces.";
}
