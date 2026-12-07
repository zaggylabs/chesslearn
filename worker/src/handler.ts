// POST /api/explain
// Receives a move report (engine verdict + facts) from the browser and asks Claude
// to explain it in beginner-friendly language. The API key lives only on the server,
// as a Cloudflare secret, and never reaches the browser.
import { originAllowed } from "./origin";
import { buildUserMessage, EXPLANATION_SCHEMA, parseReport, SYSTEM_PROMPT } from "./prompt";

export interface Env {
  ANTHROPIC_API_KEY: string;
  ACCESS_CODE?: string;
  ALLOWED_ORIGINS?: string;
  /** Optional model override, e.g. "claude-sonnet-5-5". Set it in Cloudflare (Pages > Settings > Variables). */
  MODEL?: string;
  /** Older name for MODEL, still honoured. */
  CLAUDE_MODEL?: string;
}

/** Cheapest model that explains given facts well. */
export const DEFAULT_MODEL = "claude-haiku-5-5";

/** Request body for the Messages API. Haiku gets no thinking and no server-side fallback (it rejects `fallbacks`). */
export function claudeRequest(env: Env, system: string, user: string, schema: unknown) {
  const model = (env.MODEL || env.CLAUDE_MODEL || DEFAULT_MODEL).trim();
  const haiku = model.includes("haiku");
  const body: Record<string, unknown> = {
    model,
    max_tokens: 1200,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: user }],
  };
  const headers: Record<string, string> = {};
  if (haiku) {
    // Explaining given facts needs no extended thinking; skipping it saves output tokens.
    body.thinking = { type: "disabled" };
  } else {
    // Re-run on Anthropic's recommended fallback model if a safety classifier declines.
    body.fallbacks = "default";
    headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
  }
  return { model, body, headers };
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
  // Trim both sides: a secret pasted into the dashboard can pick up a stray space or newline.
  const expectedCode = (env.ACCESS_CODE ?? "").trim();
  if (expectedCode && (request.headers.get("x-access-code") ?? "").trim() !== expectedCode) {
    return json({ error: "Wrong or missing access code. Click Settings (top right), type the ACCESS_CODE you set in Cloudflare, and press Save." }, 401, cors);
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

  // Plain fetch to the Claude Messages API. Cloudflare Pages can bundle Functions
  // without running `npm install`, so this file must not depend on npm packages.
  const claudeReq = claudeRequest(env, SYSTEM_PROMPT, buildUserMessage(report), EXPLANATION_SCHEMA);
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        ...claudeReq.headers,
      },
      body: JSON.stringify(claudeReq.body),
    });
  } catch {
    return json({ error: "Could not reach the Claude API." }, 502, cors);
  }

  const data = (await res.json().catch(() => null)) as ClaudeResponse | null;
  if (!res.ok) {
    if (res.status === 401) {
      return json({ error: "The ANTHROPIC_API_KEY secret was rejected by Claude. Check the key in Cloudflare." }, 500, cors);
    }
    if (res.status === 429) {
      return json({ error: "The coach is busy (rate limited). Try again in a moment." }, 429, cors);
    }
    return json({ error: `Claude API error ${res.status}: ${data?.error?.message ?? "unknown error"}` }, 502, cors);
  }
  if (!data || data.stop_reason === "refusal") {
    return json({ error: "The coach could not explain this move. Try the next one." }, 502, cors);
  }
  const text = data.content?.find((b) => b.type === "text")?.text;
  if (!text) return json({ error: "The coach returned an empty answer." }, 502, cors);
  try {
    return json(JSON.parse(text), 200, cors);
  } catch {
    return json({ error: "The coach's answer was cut off. Try again." }, 502, cors);
  }
}

interface ClaudeResponse {
  stop_reason?: string;
  content?: { type: string; text?: string }[];
  error?: { message?: string };
}
