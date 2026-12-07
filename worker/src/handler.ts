// POST /api/explain
// Receives a move report (engine verdict + facts) from the browser and asks Claude
// to explain it in beginner-friendly language. The API key lives only on the server,
// as a Cloudflare secret, and never reaches the browser.
import Anthropic from "@anthropic-ai/sdk";
import { originAllowed } from "./origin";
import { buildUserMessage, EXPLANATION_SCHEMA, parseReport, SYSTEM_PROMPT } from "./prompt";

export interface Env {
  ANTHROPIC_API_KEY: string;
  ACCESS_CODE?: string;
  ALLOWED_ORIGINS?: string;
  CLAUDE_MODEL?: string;
}

function allowedList(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = allowedList(env);
  const ok = originAllowed(origin, allowed);
  return {
    "access-control-allow-origin": ok && origin ? origin : "null",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-access-code",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

/**
 * Handles /health and POST /api/explain. Shared by the standalone Worker
 * (worker/src/index.ts) and the Cloudflare Pages Function (functions/api/explain.ts).
 */
export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  // Same-origin calls (the Pages site calling its own /api/explain) are always allowed.
  const sameOrigin = origin === url.origin;
  const cors = corsHeaders(origin, env);

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (url.pathname === "/" || url.pathname === "/health") {
    return json({ ok: true, service: "chesslearn-coach" }, 200, cors);
  }
  if (url.pathname !== "/api/explain") return json({ error: "Not found." }, 404, cors);
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, cors);

  // Only allow listed sites. (Browsers always send Origin on cross-site POSTs.)
  if (!sameOrigin && !originAllowed(origin, allowedList(env))) {
    return json({ error: "This site is not allowed to use the coach. Add it to ALLOWED_ORIGINS." }, 403, cors);
  }
  if (env.ACCESS_CODE && request.headers.get("x-access-code") !== env.ACCESS_CODE) {
    return json({ error: "Wrong or missing access code. Check Settings." }, 401, cors);
  }
  if (!env.ANTHROPIC_API_KEY) {
    return json({ error: "No ANTHROPIC_API_KEY secret is set in Cloudflare for this site yet." }, 500, cors);
  }

  let report;
  try {
    const text = await request.text();
    if (text.length > 20_000) throw new Error("Request is too large.");
    report = parseReport(JSON.parse(text));
  } catch (err) {
    return json({ error: `Bad request: ${(err as Error).message}` }, 400, cors);
  }

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  try {
    const response = await client.beta.messages.create({
      model: env.CLAUDE_MODEL || "claude-opus-5-5",
      max_tokens: 4000,
      // Re-run on Anthropic's recommended fallback model if a safety classifier declines.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // Explaining given facts is light work, so keep thinking short for fast replies.
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: EXPLANATION_SCHEMA },
      },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserMessage(report) }],
    });

    if (response.stop_reason === "refusal") {
      return json({ error: "The coach could not explain this move. Try the next one." }, 502, cors);
    }
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") {
      return json({ error: "The coach returned an empty answer." }, 502, cors);
    }
    return json(JSON.parse(text.text), 200, cors);
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return json({ error: "The ANTHROPIC_API_KEY secret was rejected by Claude. Check the key in Cloudflare." }, 500, cors);
    }
    if (err instanceof Anthropic.RateLimitError) {
      return json({ error: "The coach is busy (rate limited). Try again in a moment." }, 429, cors);
    }
    if (err instanceof Anthropic.APIError) {
      return json({ error: `Claude API error ${err.status ?? ""}: ${err.message}` }, 502, cors);
    }
    return json({ error: "Something went wrong talking to the coach." }, 500, cors);
  }
}
