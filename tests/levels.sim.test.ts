// Rough strength check of the levels with real Stockfish lines. Run: SIM=1 npx vitest run tests/levels.sim.test.ts
import { spawn } from "node:child_process";
import { describe, it } from "vitest";
import { Chess } from "chess.js";
import { LEVELS, pickMove } from "../src/levels";
import { parseInfo, type EngineLine } from "../src/engine";

const run = process.env.SIM ? describe : describe.skip;
function lines(fen: string, depth: number): Promise<EngineLine[]> {
  return new Promise((resolve) => {
    const p = spawn("node", ["node_modules/stockfish/bin/stockfish-19-lite-single.js"]);
    const m = new Map<number, EngineLine>();
    let buf = "";
    p.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const l = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const x = l.startsWith("info") && l.includes(" pv ") ? parseInfo(l) : null;
        if (x) m.set(x.multipv, x);
        if (l.startsWith("bestmove")) { p.kill(); resolve([...m.values()].sort((a, b) => a.multipv - b.multipv)); }
      }
    });
    p.stdin.write(`uci\nsetoption name MultiPV value 4\nposition fen ${fen}\ngo depth ${depth}\n`);
  });
}
run("level sim", () => {
  it("average loss per level", async () => {
    const g = new Chess();
    const fens: string[] = [];
    for (const mv of "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8".split(" ")) { fens.push(g.fen()); g.move(mv); }
    const data = await Promise.all(fens.map((f) => lines(f, 5)));
    for (const [i, L] of LEVELS.entries()) {
      let loss = 0, off = 0, n = 0;
      for (const ls of data) for (let k = 0; k < 20; k++) {
        const pick = pickMove(ls, L.skill);
        const pl = ls.find((l) => l.pv[0] === pick)!;
        const d = (ls[0].score.cp ?? 0) - (pl.score.cp ?? 0);
        loss += d; off += pick !== ls[0].pv[0] ? 1 : 0; n++;
      }
      console.log(`level ${i + 1}: not best ${Math.round((100 * off) / n)}%, avg loss ${Math.round(loss / n)} cp`);
    }
  }, 120000);
});
