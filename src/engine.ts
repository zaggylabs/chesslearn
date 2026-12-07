// A small wrapper around Stockfish running as a Web Worker.
// It speaks UCI: we send text commands and parse the "info" and "bestmove" lines.

export interface Score {
  /** Centipawns from the point of view of the side to move. */
  cp?: number;
  /** Mate in N moves from the side to move (negative means getting mated). */
  mate?: number;
}

export interface EngineLine {
  multipv: number;
  depth: number;
  score: Score;
  /** Principal variation in UCI notation, e.g. ["e2e4", "e7e5"]. */
  pv: string[];
}

export interface Analysis {
  fen: string;
  bestMove: string | null;
  lines: EngineLine[];
}

export interface AnalyseOptions {
  depth?: number;
  multiPv?: number;
  movetimeMs?: number;
}

type Job = {
  commands: string[];
  onLine: (line: string) => boolean; // return true when the job is complete
};

export class Engine {
  private worker: Worker;
  private queue: Job[] = [];
  private current: Job | null = null;
  private ready: Promise<void>;

  constructor(url = "/stockfish/stockfish-19-lite-single.js") {
    this.worker = new Worker(url);
    this.worker.onmessage = (ev: MessageEvent) => {
      const text = typeof ev.data === "string" ? ev.data : String(ev.data);
      for (const line of text.split("\n")) this.handle(line.trim());
    };
    this.ready = new Promise((resolve) => {
      this.queue.push({
        commands: ["uci"],
        onLine: (line) => {
          if (line === "uciok") {
            resolve();
            return true;
          }
          return false;
        },
      });
      this.pump();
    });
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  private handle(line: string) {
    if (!line || !this.current) return;
    if (this.current.onLine(line)) {
      this.current = null;
      this.pump();
    }
  }

  private pump() {
    if (this.current || this.queue.length === 0) return;
    this.current = this.queue.shift()!;
    for (const cmd of this.current.commands) this.worker.postMessage(cmd);
  }

  private run(commands: string[], onLine: Job["onLine"]) {
    this.queue.push({ commands, onLine });
    this.pump();
  }

  setOption(name: string, value: string | number) {
    this.run([`setoption name ${name} value ${value}`, "isready"], (l) => l === "readyok");
  }

  newGame() {
    this.run(["ucinewgame", "isready"], (l) => l === "readyok");
  }

  /** Analyse a position. Resolves with the best move and the top lines. */
  analyse(fen: string, opts: AnalyseOptions = {}): Promise<Analysis> {
    const multiPv = opts.multiPv ?? 1;
    // Depth and think time can be combined: the search stops at whichever comes first.
    const go =
      opts.movetimeMs && opts.depth
        ? `go depth ${opts.depth} movetime ${opts.movetimeMs}`
        : opts.movetimeMs
          ? `go movetime ${opts.movetimeMs}`
          : `go depth ${opts.depth ?? 14}`;
    return new Promise((resolve) => {
      const lines = new Map<number, EngineLine>();
      this.run(
        [`setoption name MultiPV value ${multiPv}`, `position fen ${fen}`, go],
        (line) => {
          if (line.startsWith("info ") && line.includes(" pv ")) {
            const parsed = parseInfo(line);
            if (parsed) lines.set(parsed.multipv, parsed);
            return false;
          }
          if (line.startsWith("bestmove")) {
            const best = line.split(/\s+/)[1];
            resolve({
              fen,
              bestMove: best && best !== "(none)" ? best : null,
              lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv),
            });
            return true;
          }
          return false;
        },
      );
    });
  }
}

export function parseInfo(line: string): EngineLine | null {
  const tokens = line.split(/\s+/);
  let depth = 0;
  let multipv = 1;
  const score: Score = {};
  let pv: string[] = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "depth") depth = Number(tokens[++i]);
    else if (t === "multipv") multipv = Number(tokens[++i]);
    else if (t === "score") {
      const kind = tokens[++i];
      const value = Number(tokens[++i]);
      if (kind === "cp") score.cp = value;
      else if (kind === "mate") score.mate = value;
      // skip optional lowerbound / upperbound markers
      if (tokens[i + 1] === "lowerbound" || tokens[i + 1] === "upperbound") i++;
    } else if (t === "pv") {
      pv = tokens.slice(i + 1);
      break;
    }
  }
  if (score.cp === undefined && score.mate === undefined) return null;
  return { depth, multipv, score, pv };
}
