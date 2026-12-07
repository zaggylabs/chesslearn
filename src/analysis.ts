// Turning engine scores into a verdict for the move.
import type { Score } from "./engine";

export type Verdict = "best" | "good" | "inaccuracy" | "mistake" | "blunder" | "only move";

const MATE_CP = 10000;

/** Convert an engine score to centipawns (mate scores become very large numbers). */
export function scoreToCp(score: Score): number {
  if (score.mate !== undefined) {
    if (score.mate > 0) return MATE_CP - score.mate;
    return -MATE_CP - score.mate; // mate 0 or negative: the side to move is getting mated
  }
  return score.cp ?? 0;
}

/** Flip a score to the other side's point of view. */
export function flip(score: Score): Score {
  return {
    cp: score.cp !== undefined ? -score.cp : undefined,
    mate: score.mate !== undefined ? -score.mate : undefined,
  };
}

/** Lichess-style winning chance (0 to 100) for a centipawn evaluation. */
export function winPct(cp: number): number {
  const clamped = Math.max(-MATE_CP, Math.min(MATE_CP, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/**
 * Classify a move from the mover's point of view.
 * The rating is based on how much winning chance the move gave away
 * compared with the engine's best move.
 */
export function classify(opts: {
  bestScore: Score; // engine's best line before the move, mover's view
  afterScore: Score; // position after the move, mover's view
  playedBest: boolean;
  legalMoveCount: number;
}): { verdict: Verdict; winPctLoss: number } {
  const before = winPct(scoreToCp(opts.bestScore));
  const after = winPct(scoreToCp(opts.afterScore));
  const loss = Math.max(0, before - after);
  if (opts.legalMoveCount === 1) return { verdict: "only move", winPctLoss: loss };
  if (opts.playedBest || loss <= 1) return { verdict: "best", winPctLoss: loss };
  if (loss <= 5) return { verdict: "good", winPctLoss: loss };
  if (loss <= 10) return { verdict: "inaccuracy", winPctLoss: loss };
  if (loss <= 20) return { verdict: "mistake", winPctLoss: loss };
  return { verdict: "blunder", winPctLoss: loss };
}

/** Human-readable score from White's point of view, e.g. "+1.3" or "M3". */
export function formatScore(score: Score): string {
  if (score.mate !== undefined) {
    if (score.mate === 0) return "#";
    return `${score.mate > 0 ? "" : "-"}M${Math.abs(score.mate)}`;
  }
  const pawns = (score.cp ?? 0) / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

/** Plain-English description of who is better, from the player's point of view. */
export function describeScore(score: Score): string {
  if (score.mate !== undefined) {
    if (score.mate > 0) return `you have a forced checkmate in ${score.mate}`;
    if (score.mate < 0) return `your opponent has a forced checkmate in ${-score.mate}`;
    return "checkmate";
  }
  const cp = score.cp ?? 0;
  const pawns = Math.abs(cp / 100).toFixed(1);
  if (Math.abs(cp) < 40) return "the position is about equal";
  if (cp > 0) return `you are better by about ${pawns} pawns`;
  return `your opponent is better by about ${pawns} pawns`;
}
