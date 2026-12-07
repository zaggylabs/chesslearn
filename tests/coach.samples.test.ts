// Prints the coach's input (facts + prompt message) for a few real positions.
// Run: SAMPLES=1 npx vitest run tests/coach.samples.test.ts
import { spawn } from "node:child_process";
import { describe, it } from "vitest";
import { Chess } from "chess.js";
import { buildMoveFacts, lineToSan } from "../src/facts";
import { classify, describeScore, flip } from "../src/analysis";
import type { Score } from "../src/engine";
import { buildUserMessage, parseReport } from "../worker/src/prompt";

const run = process.env.SAMPLES ? describe : describe.skip;

interface Line { score: Score; pv: string[] }
function analyse(fen: string, multi = 3, depth = 16): Promise<Line[]> {
  return new Promise((resolve) => {
    const p = spawn("node", ["node_modules/stockfish/bin/stockfish-19-lite-single.js"]);
    const lines = new Map<number, Line>();
    let buf = "";
    p.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const l = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const m = l.match(/ depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)$/);
        if (m && Number(m[1]) === depth) {
          lines.set(Number(m[2]), { score: m[3] === "cp" ? { cp: Number(m[4]) } : { mate: Number(m[4]) }, pv: m[5].split(" ") });
        }
        if (l.startsWith("bestmove")) {
          p.kill();
          resolve([...lines.keys()].sort().map((k) => lines.get(k)!));
        }
      }
    });
    p.stdin.write(`uci\nsetoption name MultiPV value ${multi}\nposition fen ${fen}\ngo depth ${depth}\n`);
  });
}

export const SAMPLES: { name: string; moves: string; play: string }[] = [
  { name: "Exchange on c6 (Ruy Lopez)", moves: "e4 e5 Nf3 Nc6 Bb5 a6", play: "Bxc6" },
  { name: "Greedy pawn grab into a trap", moves: "e4 e5 Nf3 Nc6 Bc4 Nd4", play: "Nxe5" },
  { name: "Missing a double attack", moves: "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6", play: "O-O" },
  { name: "Early queen", moves: "e4 e5", play: "Qh5" },
  { name: "Quiet developing move", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6", play: "d3" },
  { name: "Hanging a piece", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7", play: "Ng5" },
];

run("coach samples", () => {
  for (const s of SAMPLES) {
    it(s.name, async () => {
      const g = new Chess();
      for (const m of s.moves.split(" ").filter(Boolean)) g.move(m);
      const fenBefore = g.fen();
      const me = g.turn();
      const legal = g.moves().length;
      const moveNumber = g.moveNumber();
      const recent = g.history().join(" ");
      const before = await analyse(fenBefore);
      const mv = g.move(s.play);
      const uci = mv.from + mv.to + (mv.promotion ?? "");
      const fenAfter = g.fen();
      const after = g.isGameOver() ? [] : await analyse(fenAfter, 1);
      const bestScore = before[0].score;
      const afterScore = after[0] ? flip(after[0].score) : { cp: 0 };
      const { verdict, winPctLoss } = classify({ bestScore, afterScore, playedBest: uci === before[0].pv[0], legalMoveCount: legal });
      const facts = buildMoveFacts({
        fenBefore, moveUci: uci, bestMoveUci: before[0].pv[0], bestLine: before[0].pv, replyLine: after[0]?.pv ?? [],
        bestMate: bestScore.mate, afterMate: afterScore.mate,
      });
      const report = parseReport({
        playerColor: me === "w" ? "white" : "black", moveNumber, fenBefore, fenAfter, moveSan: mv.san, verdict,
        winChanceLost: Math.round(winPctLoss), evalBefore: describeScore(bestScore), evalAfter: describeScore(afterScore),
        bestMoveSan: facts.bestMoveSan, bestLine: facts.bestLineSan, replyLine: facts.replyLineSan,
        alternatives: before.slice(1).map((l) => ({ san: lineToSan(fenBefore, l.pv, 1)[0], eval: describeScore(l.score) })),
        facts: facts.facts, recentMoves: recent,
      });
      console.log(`\n===== ${s.name}: ${s.play} (${verdict}) =====\n` + buildUserMessage(report));
    }, 120000);
  }
});
