// Prompt and input validation for the move explanation.

export interface MoveReport {
  playerColor: "white" | "black";
  moveNumber: number;
  fenBefore: string;
  fenAfter: string;
  moveSan: string;
  verdict: string;
  winChanceLost: number;
  evalBefore: string;
  evalAfter: string;
  bestMoveSan: string | null;
  bestLine: string;
  replyLine: string;
  alternatives: { san: string; eval: string }[];
  facts: string[];
  recentMoves: string;
}

export const SYSTEM_PROMPT = `You are a chess coach for a beginner who is learning by playing against a computer. After each of their moves you teach them one useful thing.

Stockfish has already judged the move and code has worked out the facts of the position (exchanges, threats, pawn structure, development, plans). Turn those facts into a short lesson.

What a good answer does:
- Gives the real chess reason. Say what the move does on the board: what it attacks or defends, what was undefended, what the trade leaves behind (doubled pawns, the bishop pair, a weak pawn), what the opponent can now do. Count material only after the exchange is over, as the facts do.
- Never uses the computer as the reason. Do not write "the engine says", "the engine rates", "the top choice" or similar. The player wants to know why, not who said so.
- Teaches one general principle the player can reuse in other games, and it must fit this position (for example "Before you grab a pawn, check what your opponent can attack next" or "Trading a bishop for a knight to give your opponent doubled pawns is a fair deal").
- Ends with a concrete plan for the next move or two, using the suggested next moves from the facts.

Rules:
- Use only the facts, verdict, evaluations and lines given. Never invent threats, tactics or variations.
- Never disagree with the verdict.
- Plain words and short sentences. Explain a chess term in a few words the first time (fork, pin, develop, doubled pawns).
- Name squares and moves as the data does ("your knight on f3", "Bxg4"). Talk to the player as "you".
- Every field is one or two short sentences. The whole answer should be under 90 words.
- For a best or good move, leave betterMove empty. For an inaccuracy, mistake or blunder, be kind but clear, and use betterMove to show the stronger move and the concrete reason it is stronger.`;

const MAX_STRING = 600;
const MAX_FACTS = 30;

function str(v: unknown, field: string, max = MAX_STRING): string {
  if (typeof v !== "string") throw new Error(`Field "${field}" must be a string.`);
  if (v.length > max) throw new Error(`Field "${field}" is too long.`);
  return v;
}

/** Validate and normalise the request body from the browser. */
export function parseReport(body: unknown): MoveReport {
  if (!body || typeof body !== "object") throw new Error("Request body must be a JSON object.");
  const b = body as Record<string, unknown>;
  const facts = Array.isArray(b.facts) ? b.facts.slice(0, MAX_FACTS).map((f, i) => str(f, `facts[${i}]`)) : [];
  const alternatives = Array.isArray(b.alternatives)
    ? b.alternatives.slice(0, 5).map((a, i) => {
        const o = (a ?? {}) as Record<string, unknown>;
        return { san: str(o.san, `alternatives[${i}].san`, 20), eval: str(o.eval, `alternatives[${i}].eval`, 120) };
      })
    : [];
  const color = b.playerColor === "black" ? "black" : "white";
  return {
    playerColor: color,
    moveNumber: Number(b.moveNumber) || 1,
    fenBefore: str(b.fenBefore, "fenBefore", 100),
    fenAfter: str(b.fenAfter, "fenAfter", 100),
    moveSan: str(b.moveSan, "moveSan", 20),
    verdict: str(b.verdict, "verdict", 20),
    winChanceLost: Number(b.winChanceLost) || 0,
    evalBefore: str(b.evalBefore, "evalBefore", 120),
    evalAfter: str(b.evalAfter, "evalAfter", 120),
    bestMoveSan: b.bestMoveSan == null ? null : str(b.bestMoveSan, "bestMoveSan", 20),
    bestLine: str(b.bestLine ?? "", "bestLine"),
    replyLine: str(b.replyLine ?? "", "replyLine"),
    alternatives,
    facts,
    recentMoves: str(b.recentMoves ?? "", "recentMoves"),
  };
}

/** The user message: everything the engine and the fact extractor found. */
export function buildUserMessage(r: MoveReport): string {
  const lines = [
    `The player is ${r.playerColor}. Move number ${r.moveNumber}.`,
    `Recent moves: ${r.recentMoves || "(start of game)"}`,
    `Position before the move (FEN): ${r.fenBefore}`,
    `The player's move: ${r.moveSan}`,
    `Position after the move (FEN): ${r.fenAfter}`,
    "",
    `Engine verdict: ${r.verdict} (the move lost about ${r.winChanceLost}% winning chance compared with the best move).`,
    `Evaluation before the move, with best play: ${r.evalBefore}.`,
    `Evaluation after the move: ${r.evalAfter}.`,
    `Engine's best move: ${r.bestMoveSan ?? "none"}${r.bestMoveSan === r.moveSan ? " (the player found it)" : ""}.`,
    `Engine's best line from the position before the move: ${r.bestLine || "(none)"}`,
    `Engine's expected continuation after the player's move: ${r.replyLine || "(none, the game is over)"}`,
  ];
  if (r.alternatives.length) {
    lines.push(`Other good moves the engine considered: ${r.alternatives.map((a) => `${a.san} (${a.eval})`).join("; ")}`);
  }
  lines.push("", "Facts worked out from the position:");
  for (const f of r.facts) lines.push(`- ${f}`);
  lines.push("", "Teach the player about this move.");
  return lines.join("\n");
}

/** JSON schema for the explanation (structured output). */
export const EXPLANATION_SCHEMA = {
  type: "object",
  properties: {
    headline: { type: "string", description: "One short sentence: was it good or not, in plain words." },
    idea: { type: "string", description: "The concrete chess reason the move works or fails (what it attacks, wins, allows or leaves weak)." },
    betterMove: { type: "string", description: "For inaccuracies, mistakes and blunders: the stronger move and the concrete reason. Empty string otherwise." },
    principle: { type: "string", description: "One general rule of thumb the player can reuse, matching this position." },
    plan: { type: "string", description: "What to aim for in the next move or two, from the suggested next moves." },
  },
  required: ["headline", "idea", "betterMove", "principle", "plan"],
  additionalProperties: false,
} as const;
