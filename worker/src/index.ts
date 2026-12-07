// Standalone Cloudflare Worker entry point (optional: the Pages Function in
// functions/api/explain.ts runs the same code on the website itself).
import { handleRequest, type Env } from "./handler";

export default {
  fetch: (request, env) => handleRequest(request, env),
} satisfies ExportedHandler<Env>;
