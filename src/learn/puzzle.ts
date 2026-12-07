// Rules for lesson exercises, kept free of any DOM code so tests can use them.
import { Chess, type Move, type Square } from "chess.js";
import type { MoveStep } from "./types";

/** "e2e4|d2d4" -> ["e2e4", "d2d4"]. */
export function alternatives(entry: string): string[] {
  return entry.split("|").map((s) => s.trim());
}

export function moveToUci(m: Pick<Move, "from" | "to" | "promotion">): string {
  return m.from + m.to + (m.promotion ?? "");
}

/** Is `uci` an accepted move at solution index `ply`? `after` is the position after the move. */
export function isAccepted(step: MoveStep, ply: number, uci: string, after: Chess): boolean {
  const isLast = ply >= step.solution.length - 1;
  if (step.goal === "mate" && isLast && after.isCheckmate()) return true;
  return alternatives(step.solution[ply]).includes(uci);
}

/** Make a UCI move on a chess.js board; returns null if it is illegal. */
export function playUci(chess: Chess, uci: string): Move | null {
  try {
    return chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] });
  } catch {
    return null;
  }
}

/** Load a FEN for drills that may have no kings. */
export function looseBoard(fen: string): Chess {
  return new Chess(fen, { skipValidation: true });
}

/** Give the turn back to White, so only White moves in "collect" drills. */
export function whiteAgain(chess: Chess): Chess {
  const parts = chess.fen().split(" ");
  parts[1] = "w";
  parts[3] = "-";
  return looseBoard(parts.join(" "));
}

export function blackPieceCount(chess: Chess): number {
  return chess.board().flat().filter((p) => p && p.color === "b").length;
}

/** Fewest moves to capture every black piece in a collect drill (breadth-first search). */
export function collectMinMoves(fen: string, limit = 10): number | null {
  let frontier = [looseBoard(fen).fen()];
  const seen = new Set(frontier.map(boardKey));
  for (let depth = 0; depth <= limit; depth++) {
    const next: string[] = [];
    for (const f of frontier) {
      const chess = looseBoard(f);
      if (blackPieceCount(chess) === 0) return depth;
      for (const m of chess.moves({ verbose: true })) {
        const c = looseBoard(f);
        c.move(m);
        const after = whiteAgain(c).fen();
        const key = boardKey(after);
        if (!seen.has(key)) {
          seen.add(key);
          next.push(after);
        }
      }
    }
    frontier = next;
  }
  return null;
}

function boardKey(fen: string) {
  return fen.split(" ")[0];
}
