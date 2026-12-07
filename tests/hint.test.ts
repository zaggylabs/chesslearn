import { describe, expect, it } from "vitest";
import { buildHint } from "../src/hint";

describe("buildHint", () => {
  it("spots mate in one", () => {
    // Scholar's mate pattern: Qxf7#
    const h = buildHint("r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4", ["h5f7"], { mate: 1 })!;
    expect(h.idea).toMatch(/checkmate right now/);
    expect(h.piece).toBe("Move your queen on h5.");
    expect(h.move).toBe("Best move: Qxf7#.");
  });

  it("spots a free piece", () => {
    // Black knight on e5 is undefended and attacked by the f3 knight.
    const h = buildHint("rnbqkb1r/pppppppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 3", ["f3e5"], { cp: 300 })!;
    expect(h.idea).toMatch(/undefended/);
    expect(h.san).toBe("Nxe5");
  });

  it("spots a fork", () => {
    // Nc7+ forks king e8 and rook a8.
    const h = buildHint("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", ["b5c7"], { cp: 500 })!;
    expect(h.idea).toMatch(/fork/);
  });

  it("warns about an attacked piece", () => {
    // White queen on d4 attacked by the c5 pawn; best is to move it.
    const h = buildHint("rnbqkbnr/pp1ppppp/8/2p5/3Q4/8/PPP1PPPP/RNB1KBNR w KQkq - 0 3", ["d4d1"], { cp: 0 })!;
    expect(h.idea).toMatch(/queen on d4 is in danger/);
  });
});
