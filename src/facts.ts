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

// ---------- Richer position facts (used to explain the chess idea, not just the score) ----------

const sideName = (c: Color, me: Color) => (c === me ? "you" : "your opponent");
const sideNameCap = (c: Color, me: Color) => (c === me ? "You" : "Your opponent");

/** Opponent pieces (pawns included) that `color` could win: undefended, attacked by a cheaper piece, or attacked more times than defended. */
export function winnableTargets(chess: Chess, color: Color, onlyFrom?: Square) {
  const out: { square: Square; type: PieceSymbol; why: string }[] = [];
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color === color || p.type === "k") continue;
      const attackers = chess.attackers(p.square, color);
      if (!attackers.length || (onlyFrom && !attackers.includes(onlyFrom))) continue;
      const defenders = chess.attackers(p.square, other(color));
      const cheapest = Math.min(...attackers.map((sq) => PIECE_VALUE[chess.get(sq)!.type] || 100));
      let why = "";
      if (!defenders.length) why = "undefended";
      else if (cheapest < PIECE_VALUE[p.type]) why = "attacked by a cheaper piece";
      else if (attackers.length > defenders.length) why = `attacked ${attackers.length} times but defended only ${defenders.length === 1 ? "once" : `${defenders.length} times`}`;
      if (why) out.push({ square: p.square, type: p.type, why });
    }
  }
  return out;
}

/** Threats made by the piece that just moved to `to` (what it attacks that could be won, or check). */
function threatNote(after: Chess, to: Square): string | null {
  const piece = after.get(to);
  if (!piece) return null;
  const targets = winnableTargets(after, piece.color, to).filter((t) => {
    // A target only counts if the moving piece itself can take it without just losing out.
    const defended = after.attackers(t.square, other(piece.color)).length > 0;
    return !defended || PIECE_VALUE[t.type] >= PIECE_VALUE[piece.type] || t.why.startsWith("attacked ") ;
  });
  const parts = targets.map((t) => `the ${describePiece(t.type, t.square)} (${t.why})`);
  if (after.inCheck()) parts.unshift("the king (check)");
  if (!parts.length) return null;
  const name = PIECE_NAME[piece.type];
  if (parts.length >= 2) return `the ${name} on ${to} makes a double attack: it hits ${joinList(parts)}. The other side cannot save everything at once.`;
  return `the ${name} on ${to} attacks ${parts[0]}.`;
}

/** Play `first` then the line until the captures stop. Returns the capture sequence and the quiet position. */
function settle(fen: string, line: string[], horizon = 8) {
  // Follow the line for a few moves (so slow-motion wins like a double attack
  // are counted), then keep going while captures continue, and stop at the
  // last capture so the shown line stays short.
  const chess = new Chess(fen);
  const played: Move[] = [];
  for (const uci of line.slice(0, horizon + 4)) {
    let m: Move;
    try {
      m = chess.move(uciToMove(uci));
    } catch {
      break;
    }
    played.push(m);
    if (played.length >= horizon && !m.captured && !chess.inCheck()) break;
  }
  let lastCapture = -1;
  played.forEach((m, i) => {
    if (m.captured) lastCapture = i;
  });
  const keep = Math.max(lastCapture + 1, Math.min(2, played.length));
  const end = new Chess(fen);
  for (const m of played.slice(0, keep)) end.move(m.san);
  return { chess: end, played: played.slice(0, keep) };
}

function pawnFiles(chess: Chess, color: Color): Map<string, Square[]> {
  const files = new Map<string, Square[]>();
  for (const row of chess.board()) for (const p of row) {
    if (p && p.type === "p" && p.color === color) files.set(p.square[0], [...(files.get(p.square[0]) ?? []), p.square]);
  }
  return files;
}

function pawnWeaknesses(chess: Chess, color: Color) {
  const files = pawnFiles(chess, color);
  const doubled = [...files.entries()].filter(([, sq]) => sq.length > 1).map(([f, sq]) => ({ file: f, squares: sq }));
  const isolated: Square[] = [];
  for (const [f, sq] of files) {
    const left = String.fromCharCode(f.charCodeAt(0) - 1);
    const right = String.fromCharCode(f.charCodeAt(0) + 1);
    if (!files.has(left) && !files.has(right)) isolated.push(...sq);
  }
  return { doubled, isolated };
}

function bishops(chess: Chess, color: Color) {
  let n = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.type === "b" && p.color === color) n++;
  return n;
}

/** How a capture sequence went, in words: "Bxc6 dxc6: you gave your bishop for their knight". */
function exchangeFact(fenBefore: string, seq: Move[], me: Color): string | null {
  const caps = [];
  for (const m of seq) {
    if (!m.captured) break;
    caps.push(m);
  }
  if (caps.length < 1) return null;
  const gave: PieceSymbol[] = [];
  const got: PieceSymbol[] = [];
  for (const m of caps) (m.color === me ? got : gave).push(m.captured!);
  const pts = (l: PieceSymbol[]) => l.reduce((a, t) => a + PIECE_VALUE[t], 0);
  const name = (l: PieceSymbol[]) => (l.length ? joinList(l.map((t) => `a ${PIECE_NAME[t]}`)) : "nothing");
  const diff = pts(got) - pts(gave);
  const line = numberLine(fenBefore, caps.map((m) => m.san));
  const verdict = diff === 0 ? "an even trade" : diff > 0 ? `you win ${diff} point${diff === 1 ? "" : "s"} of material` : `you lose ${-diff} point${diff === -1 ? "" : "s"} of material`;
  if (caps.length === 1 && caps[0].color === me) return null; // a plain capture; covered elsewhere
  return `The captures go ${line}: you win ${name(got)} and lose ${name(gave)}, so ${verdict} (pawn 1, knight/bishop 3, rook 5, queen 9).`;
}

/** Facts about what changed once the expected exchanges are over: material, pawn structure, bishops. */
function settledFacts(fenBefore: string, line: string[], me: Color, who: "your move" | "the engine's move"): string[] {
  const facts: string[] = [];
  const pre = new Chess(fenBefore);
  const { chess: end, played } = settle(fenBefore, line);
  if (!played.length) return facts;
  const them = other(me);
  const ex = exchangeFact(fenBefore, played, me);
  if (ex) facts.push(ex);

  const delta = materialBalance(end, me) - materialBalance(pre, me);
  const bal = materialBalance(end, me);
  // For a suggested move only mention material it wins: a pawn "lost" mid-line is usually won back later.
  if (who === "the engine's move" && delta <= 0) return facts.filter((f) => !f.startsWith("The captures go") || delta === 0);
  const shown = numberLine(fenBefore, played.map((m) => m.san));
  if (delta !== 0 || played.some((m) => m.captured)) {
    facts.push(
      `Once the expected exchanges are over (${shown}), ${who === "your move" ? "your move has" : "that line has"} ${delta === 0 ? "kept material level with before" : delta > 0 ? `won ${delta} point${delta === 1 ? "" : "s"}` : `lost ${-delta} point${delta === -1 ? "" : "s"}`}; material is then ${bal === 0 ? "level" : bal > 0 ? `${bal} in your favour` : `${-bal} in your opponent's favour`}.`,
    );
  }

  for (const c of [them, me] as Color[]) {
    const was = pawnWeaknesses(pre, c);
    const now = pawnWeaknesses(end, c);
    for (const d of now.doubled) {
      if (!was.doubled.some((w) => w.file === d.file)) {
        facts.push(`After that, ${sideName(c, me)} ${c === me ? "have" : "has"} doubled pawns on the ${d.file}-file (${d.squares.join(" and ")}): two pawns on one file cannot protect each other and are easier to attack.`);
      }
    }
    const newIso = now.isolated.filter((sq) => !was.isolated.includes(sq));
    if (newIso.length) facts.push(`After that, ${sideName(c, me)} ${c === me ? "have" : "has"} an isolated pawn on ${joinList(newIso)} (no friendly pawn on the next files to protect it).`);
  }
  for (const c of [me, them] as Color[]) {
    if (bishops(pre, c) === 2 && bishops(end, c) < 2 && bishops(end, other(c)) === 2) {
      facts.push(`${sideNameCap(c, me)} gave up a bishop, so ${sideName(other(c), me)} now ${c === me ? "has" : "have"} the two bishops (the "bishop pair"), which is a small long-term plus in open positions.`);
    }
  }
  return facts;
}

/** Development and king safety snapshot, for the opening and early middlegame. */
function developmentFact(after: Chess, me: Color): string | null {
  if (after.moveNumber() > 15) return null;
  const count = (c: Color) => {
    const home: Square[] = (c === "w" ? ["b1", "c1", "f1", "g1"] : ["b8", "c8", "f8", "g8"]) as Square[];
    return home.filter((sq) => {
      const p = after.get(sq);
      return !(p && p.color === c && (p.type === "n" || p.type === "b"));
    }).length;
  };
  const castled = (c: Color) => {
    const r = after.getCastlingRights(c);
    const kingHome = c === "w" ? "e1" : "e8";
    if (after.get(kingHome as Square)?.type === "k") return r.k || r.q ? "has not castled yet" : "has lost the right to castle";
    const k = after.board().flat().find((p) => p && p.type === "k" && p.color === c);
    return k && ["g1", "c1", "g8", "c8", "b1", "b8", "h1", "h8"].includes(k.square) ? "has castled" : "has moved the king";
  };
  const them = other(me);
  return `Development: you have ${count(me)} of 4 knights and bishops off the back rank and your king ${castled(me)}; your opponent has ${count(them)} of 4 out and their king ${castled(them)}.`;
}

/** Your own next moves in a line (every other move, starting at index `from`). */
function planFrom(fen: string, line: string[], from: number, n = 2): string | null {
  const san = lineToSan(fen, line, from + n * 2);
  const mine = san.filter((_, i) => i >= from && (i - from) % 2 === 0).slice(0, n);
  return mine.length ? mine.join(", then ") : null;
}

export function buildMoveFacts(input: MoveFactsInput): MoveFacts {
  const before = new Chess(input.fenBefore);
  const me = before.turn();
  const them = other(me);
  const facts: string[] = [];

  const move = before.move(uciToMove(input.moveUci));
  const after = before; // `before` now holds the position after the move
  const pre = new Chess(input.fenBefore);
  const fenAfter = after.fen();
  const playedBest = input.bestMoveUci === input.moveUci;

  facts.push(describeMove(move, "You"));

  // Game-ending moves.
  if (after.isCheckmate()) facts.push("This move is checkmate. You won the game.");
  else if (after.isStalemate()) facts.push("This move stalemates your opponent, so the game is a draw.");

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

  // What the move does: development, center, threats.
  if (!after.isCheckmate()) {
    const notes = moveNotes(after, move).filter((n) => !n.startsWith("captures") && !n.startsWith("forks") && !n.startsWith("attacks"));
    if (notes.length) facts.push(`Your move ${joinList(notes)}.`);
    const threat = threatNote(after, move.to);
    if (threat) facts.push(`After your move, ${threat}`);
  }
  facts.push(...openingFacts(pre, after, move));

  // King safety basics.
  if (move.piece === "k" && !move.isKingsideCastle() && !move.isQueensideCastle()) {
    const rights = pre.getCastlingRights(me);
    if (rights.k || rights.q) facts.push("Moving your king (without castling) gave up your right to castle.");
  }

  // What happens next: the opponent's most likely reply and its threats.
  const replyLineSan = lineToSan(fenAfter, input.replyLine);
  if (!after.isGameOver() && input.replyLine.length) {
    const replyPos = new Chess(fenAfter);
    let reply: Move | null = null;
    try {
      reply = replyPos.move(uciToMove(input.replyLine[0]));
    } catch {
      reply = null;
    }
    if (reply) {
      const took = reply.captured ? `, taking your ${describePiece(reply.captured, reply.to)}` : "";
      const t = threatNote(replyPos, reply.to);
      facts.push(`Your opponent's strongest reply is ${reply.san}${took}.${t ? ` After it, ${t}` : ""}`);
    }
    // Settle the exchanges that start with your move.
    facts.push(...settledFacts(input.fenBefore, [input.moveUci, ...input.replyLine], me, "your move"));
    if (input.afterMate !== undefined && input.afterMate < 0) {
      facts.push(`After your move, your opponent has a forced checkmate in ${-input.afterMate}.`);
    }
  }

  // The better move, if different, and why it works.
  let bestMoveSan: string | null = null;
  const bestLineSan = lineToSan(input.fenBefore, input.bestLine);
  if (input.bestMoveUci) {
    const bestPos = new Chess(input.fenBefore);
    let best: Move | null = null;
    try {
      best = bestPos.move(uciToMove(input.bestMoveUci));
    } catch {
      best = null;
    }
    bestMoveSan = best?.san ?? null;
    if (best && !playedBest) {
      const missed = best.captured ? hangingPieces(pre, them).find((h) => h.square === best!.to) : undefined;
      const bits = moveNotes(bestPos, best).filter((n) => !n.startsWith("forks") && !n.startsWith("attacks"));
      const t = threatNote(bestPos, best.to);
      facts.push(
        `A stronger move was ${best.san}${bits.length ? `, which ${joinList(bits)}` : ""}.${t ? ` After ${best.san}, ${t}` : ""}`,
      );
      if (missed) {
        facts.push(`Before your move, the opponent's ${describePiece(missed.type, missed.square)} was ${missed.reason}, and ${best.san} takes it. You did not take it.`);
      }
      facts.push(...settledFacts(input.fenBefore, input.bestLine, me, "the engine's move").map((f) => `With ${best!.san}: ${f}`));
      if (input.bestMate !== undefined && input.bestMate > 0) {
        facts.push(`You had a forced checkmate in ${input.bestMate} starting with ${best.san}.`);
      }
      const plan = planFrom(input.fenBefore, input.bestLine, 2);
      if (plan) facts.push(`In that line your follow-up moves would be ${plan}.`);
    }
  }

  // A plan from here, and the development picture.
  if (!after.isGameOver()) {
    const plan = planFrom(fenAfter, input.replyLine, 1);
    if (plan) facts.push(`Good next moves for you from here (after the expected reply): ${plan}.`);
    const dev = developmentFact(after, me);
    if (dev) facts.push(dev);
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
