// Daily puzzles: legal solutions, mates end in mate, and the date/streak rules.
import { beforeEach, describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { DAILY } from "../src/learn/dailyPuzzles";
import { addDays, bestStreak, currentStreak, dateKey, puzzleFor, puzzleNumber, updateDay, loadDays, type Days } from "../src/learn/daily";
import { alternatives, isAccepted, moveToUci, playUci } from "../src/learn/puzzle";

describe("daily puzzle pool", () => {
  it("has unique ids", () => {
    expect(new Set(DAILY.map((d) => d.id)).size).toBe(DAILY.length);
  });
  for (const d of DAILY) {
    it(`${d.id} solution is legal`, () => {
      const chess = new Chess(d.fen);
      d.solution.forEach((entry, ply) => {
        const alts = alternatives(entry);
        if (ply % 2) expect(alts.length).toBe(1);
        // Each accepted first move must allow the rest of the line (alternatives may differ later).
        const probe = new Chess(chess.fen());
        const m = (ply === 0 ? alts : alts.slice(0, 1)).map((a) => playUci(new Chess(chess.fen()), a));
        expect(m.every(Boolean), `${entry} illegal at ply ${ply}`).toBe(true);
        const first = playUci(probe, alts[0])!;
        if (ply % 2 === 0) expect(isAccepted(d, ply, moveToUci(first), probe)).toBe(true);
        playUci(chess, alts[0]);
      });
      expect(d.solution.length % 2).toBe(1);
      if (d.goal === "mate") expect(chess.isCheckmate()).toBe(true);
      expect(d.nudge && d.hint && d.success).toBeTruthy();
    });
  }
  it("discovered attack accepts both knight routes to the queen", () => {
    const d = DAILY.find((x) => x.id === "d-discovered")!;
    const c = new Chess(d.fen);
    playUci(c, "e4c3");
    playUci(c, "e8d8");
    const m = playUci(c, "c3b5")!;
    expect(isAccepted(d, 2, moveToUci(m), c)).toBe(true);
  });
});

describe("dates", () => {
  it("formats local dates and steps across months and years", () => {
    expect(dateKey(new Date(2026, 11, 7, 23, 59))).toBe("2026-12-07");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("starts at puzzle 1 and gives every day a puzzle", () => {
    expect(puzzleNumber("2026-12-07")).toBe(1);
    expect(puzzleFor("2026-12-07").id).toBe(DAILY[0].id);
    expect(puzzleFor("2026-12-08").id).toBe(DAILY[1].id);
    expect(puzzleFor(addDays("2026-12-07", DAILY.length)).id).toBe(DAILY[0].id);
    expect(puzzleFor("2026-01-01")).toBeTruthy();
  });
});

describe("streaks", () => {
  const solved = (id = "x") => ({ id, solved: true, clean: false, shown: false, mistakes: 0, hints: 0 });
  it("counts days in a row, keeping yesterday's streak alive until today is played", () => {
    const days: Days = { "2026-12-05": solved(), "2026-12-06": solved() };
    expect(currentStreak(days, "2026-12-07")).toBe(2);
    days["2026-12-07"] = solved();
    expect(currentStreak(days, "2026-12-07")).toBe(3);
    expect(currentStreak(days, "2026-12-09")).toBe(0);
  });
  it("finds the best run", () => {
    const days: Days = { "2026-12-01": solved(), "2026-12-02": solved(), "2026-12-03": solved(), "2026-12-05": solved() };
    expect(bestStreak(days)).toBe(3);
  });

  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
  });
  it("never un-solves a day when it is replayed", () => {
    updateDay("2026-12-07", "a", (r) => (r.solved = true));
    updateDay("2026-12-07", "a", (r) => (r.solved = false));
    expect(loadDays()["2026-12-07"].solved).toBe(true);
  });
});
