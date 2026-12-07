// Daily puzzle: which puzzle belongs to which day, and the streak, saved in this browser only.
// Kept free of DOM code so tests can use it.
import { DAILY, type DailyPuzzle } from "./dailyPuzzles";

const KEY = "chesslearn.daily.v1";
/** The first day of the daily puzzle; it gets puzzle #1. */
const FIRST_DAY = "2026-12-07";

export interface DayRecord {
  id: string;
  /** Played to the end by the player (hints allowed). This is what keeps the streak. */
  solved: boolean;
  /** Solved with no wrong move and no hint. */
  clean: boolean;
  /** The player pressed "Show answer" at some point that day. */
  shown: boolean;
  mistakes: number;
  hints: number;
}

export type Days = Record<string, DayRecord>;

/** Local calendar date as YYYY-MM-DD, so the puzzle changes at the player's own midnight. */
export function dateKey(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function addDays(key: string, n: number): string {
  const d = new Date((dayNumber(key) + n) * 86_400_000);
  return dateKey(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Puzzle number (1, 2, 3, ...) for a day. */
export function puzzleNumber(key: string): number {
  return dayNumber(key) - dayNumber(FIRST_DAY) + 1;
}

/** The same puzzle for everyone on the same date; the pool repeats once it runs out. */
export function puzzleFor(key: string): DailyPuzzle {
  const n = DAILY.length;
  const i = (((puzzleNumber(key) - 1) % n) + n) % n;
  return DAILY[i];
}

/**
 * Days in a row with the puzzle solved, ending today, or yesterday if today's isn't done yet
 * (so the streak doesn't look lost in the morning before you've played).
 */
export function currentStreak(days: Days, today: string): number {
  let day = days[today]?.solved ? today : addDays(today, -1);
  let n = 0;
  while (days[day]?.solved) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function bestStreak(days: Days): number {
  const solved = Object.keys(days)
    .filter((k) => days[k].solved)
    .sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const k of solved) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function loadDays(): Days {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    return s.days ?? {};
  } catch {
    return {};
  }
}

function saveDays(days: Days) {
  localStorage.setItem(KEY, JSON.stringify({ days }));
}

function blank(id: string): DayRecord {
  return { id, solved: false, clean: false, shown: false, mistakes: 0, hints: 0 };
}

/** Update today's record. A solved day stays solved, so replaying it can't undo the streak. */
export function updateDay(key: string, id: string, change: (r: DayRecord) => void): DayRecord {
  const days = loadDays();
  const rec = days[key] && days[key].id === id ? days[key] : blank(id);
  const wasSolved = rec.solved;
  const wasClean = rec.clean;
  change(rec);
  rec.solved ||= wasSolved;
  rec.clean ||= wasClean;
  days[key] = rec;
  saveDays(days);
  return rec;
}

/** Time until the player's next local midnight, as "5h 12m". */
export function untilTomorrow(now = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
