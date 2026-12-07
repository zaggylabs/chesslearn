import { describe, expect, it } from "vitest";
import { originAllowed } from "../worker/src/origin";

describe("originAllowed", () => {
  const list = ["https://chesslearn.pages.dev", "https://*.chesslearn.pages.dev", "http://localhost:5173"];
  it("matches exact and preview origins", () => {
    expect(originAllowed("https://chesslearn.pages.dev", list)).toBe(true);
    expect(originAllowed("https://c348c977.chesslearn.pages.dev", list)).toBe(true);
    expect(originAllowed("http://localhost:5173", list)).toBe(true);
  });
  it("rejects others", () => {
    expect(originAllowed("https://evilchesslearn.pages.dev", list)).toBe(false);
    expect(originAllowed("http://c348c977.chesslearn.pages.dev", list)).toBe(false);
    expect(originAllowed(null, list)).toBe(false);
  });
});
