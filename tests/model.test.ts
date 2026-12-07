import { describe, expect, it } from "vitest";
import { claudeRequest, DEFAULT_MODEL } from "../worker/src/handler";

const env = (extra = {}) => ({ ANTHROPIC_API_KEY: "x", ...extra });

describe("claudeRequest", () => {
  it("defaults to Haiku with no thinking and no fallbacks", () => {
    const r = claudeRequest(env(), "sys", "user", {});
    expect(r.model).toBe(DEFAULT_MODEL);
    expect(r.body.thinking).toEqual({ type: "disabled" });
    expect(r.body.fallbacks).toBeUndefined();
    expect(r.headers["anthropic-beta"]).toBeUndefined();
  });
  it("uses MODEL, then CLAUDE_MODEL", () => {
    expect(claudeRequest(env({ MODEL: "claude-sonnet-5-5", CLAUDE_MODEL: "claude-opus-5-5" }), "", "", {}).model).toBe("claude-sonnet-5-5");
    expect(claudeRequest(env({ CLAUDE_MODEL: "claude-opus-5-5" }), "", "", {}).model).toBe("claude-opus-5-5");
  });
  it("keeps server-side fallback for non-Haiku models", () => {
    const r = claudeRequest(env({ MODEL: "claude-sonnet-5-5" }), "", "", {});
    expect(r.body.fallbacks).toBe("default");
    expect(r.body.thinking).toBeUndefined();
  });
});
