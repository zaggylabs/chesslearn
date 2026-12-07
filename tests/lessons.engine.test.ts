// Checks every puzzle with Stockfish (slow, so it only runs with ENGINE=1: `npm run verify:lessons`).
// For each of your moves in a solution:
//  - every accepted move must be about as good as the engine's best move,
//  - every move that is NOT accepted must be clearly worse (so a correct answer is never rejected),
// and each scripted opponent reply must be (close to) the engine's best defence.
import { spawn, type ChildProcess } from "node:child_process";
import { afterAll, describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { LESSONS } from "../src/learn/curriculum";
import { DAILY } from "../src/learn/dailyPuzzles";
import { alternatives, isAccepted, moveToUci, playUci } from "../src/learn/puzzle";
import type { MoveStep } from "../src/learn/types";

const DEPTH = Number(process.env.ENGINE_DEPTH || 16);
const MARGIN = 120; // centipawns a rejected move must be worse than the worst accepted one

class Fish {
  private p: ChildProcess;
  private buf = "";
  private waiters: ((line: string) => boolean)[] = [];
  constructor() {
    this.p = spawn("node", ["node_modules/stockfish/bin/stockfish-19-lite-single.js"]);
    this.p.stdout!.on("data", (d) => {
      this.buf += d;
      let i;
      while ((i = this.buf.indexOf("\n")) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        if (this.waiters[0]?.(line)) this.waiters.shift();
      }
    });
  }
  private until(cmd: string, done: (l: string) => boolean, onLine?: (l: string) => void) {
    return new Promise<void>((resolve) => {
      this.waiters.push((l) => {
        onLine?.(l);
        if (done(l)) {
          resolve();
          return true;
        }
        return false;
      });
      this.p.stdin!.write(cmd + "\n");
    });
  }
  async init() {
    await this.until("uci", (l) => l === "uciok");
  }
  /** Score (centipawns, side to move) of every legal move. */
  async scores(fen: string): Promise<Map<string, number>> {
    const n = new Chess(fen).moves().length;
    const out = new Map<string, number>();
    await this.until("ucinewgame\nisready", (l) => l === "readyok");
    await this.until(
      `setoption name MultiPV value ${n}\nposition fen ${fen}\ngo depth ${DEPTH}`,
      (l) => l.startsWith("bestmove"),
      (l) => {
        const m = l.match(/ depth (\d+) .*score (cp|mate) (-?\d+).* pv (\S+)/);
        if (!m || Number(m[1]) !== DEPTH) return;
        const v = Number(m[3]);
        out.set(m[4], m[2] === "cp" ? v : v > 0 ? 100000 - v * 100 : -100000 - v * 100);
      },
    );
    return out;
  }
  quit() {
    this.p.kill();
  }
}

const fmt = (v: number) => (Math.abs(v) > 50000 ? `mate${v > 0 ? "" : "-"}` : `${v}cp`);
const san = (fen: string, uci: string) => {
  const c = new Chess(fen);
  return playUci(c, uci)?.san ?? uci;
};

describe.skipIf(!process.env.ENGINE)("puzzles agree with Stockfish", () => {
  const fish = new Fish();
  const ready = fish.init();
  afterAll(() => fish.quit());

  const cases: [string, MoveStep][] = [
    ...LESSONS.flatMap((lesson) =>
      lesson.steps.flatMap((s, i): [string, MoveStep][] =>
        s.type === "move" && s.engineCheck !== false ? [[`${lesson.id} step ${i + 1}`, s]] : [],
      ),
    ),
    ...DAILY.map((d): [string, MoveStep] => [`daily ${d.id}`, d]),
  ];
  const only = process.env.ONLY;
  for (const [name, step] of cases) {
    {
      if (only && !name.includes(only)) continue;
      it(name, { timeout: 120_000 }, async () => {
        await ready;
        const chess = new Chess(step.fen);
        const problems: string[] = [];
        for (let ply = 0; ply < step.solution.length; ply++) {
          const fen = chess.fen();
          const sc = await fish.scores(fen);
          const ranked = [...sc.entries()].sort((a, b) => b[1] - a[1]);
          const best = ranked[0][1];
          const alts = alternatives(step.solution[ply]);
          if (ply % 2 === 0) {
            const accepted = ranked.filter(([u]) => {
              const probe = new Chess(fen);
              const m = playUci(probe, u)!;
              return isAccepted(step, ply, moveToUci(m), probe);
            });
            const worstAccepted = Math.min(...accepted.map(([, v]) => v));
            const isFinal = ply === step.solution.length - 1;
            // On the last move, once the accepted capture clearly wins, other winning moves are fine too.
            const finalWin = isFinal && !step.even && worstAccepted >= 300;
            for (const [u, v] of accepted) {
              if (finalWin) break;
              if (v < best - (step.even ? 250 : 60) && !(best > 50000 && v > 50000))
                problems.push(`ply ${ply}: accepted ${san(fen, u)} ${fmt(v)} but best ${san(fen, ranked[0][0])} ${fmt(best)}`);
            }
            for (const [u, v] of ranked) {
              if (finalWin) break;
              if (accepted.some(([a]) => a === u)) continue;
              // For mates only a mate as fast as the accepted one counts as "just as good".
              const tooClose = worstAccepted > 50000 ? v >= worstAccepted : v > worstAccepted - (step.even ? 250 : MARGIN);
              if (tooClose) problems.push(`ply ${ply}: ${san(fen, u)} (${u}) ${fmt(v)} is not accepted but close to accepted ${fmt(worstAccepted)}`);
            }
            if (isFinal && !step.even && worstAccepted < 100)
              problems.push(`final: accepted moves only reach ${fmt(worstAccepted)}, not clearly winning`);
          } else {
            const v = sc.get(alts[0]);
            if (v === undefined || v < best - 60)
              problems.push(`ply ${ply}: reply ${san(fen, alts[0])} ${v === undefined ? "?" : fmt(v)}, best defence ${san(fen, ranked[0][0])} ${fmt(best)}`);
          }
          playUci(chess, alts[0]);
        }
        expect(problems, problems.join("\n")).toEqual([]);
      });
    }
  }
});
