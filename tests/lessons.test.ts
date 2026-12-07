// Checks every lesson with chess.js: positions load, solutions are legal,
// checkmate puzzles end in mate, quizzes have one right answer, drills can be finished.
import { describe, expect, it } from "vitest";
import { Chess, SQUARES } from "chess.js";
import { LESSONS, UNITS } from "../src/learn/curriculum";
import { alternatives, collectMinMoves, isAccepted, looseBoard, moveToUci, playUci } from "../src/learn/puzzle";

const squares = new Set<string>(SQUARES);

describe("curriculum", () => {
  it("has unique lesson ids", () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("lists units with lessons before the coming-soon ones", () => {
    const firstSoon = UNITS.findIndex((u) => u.comingSoon);
    expect(UNITS.slice(0, firstSoon).every((u) => u.lessons.length > 0)).toBe(true);
    expect(UNITS.slice(firstSoon).every((u) => u.comingSoon)).toBe(true);
  });
});

for (const lesson of LESSONS) {
  describe(lesson.id, () => {
    lesson.steps.forEach((step, i) => {
      const name = `step ${i + 1} (${step.type})`;
      it(`${name} has valid marks`, () => {
        for (const m of step.marks ?? []) {
          expect(squares.has(m.orig), m.orig).toBe(true);
          if (m.dest) expect(squares.has(m.dest), m.dest).toBe(true);
        }
        if (step.fen) expect(() => looseBoard(step.fen!)).not.toThrow();
      });

      if (step.type === "quiz") {
        it(`${name} has exactly one right answer`, () => {
          expect(step.options.filter((o) => o.correct).length).toBe(1);
        });
      }

      if (step.type === "collect") {
        it(`${name} can be finished`, () => {
          const n = collectMinMoves(step.fen);
          expect(n, "no way to capture everything").not.toBeNull();
          expect(n!).toBeGreaterThan(0);
        });
      }

      if (step.type === "move") {
        it(`${name} solution is legal`, () => {
          const chess = new Chess(step.fen); // strict: real positions only
          step.solution.forEach((entry, ply) => {
            const mine = ply % 2 === 0;
            const alts = alternatives(entry);
            if (!mine) expect(alts.length, "opponent replies have one move").toBe(1);
            for (const alt of alts) {
              const probe = new Chess(chess.fen());
              const m = playUci(probe, alt);
              expect(m, `${alt} is illegal at ply ${ply}`).not.toBeNull();
              if (mine) expect(isAccepted(step, ply, moveToUci(m!), probe)).toBe(true);
            }
            expect(playUci(chess, alts[0])).not.toBeNull();
          });
          expect(step.solution.length % 2, "the solution ends with your move").toBe(1);
          if (step.goal === "mate") expect(chess.isCheckmate()).toBe(true);
        });

        it(`${name} wrong-move notes are legal and not accepted`, () => {
          for (const uci of Object.keys(step.wrong ?? {})) {
            const probe = new Chess(step.fen);
            const m = playUci(probe, uci);
            expect(m, `${uci} is illegal`).not.toBeNull();
            expect(isAccepted(step, 0, uci, probe), `${uci} is also a solution`).toBe(false);
          }
        });

        if (step.lastMove) {
          it(`${name} last move lands on an occupied square`, () => {
            const c = new Chess(step.fen);
            expect(c.get(step.lastMove![1] as never), "lastMove destination is empty").toBeTruthy();
          });
        }
      }
    });
  });
}
