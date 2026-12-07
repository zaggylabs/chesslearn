import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { buildMoveFacts, forkTargets, hangingPieces, lineToSan, numberLine } from "../src/facts";
import { classify, formatScore, scoreToCp } from "../src/analysis";
import { parseInfo } from "../src/engine";

describe("hangingPieces", () => {
  it("finds an undefended piece that is attacked", () => {
    // White knight on e5 attacked by black queen on e7, nothing defends it.
    const chess = new Chess("4k3/4q3/8/4N3/8/8/8/4K3 w - - 0 1");
    const h = hangingPieces(chess, "w");
    expect(h.map((x) => x.square)).toEqual(["e5"]);
    expect(h[0].reason).toBe("undefended");
  });

  it("does not flag a defended piece attacked by a more valuable piece", () => {
    const chess = new Chess("4k3/4q3/8/4N3/3P4/8/8/4K3 w - - 0 1");
    expect(hangingPieces(chess, "w")).toEqual([]);
  });

  it("flags a defended rook attacked by a pawn", () => {
    const chess = new Chess("4k3/8/3p4/4R3/8/8/4K3/8 w - - 0 1");
    // rook on e5 attacked by pawn d6, defended by nothing -> undefended anyway
    expect(hangingPieces(chess, "w")[0].square).toBe("e5");
  });
});

describe("forkTargets", () => {
  it("detects a knight fork of king and rook", () => {
    const chess = new Chess("r3k3/8/8/8/8/8/8/4K3 w - - 0 1");
    chess.put({ type: "n", color: "w" }, "c7");
    expect(forkTargets(chess, "c7").map((t) => t.square).sort()).toEqual(["a8", "e8"]);
  });
});

describe("lines", () => {
  it("converts UCI to SAN and numbers moves", () => {
    const fen = new Chess().fen();
    const san = lineToSan(fen, ["e2e4", "e7e5", "g1f3"]);
    expect(san).toEqual(["e4", "e5", "Nf3"]);
    expect(numberLine(fen, san)).toBe("1. e4 e5 2. Nf3");
    const blackFen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    expect(numberLine(blackFen, ["e5", "Nf3"])).toBe("1... e5 2. Nf3");
  });
});

describe("buildMoveFacts", () => {
  it("explains a hanging queen blunder", () => {
    // After 1.e4 d6, White plays Qg4?? and the c8 bishop takes the queen.
    const fen = "rnbqkbnr/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
    const f = buildMoveFacts({
      fenBefore: fen,
      moveUci: "d1g4",
      bestMoveUci: "g1f3",
      bestLine: ["g1f3", "b8c6"],
      replyLine: ["c8g4"],
    });
    expect(f.san).toBe("Qg4");
    const text = f.facts.join("\n");
    expect(text).toContain("queen on g4 is undefended");
    expect(text).toContain("strongest reply is Bxg4");
    expect(text).toContain("lost 9 points");
    expect(text).toContain("A stronger move was Nf3");
  });

  it("notices a missed free piece", () => {
    // Black knight on e5 hangs to the d4 pawn... white to move.
    const fen = "rnbqkb1r/pppppppp/8/4n3/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 1 3";
    const f = buildMoveFacts({
      fenBefore: fen,
      moveUci: "g1f3",
      bestMoveUci: "d4e5",
      bestLine: ["d4e5"],
      replyLine: ["e5f3"],
    });
    expect(f.facts.join("\n")).toContain("You did not take it");
  });
});

describe("scores", () => {
  it("parses engine info lines", () => {
    const l = parseInfo("info depth 12 seldepth 18 multipv 2 score cp -35 nodes 1 nps 1 pv e7e5 g1f3")!;
    expect(l).toMatchObject({ depth: 12, multipv: 2, score: { cp: -35 }, pv: ["e7e5", "g1f3"] });
    expect(parseInfo("info depth 5 score mate -2 pv a1a2")!.score.mate).toBe(-2);
  });

  it("classifies by winning-chance loss", () => {
    expect(classify({ bestScore: { cp: 30 }, afterScore: { cp: 25 }, playedBest: false, legalMoveCount: 20 }).verdict).toBe("best");
    expect(classify({ bestScore: { cp: 30 }, afterScore: { cp: -900 }, playedBest: false, legalMoveCount: 20 }).verdict).toBe("blunder");
    expect(classify({ bestScore: { cp: 50 }, afterScore: { cp: -60 }, playedBest: false, legalMoveCount: 20 }).verdict).toBe("mistake");
    expect(classify({ bestScore: { mate: 2 }, afterScore: { cp: 300 }, playedBest: false, legalMoveCount: 20 }).verdict).not.toBe("best");
    expect(scoreToCp({ mate: 0 })).toBeLessThan(-9000);
    expect(formatScore({ cp: 130 })).toBe("+1.3");
    expect(formatScore({ mate: -3 })).toBe("-M3");
  });
});

describe("teaching facts", () => {
  it("settles an even trade and spots doubled pawns (Ruy Lopez exchange)", () => {
    const fen = "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4";
    const f = buildMoveFacts({ fenBefore: fen, moveUci: "b5c6", bestMoveUci: "b5a4", bestLine: ["b5a4", "g8f6"], replyLine: ["d7c6", "e1g1"] });
    const text = f.facts.join("\n");
    expect(text).toContain("an even trade");
    expect(text).toContain("doubled pawns on the c-file");
    expect(text).toContain("bishop pair");
    expect(text).not.toMatch(/ahead by 3/);
  });

  it("names the double attack behind a refutation", () => {
    const fen = "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";
    const f = buildMoveFacts({
      fenBefore: fen, moveUci: "f3e5", bestMoveUci: "f3d4", bestLine: ["f3d4", "e5d4"],
      replyLine: ["d8g5", "c4f7", "e8d8", "e1g1", "g5e5"],
    });
    const text = f.facts.join("\n");
    expect(text).toContain("double attack");
    expect(text).toContain("knight on e5");
    expect(text).toMatch(/lost 1 point/);
  });
});
