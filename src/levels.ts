// Opponent levels 1-8, matching the settings Lichess uses for its "Stockfish level N"
// computer opponents (fishnet): Stockfish skill level, depth cap and think time.
// Stockfish in the browser only accepts skill 0-20, so we run it at full skill with
// 4 candidate lines and apply Stockfish's own skill-based move pick ourselves, which
// also works for the negative skills Lichess uses for levels 1-3.
import { scoreToCp } from "./analysis";
import type { EngineLine } from "./engine";

export interface Level {
  skill: number;
  depth: number;
  movetimeMs: number;
  /** Rough playing strength, for the label. */
  rating: string;
  /** Chance of a completely random legal move. The browser engine never picks
   *  outside its top lines, so the lowest levels need this to make real beginner mistakes. */
  randomRate: number;
}

export const LEVELS: Level[] = [
  { skill: -9, depth: 5, movetimeMs: 50, rating: "about 800", randomRate: 0.3 },
  { skill: -5, depth: 5, movetimeMs: 100, rating: "about 1100", randomRate: 0.15 },
  { skill: -1, depth: 5, movetimeMs: 150, rating: "about 1400", randomRate: 0.05 },
  { skill: 3, depth: 5, movetimeMs: 200, rating: "about 1700", randomRate: 0 },
  { skill: 7, depth: 5, movetimeMs: 300, rating: "about 1900", randomRate: 0 },
  { skill: 11, depth: 8, movetimeMs: 400, rating: "about 2100", randomRate: 0 },
  { skill: 16, depth: 13, movetimeMs: 500, rating: "about 2400", randomRate: 0 },
  { skill: 20, depth: 22, movetimeMs: 1000, rating: "2800+", randomRate: 0 },
];

export const DEFAULT_LEVEL = 2;

/** Stockfish's internal units per centipawn (PawnValue 208 is shown as 100 cp). */
const INTERNAL_PER_CP = 2.08;

/**
 * Stockfish's Skill::pick_best: weaker skill adds a random bonus to worse moves.
 * With skill below 0 the "weakness" exceeds 128, so worse moves are even preferred.
 */
export function pickMove(lines: EngineLine[], skill: number, rand: () => number = Math.random): string | null {
  const cands = lines.filter((l) => l.pv.length);
  if (!cands.length) return null;
  if (skill >= 20 || cands.length === 1) return cands[0].pv[0];
  // Clamp big scores (mates, hanging queens) so the weak levels do not always pick the worst line.
  const score = (l: EngineLine) => Math.max(-300, Math.min(300, scoreToCp(l.score))) * INTERNAL_PER_CP;
  const top = score(cands[0]);
  const delta = Math.min(top - score(cands[cands.length - 1]), 208);
  const weakness = 120 - 2 * skill;
  let best = cands[0].pv[0];
  let max = -Infinity;
  for (const l of cands) {
    const s = score(l);
    const push = (weakness * (top - s) + delta * Math.floor(rand() * weakness)) / 128;
    if (s + push >= max) {
      max = s + push;
      best = l.pv[0];
    }
  }
  return best;
}
