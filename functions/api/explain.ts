// Cloudflare Pages Function: serves POST /api/explain on the website itself.
// It reads ANTHROPIC_API_KEY (and optional ACCESS_CODE, CLAUDE_MODEL) from the
// Pages project's Variables and secrets.
import { handleRequest, type Env } from "../../worker/src/handler";

export const onRequest = (context: { request: Request; env: Env }) => handleRequest(context.request, context.env);
