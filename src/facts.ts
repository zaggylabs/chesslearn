// Extract concrete, checkable facts about a move with chess.js.
// These facts are what keep the AI explanation honest: it may only explain
// things that appear here or in the engine lines.
import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_NAME: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const other = (c: Color): Color => (c === "w" ? "b" : "w");

export function material(chess: Chess, color: Color): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const p of row) if (p && p.color === color) total += PIECE_VALUE[p.type];
  }
  return total;
}

/** Material balance from `color`'s point of view (positive = ahead). */
export function materialBalance(chess: Chess, color: Color): number {
  return material(chess, color) - material(chess, other(color));
}

export interface HangingPiece {
  square: Square;
  type: PieceSymbol;
  attackers: { square: Square; type: PieceSymbol }[];
  defended: boolean;
  reason: "undefended" | "attacked by a cheaper piece";
}

/**
 * Pieces of `color` that the opponent can win: attacked and either undefended
 * or attacked by a cheaper piece. Kings are skipped.
 */
export function hangingPieces(chess: Chess, color: Color): HangingPiece[] {
  const result: HangingPiece[] = [];
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== color || p.type === "k") continue;
      const attackerSquares = chess.attackers(p.square, other(color));
      if (attackerSquares.length === 0) continue;
      const attackers = attackerSquares.map((sq) => ({ square: sq, type: chess.get(sq)!.type }));
      const defended = chess.attackers(p.square, color).length > 0;
      const cheapest = Math.min(...attackers.map((a) => PIECE_VALUE[a.type] || 100));
      if (!defended) {
        result.push({ square: p.square, type: p.type, attackers, defended, reason: "undefended" });
      } else if (cheapest < PIECE_VALUE[p.type]) {
        result.push({
          square: p.square,
          type: p.type,
          attackers,
          defended,
          reason: "attacked by a cheaper piece",
        });
      }
    }
  }
  return result;
}

/** Squares of `color`'s pieces that the piece on `from` attacks. */
function attackedTargets(chess: Chess, from: Square): { square: Square; type: PieceSymbol }[] {
  const piece = chess.get(from);
  if (!piece) return [];
  const targets: { square: Square; type: PieceSymbol }[] = [];
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color === piece.color) continue;
      if (chess.attackers(p.square, piece.color).includes(from)) {
        targets.push({ square: p.square, type: p.type });
      }
    }
  }
  return targets;
}

/**
 * Does the piece on `square` fork two or more valuable targets?
 * A target counts if it is the king, worth more than the forking piece,
 * or undefended.
 */
export function forkTargets(chess: Chess, square: Square): { square: Square; type: PieceSymbol }[] {
  const piece = chess.get(square);
  if (!piece) return [];
  const value = PIECE_VALUE[piece.type] || 100;
  const targets = attackedTargets(chess, square).filter((t) => {
    if (t.type === "k") return true;
    if (t.type === "p") return false;
    const defended = chess.attackers(t.square, other(piece.color)).length > 0;
    return PIECE_VALUE[t.type] > value || !defended;
  });
  return targets.length >= 2 ? targets : [];
}

export function describePiece(type: PieceSymbol, square: Square): string {
  return `${PIECE_NAME[type]} on ${square}`;
}

/** Join phrases as "a, b and c". */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function uciToMove(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined };
}

/** Convert a UCI line to SAN, stopping at the first illegal move. */
export function lineToSan(fen: string, uciLine: string[], maxPlies = 8): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of uciLine.slice(0, maxPlies)) {
    try {
      out.push(chess.move(uciToMove(uci)).san);
    } catch {
      break;
    }
  }
  return out;
}

/** Number the SAN moves for display, e.g. "12. Nf3 Nc6 13. Bb5". */
export function numberLine(fen: string, san: string[]): string {
  const parts = fen.split(" ");
  let moveNo = Number(parts[5] ?? 1);
  let white = parts[1] === "w";
  const out: string[] = [];
  san.forEach((m, i) => {
    if (white) out.push(`${moveNo}. ${m}`);
    else out.push(i === 0 ? `${moveNo}... ${m}` : m);
    if (!white) moveNo++;
    white = !white;
  });
  return out.join(" ");
}

/**
 * Play a UCI line and report the material balance for `color` at the end.
 * The line is cut at a quiet moment where possible, so we don't stop
 * in the middle of a trade.
 */
export function materialAfterLine(fen: string, uciLine: string[], color: Color, maxPlies = 6) {
  const chess = new Chess(fen);
  const start = materialBalance(chess, color);
  let plies = 0;
  for (const uci of uciLine) {
    let move: Move;
    try {
      move = chess.move(uciToMove(uci));
    } catch {
      break;
    }
    plies++;
    if (plies >= maxPlies && !move.captured) break;
    if (plies >= maxPlies + 4) break;
  }
  return { start, end: materialBalance(chess, color), plies };
}

function describeMaterialChange(delta: number): string {
  if (delta === 0) return "material stays level";
  const pts = Math.abs(delta);
  const unit = pts === 1 ? "point" : "points";
  return delta > 0 ? `you come out ${pts} ${unit} of material ahead` : `you lose ${pts} ${unit} of material`;
}

function describeMove(move: Move, who: "You" | "Your opponent"): string {
  let s = `${who} played ${move.san} (${PIECE_NAME[move.piece]} from ${move.from} to ${move.to})`;
  if (move.captured) s += `, capturing a ${PIECE_NAME[move.captured]}`;
  if (move.promotion) s += `, promoting to a ${PIECE_NAME[move.promotion]}`;
  if (move.isKingsideCastle()) s = `${who} castled kingside (${move.san})`;
  if (move.isQueensideCastle()) s = `${who} castled queenside (${move.san})`;
  return s + ".";
}

const CENTER: Square[] = ["d4", "d5", "e4", "e5"];

/**
 * Neutral notes about what a move does, e.g. "captures the knight on e5",
 * "develops a knight", "attacks the queen on g4". `after` is the position after `move`.
 */
export function moveNotes(after: Chess, move: Move): string[] {
  const notes: string[] = [];
  const backRank = move.color === "w" ? "1" : "8";
  if (move.captured) notes.push(`captures the ${describePiece(move.captured, move.to)}`);
  if (after.isCheckmate()) notes.push("is checkmate");
  else if (after.inCheck()) notes.push("gives check");
  if (move.isKingsideCastle() || move.isQueensideCastle()) notes.push("castles, moving the king to safety and bringing a rook toward the middle");
  if ((move.piece === "n" || move.piece === "b") && move.from.endsWith(backRank)) {
    notes.push(`develops a ${PIECE_NAME[move.piece]} (brings it off the back rank into play)`);
  }
  const center = CENTER.filter(
    (sq) => sq === move.to || (after.get(sq)?.color !== move.color && after.attackers(sq, move.color).includes(move.to)),
  );
  if (center.length && move.piece !== "k") notes.push(`controls the center square${center.length > 1 ? "s" : ""} ${center.join(", ")}`);
  const fork = forkTargets(after, move.to);
  if (fork.length) {
    notes.push(
      `forks ${fork.map((t) => (t.type === "k" ? `the king on ${t.square}` : `the ${describePiece(t.type, t.square)}`)).join(" and ")}`,
    );
  } else if (!after.isGameOver()) {
    const targets = attackedTargets(after, move.to).filter((t) => t.type !== "p" && t.type !== "k");
    if (targets.length) notes.push(`attacks the ${targets.map((t) => describePiece(t.type, t.square)).join(" and the ")}`);
  }
  return notes;
}

/** Facts about a single candidate move played from `fen` (used for the engine's best move and replies). */
function candidateFacts(fen: string, uci: string): { san: string; notes: string[] } | null {
  const chess = new Chess(fen);
  let move: Move;
  try {
    move = chess.move(uciToMove(uci));
  } catch {
    return null;
  }
  return { san: move.san, notes: moveNotes(chess, move) };
}

/** Opening habits worth pointing out, all checked from the board. */
function openingFacts(pre: Chess, after: Chess, move: Move): string[] {
  const facts: string[] = [];
  if (pre.moveNumber() > 12) return facts;
  const me = move.color;
  const backRank = me === "w" ? "1" : "8";
  const home: Square[] = (me === "w" ? ["b1", "c1", "f1", "g1"] : ["b8", "c8", "f8", "g8"]) as Square[];
  const undeveloped = home.filter((sq) => {
    const p = after.get(sq);
    return p && p.color === me && (p.type === "n" || p.type === "b");
  });
  if (move.piece === "q" && undeveloped.length >= 3) {
    facts.push(
      `You moved your queen early, while ${undeveloped.length} of your knights and bishops are still on their starting squares. An early queen can be chased around by the opponent's pieces, which costs you time.`,
    );
  }
  if (move.piece !== "p" && move.piece !== "k" && !move.from.endsWith(backRank) && !move.captured && undeveloped.length >= 2 && !after.inCheck()) {
    facts.push(
      `You moved your ${PIECE_NAME[move.piece]} a second time while ${undeveloped.length} of your knights and bishops are still undeveloped.`,
    );
  }
  const rights = after.getCastlingRights(me);
  const kingHome = me === "w" ? "e1" : "e8";
  if (pre.moveNumber() >= 8 && (rights.k || rights.q) && after.get(kingHome as Square)?.type === "k") {
    facts.push("You have not castled yet. Castling early usually keeps your king safer.");
  }
  return facts;
}

export interface MoveFactsInput {
  fenBefore: string;
  moveUci: string;
  /** Engine's best move before the player moved (UCI) and its line. */
  bestMoveUci: string | null;
  bestLine: string[];
  /** Engine's line after the played move (starts with the opponent's best reply). */
  replyLine: string[];
  /** Mate scores, already from the player's point of view. */
  bestMate?: number;
  afterMate?: number;
}

export interface MoveFacts {
  san: string;
  facts: string[];
  bestMoveSan: string | null;
  bestLineSan: string;
  replyLineSan: string;
  hangingAfter: HangingPiece[];
}

export function buildMoveFacts(input: MoveFactsInput): MoveFacts {
  const before = new Chess(input.fenBefore);
  const me = before.turn();
  const them = other(me);
  const facts: string[] = [];

  const move = before.move(uciToMove(input.moveUci));
  const after = before; // `before` now holds the position after the move
  const pre = new Chess(input.fenBefore);

  facts.push(describeMove(move, "You"));

  // Game-ending moves.
  if (after.isCheckmate()) facts.push("This move is checkmate. You won the game.");
  else if (after.isStalemate()) facts.push("This move stalemates your opponent, so the game is a draw.");
  else if (after.inCheck()) facts.push("This move gives check.");

  // Material right after the move.
  const balance = materialBalance(after, me);
  facts.push(
    balance === 0
      ? "Counting material (pawn 1, knight/bishop 3, rook 5, queen 9), it is level."
      : `Counting material (pawn 1, knight/bishop 3, rook 5, queen 9), you are ${balance > 0 ? "ahead" : "behind"} by ${Math.abs(balance)}.`,
  );

  // Pieces left hanging after the move.
  const hangingBefore = new Set(hangingPieces(pre, me).map((h) => h.square));
  const hangingAfter = hangingPieces(after, me);
  for (const h of hangingAfter) {
    const isMoved = h.square === move.to;
    const by = h.attackers.map((a) => describePiece(a.type, a.square)).join(" and ");
    const already = hangingBefore.has(h.square) && !isMoved ? " This was already true before your move." : "";
    facts.push(
      `${isMoved ? "The piece you just moved, your " : "Your "}${describePiece(h.type, h.square)} is ${h.reason} and can be taken: it is attacked by the opponent's ${by}${h.defended ? "" : " and nothing defends it"}.${already}`,
    );
  }

  // Pieces that were defended before and are not any more.
  for (const row of pre.board()) {
    for (const p of row) {
      if (!p || p.color !== me || p.type === "k" || p.square === move.from) continue;
      const wasDefended = pre.attackers(p.square, me).length > 0;
      const nowDefended = after.attackers(p.square, me).length > 0;
      const nowAttacked = after.attackers(p.square, them).length > 0;
      const backRank = me === "w" ? "1" : "8";
      if (wasDefended && !nowDefended && !nowAttacked && p.type !== "p" && !p.square.endsWith(backRank)) {
        facts.push(`Your move left your ${describePiece(p.type, p.square)} undefended (it was defended before).`);
      }
    }
  }

  // Missed captures: an opponent piece was free to take and the engine wanted to take it.
  if (input.bestMoveUci && input.bestMoveUci !== input.moveUci) {
    const bestTo = input.bestMoveUci.slice(2, 4) as Square;
    const missed = hangingPieces(pre, them).find((h) => h.square === bestTo);
    if (missed) {
      facts.push(
        `Before your move, the opponent's ${describePiece(missed.type, missed.square)} was ${missed.reason}, and the engine's best move captures it. You did not take it.`,
      );
    }
  }

  // What the move does.
  if (!after.isCheckmate()) {
    const notes = moveNotes(after, move).filter((n) => !n.startsWith("captures") && n !== "gives check");
    if (notes.length) facts.push(`Your move ${joinList(notes)}.`);
    const theirHanging = hangingPieces(after, them).filter((h) => h.attackers.some((a) => a.square === move.to));
    for (const h of theirHanging) {
      facts.push(`The opponent's ${describePiece(h.type, h.square)} is now ${h.reason} and your ${PIECE_NAME[move.piece]} can take it.`);
    }
  }
  facts.push(...openingFacts(pre, after, move));

  // King safety basics.
  if (move.piece === "k" && !move.isKingsideCastle() && !move.isQueensideCastle()) {
    const rights = pre.getCastlingRights(me);
    if (rights.k || rights.q) facts.push("Moving your king (without castling) gave up your right to castle.");
  }

  // Opponent's best reply according to the engine.
  const fenAfter = after.fen();
  const replyLineSan = lineToSan(fenAfter, input.replyLine);
  if (!after.isGameOver() && input.replyLine.length) {
    const reply = candidateFacts(fenAfter, input.replyLine[0]);
    if (reply) {
      const notes = reply.notes.length ? `, which ${joinList(reply.notes)}` : "";
      facts.push(`The engine's best reply for your opponent is ${reply.san}${notes}.`);
    }
    const m = materialAfterLine(fenAfter, input.replyLine, me);
    if (m.end !== m.start) {
      facts.push(
        `If both sides follow the engine's line after your move (${numberLine(fenAfter, replyLineSan.slice(0, m.plies))}), ${describeMaterialChange(m.end - m.start)} compared with now.`,
      );
    }
    if (input.afterMate !== undefined && input.afterMate < 0) {
      facts.push(`After your move, your opponent has a forced checkmate in ${-input.afterMate}.`);
    }
  }

  // The engine's preferred move, if different.
  let bestMoveSan: string | null = null;
  const bestLineSan = lineToSan(input.fenBefore, input.bestLine);
  if (input.bestMoveUci) {
    const best = candidateFacts(input.fenBefore, input.bestMoveUci);
    bestMoveSan = best?.san ?? null;
    if (best && input.bestMoveUci !== input.moveUci) {
      const notes = best.notes.length ? `, which ${joinList(best.notes)}` : "";
      facts.push(`The engine's best move here was ${best.san}${notes}.`);
      const m = materialAfterLine(input.fenBefore, input.bestLine, me);
      if (m.end !== m.start) {
        facts.push(
          `In the engine's line starting with ${best.san} (${numberLine(input.fenBefore, bestLineSan.slice(0, m.plies))}), ${describeMaterialChange(m.end - m.start)}.`,
        );
      }
      if (input.bestMate !== undefined && input.bestMate > 0) {
        facts.push(`You had a forced checkmate in ${input.bestMate} starting with ${best.san}.`);
      }
    } else if (best) {
      facts.push("This is the move the engine likes best.");
    }
  }

  return {
    san: move.san,
    facts,
    bestMoveSan,
    bestLineSan: numberLine(input.fenBefore, bestLineSan),
    replyLineSan: numberLine(fenAfter, replyLineSan),
    hangingAfter,
  };
}
