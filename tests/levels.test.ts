import { describe, expect, it } from "vitest";
import { LEVELS, pickMove } from "../src/levels";
import type { EngineLine } from "../src/engine";

const line = (cp: number, move: string, multipv: number): EngineLine => ({ multipv, depth: 5, score: { cp }, pv: [move] });
const lines = [line(50, "a", 1), line(20, "b", 2), line(-40, "c", 3), line(-120, "d", 4)];

describe("opponent levels", () => {
  it("has 8 Lichess-style levels", () => {
    expect(LEVELS).toHaveLength(8);
    expect(LEVELS[0]).toMatchObject({ skill: -9, depth: 5, movetimeMs: 50 });
    expect(LEVELS[7]).toMatchObject({ skill: 20, depth: 22, movetimeMs: 1000 });
  });

  it("level 8 always plays the best move", () => {
    expect(pickMove(lines, 20)).toBe("a");
  });

  it("weak levels often play worse moves, strong levels rarely", () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const count = (skill: number) => Array.from({ length: 2000 }, () => pickMove(lines, skill, rand)).filter((m) => m !== "a").length;
    const weak = count(-9);
    const strong = count(16);
    expect(weak).toBeGreaterThan(1000);
    expect(strong).toBeLessThan(weak);
    expect(count(20)).toBe(0);
  });

  it("does not let a mate score swamp the pick", () => {
    const mated: EngineLine[] = [line(30, "a", 1), { multipv: 2, depth: 5, score: { mate: -1 }, pv: ["z"] }];
    const picks = Array.from({ length: 500 }, () => pickMove(mated, -9));
    expect(picks.filter((m) => m === "z").length).toBeLessThan(500);
  });
});
