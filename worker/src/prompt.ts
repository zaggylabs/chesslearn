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

export const SYSTEM_PROMPT = `You are a friendly chess coach for a beginner who is learning by playing against an engine. After each of their moves you explain what happened.

You do not judge moves yourself. Stockfish has already judged the move, and code has already worked out concrete facts about the position. Your job is to explain those findings so a beginner understands them.

Rules:
- Use only the verdict, evaluations, engine lines and facts you are given. Do not invent threats, tactics, plans or variations that are not in the data. If the data doesn't say why a move is better, say what the engine prefers and stay general rather than guessing.
- Never disagree with the verdict.
- Write for a beginner: short sentences, plain words. When you use a chess term (fork, pin, develop, hanging), explain it in a few words the first time.
- Name squares and moves the way the data does (for example "your knight on f3", "Bxg4").
- Talk to the player as "you".
- Keep every field short: one or two short sentences. Fewer words is better.
- For a best or good move, praise it and explain what it does using the facts. Leave whatWentWrong empty. Leave betterMove empty when the player found the engine's best move.
- For an inaccuracy, mistake or blunder, be kind but clear about the problem and what to do differently.
- watchOutFor should be one practical thing to look for on the next move, based on the engine's expected reply or the facts.`;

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
  lines.push("", "Explain this move to the player.");
  return lines.join("\n");
}

/** JSON schema for the explanation (structured output). */
export const EXPLANATION_SCHEMA = {
  type: "object",
  properties: {
    headline: { type: "string", description: "One sentence verdict in plain words." },
    whatWasGood: { type: "string", description: "What the move did well. Empty string if nothing." },
    whatWentWrong: { type: "string", description: "The problem with the move. Empty string for best or good moves." },
    betterMove: { type: "string", description: "The engine's better move and what it does. Empty string if the player found the best move." },
    why: { type: "string", description: "Why, using only the facts and engine lines." },
    watchOutFor: { type: "string", description: "One practical thing to look out for next." },
  },
  required: ["headline", "whatWasGood", "whatWentWrong", "betterMove", "why", "watchOutFor"],
  additionalProperties: false,
} as const;
