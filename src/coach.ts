// Client for the Cloudflare Worker that asks Claude to explain a move.

export interface CoachRequest {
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

export interface CoachExplanation {
  headline: string;
  whatWasGood: string;
  whatWentWrong: string;
  betterMove: string;
  why: string;
  watchOutFor: string;
}

const URL_KEY = "chesslearn.coachUrl";
const CODE_KEY = "chesslearn.accessCode";

export function getCoachUrl(): string {
  return localStorage.getItem(URL_KEY) || import.meta.env.VITE_COACH_URL || "";
}

export function getAccessCode(): string {
  return localStorage.getItem(CODE_KEY) || "";
}

export function saveCoachSettings(url: string, code: string) {
  if (url) localStorage.setItem(URL_KEY, url.trim());
  else localStorage.removeItem(URL_KEY);
  if (code) localStorage.setItem(CODE_KEY, code.trim());
  else localStorage.removeItem(CODE_KEY);
}

export async function explainMove(req: CoachRequest, signal?: AbortSignal): Promise<CoachExplanation> {
  // Empty means "this website": the Pages Function at /api/explain.
  const base = getCoachUrl();
  const headers: Record<string, string> = { "content-type": "application/json" };
  const code = getAccessCode();
  if (code) headers["x-access-code"] = code;
  const res = await fetch(`${base.replace(/\/$/, "")}/api/explain`, {
    method: "POST",
    headers,
    body: JSON.stringify(req),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 404 || res.status === 405) {
      throw new Error("The AI coach isn't reachable here. If you're running locally, start the Worker and set its URL in Settings.");
    }
    throw new Error(data.error || `The coach returned an error (${res.status}).`);
  }
  return data as CoachExplanation;
}
