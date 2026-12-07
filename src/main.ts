import { Chess, SQUARES, type Square } from "chess.js";
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { Key } from "chessground/types";
import "chessground/assets/chessground.base.css";
import "chessground/assets/chessground.brown.css";
import "chessground/assets/chessground.cburnett.css";
import "./style.css";

import { Engine, type Analysis, type Score } from "./engine";
import { classify, describeScore, flip, type Verdict } from "./analysis";
import { buildMoveFacts, lineToSan } from "./facts";
import {
  explainMove,
  getAccessCode,
  getCoachUrl,
  saveCoachSettings,
  type CoachExplanation,
  type CoachRequest,
} from "./coach";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Two engines: one at full strength to judge your moves, one weakened to play against you.
const judge = new Engine();
const opponent = new Engine();

const chess = new Chess();
let playerColor: "white" | "black" = "white";
let busy = false;
let depth = Number(localStorage.getItem("chesslearn.depth") || 14);
let skill = Number(localStorage.getItem("chesslearn.skill") || 3);
let pendingBefore: Promise<Analysis> | null = null;
let gameId = 0; // bumps on new game / take back so stale async work is ignored
let coachAbort: AbortController | null = null;

interface PlyRecord {
  san: string;
  color: "w" | "b";
  verdict?: Verdict;
}
const history: PlyRecord[] = [];

const board: Api = Chessground($("board"), {
  orientation: "white",
  movable: { free: false, color: "white", showDests: true },
  premovable: { enabled: false },
  animation: { duration: 200 },
  events: {},
});
board.set({ movable: { events: { after: (orig, dest) => onUserMove(orig as Square, dest as Square) } } });

function legalDests(): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const sq of SQUARES) {
    const ms = chess.moves({ square: sq, verbose: true });
    if (ms.length) dests.set(sq, ms.map((m) => m.to));
  }
  return dests;
}

function syncBoard(lastMove?: [string, string]) {
  const myTurn = !busy && !chess.isGameOver() && chess.turn() === playerColor[0];
  board.set({
    fen: chess.fen(),
    turnColor: chess.turn() === "w" ? "white" : "black",
    check: chess.inCheck(),
    lastMove: lastMove as Key[] | undefined,
    movable: { color: myTurn ? playerColor : undefined, dests: myTurn ? legalDests() : new Map() },
  });
}

function setStatus(text: string) {
  $("status").textContent = text;
}

function gameOverText(): string | null {
  if (chess.isCheckmate()) return chess.turn() === playerColor[0] ? "Checkmate. Your opponent won this one." : "Checkmate. You won!";
  if (chess.isStalemate()) return "Stalemate. The game is a draw.";
  if (chess.isThreefoldRepetition()) return "Draw by repetition.";
  if (chess.isInsufficientMaterial()) return "Draw: not enough material to checkmate.";
  if (chess.isDraw()) return "The game is a draw.";
  return null;
}

function renderMoves() {
  const ol = $("moves");
  ol.innerHTML = "";
  for (let i = 0; i < history.length; i += 2) {
    const li = document.createElement("li");
    for (const ply of history.slice(i, i + 2)) {
      const span = document.createElement("span");
      span.className = `ply ${ply.verdict ? `v-${ply.verdict.replace(" ", "-")}` : ""}`;
      span.textContent = ply.san;
      if (ply.verdict) span.title = ply.verdict;
      li.appendChild(span);
    }
    ol.appendChild(li);
  }
  ol.scrollTop = ol.scrollHeight;
}

function analyseForPlayer() {
  // Start judging the current position right away, while the player thinks.
  pendingBefore = judge.analyse(chess.fen(), { depth, multiPv: 3 });
}

function recentMovesText(): string {
  // Short move list so the coach knows how the game got here.
  const h = chess.history();
  const start = Math.max(0, h.length - 12);
  const startMoveNo = Math.floor(start / 2) + 1;
  const parts: string[] = [];
  h.slice(start).forEach((san, i) => {
    const ply = start + i;
    if (ply % 2 === 0) parts.push(`${Math.floor(ply / 2) + 1}. ${san}`);
    else parts.push(i === 0 ? `${startMoveNo}... ${san}` : san);
  });
  return parts.join(" ");
}

async function onUserMove(from: Square, to: Square) {
  if (busy) return;
  const myGame = gameId;
  const fenBefore = chess.fen();
  const legalMoveCount = chess.moves().length;
  const moveNumber = chess.moveNumber();
  let move;
  try {
    // Promotions always become a queen in this prototype.
    move = chess.move({ from, to, promotion: "q" });
  } catch {
    syncBoard();
    return;
  }
  const uci = move.from + move.to + (move.promotion ?? "");
  history.push({ san: move.san, color: move.color });
  busy = true;
  syncBoard([from, to]);
  renderMoves();
  setStatus("Checking your move…");
  showCoachLoading(move.san);

  const before = await (pendingBefore ?? judge.analyse(fenBefore, { depth, multiPv: 3 }));
  const fenAfter = chess.fen();
  let afterScore: Score;
  let replyLine: string[] = [];
  if (chess.isCheckmate()) afterScore = { cp: 10000 };
  else if (chess.isGameOver()) afterScore = { cp: 0 };
  else {
    const after = await judge.analyse(fenAfter, { depth });
    afterScore = flip(after.lines[0]?.score ?? { cp: 0 });
    replyLine = after.lines[0]?.pv ?? [];
  }
  if (myGame !== gameId) return;

  const bestScore = before.lines[0]?.score ?? { cp: 0 };
  const { verdict, winPctLoss } = classify({
    bestScore,
    afterScore,
    playedBest: uci === before.bestMove,
    legalMoveCount,
  });
  history[history.length - 1].verdict = verdict;
  renderMoves();

  const facts = buildMoveFacts({
    fenBefore,
    moveUci: uci,
    bestMoveUci: before.bestMove,
    bestLine: before.lines[0]?.pv ?? [],
    replyLine,
    bestMate: bestScore.mate,
    afterMate: afterScore.mate,
  });
  const alternatives = before.lines.slice(1).map((l) => ({
    san: lineToSan(fenBefore, l.pv, 1)[0] ?? l.pv[0],
    eval: describeScore(l.score),
  }));

  const req: CoachRequest = {
    playerColor,
    moveNumber,
    fenBefore,
    fenAfter,
    moveSan: move.san,
    verdict,
    winChanceLost: Math.round(winPctLoss),
    evalBefore: describeScore(bestScore),
    evalAfter: describeScore(afterScore),
    bestMoveSan: facts.bestMoveSan,
    bestLine: facts.bestLineSan,
    replyLine: facts.replyLineSan,
    alternatives,
    facts: facts.facts,
    recentMoves: recentMovesText(),
  };
  renderVerdict(req);
  renderFacts(req);
  requestExplanation(req, myGame);

  // Let the opponent reply.
  const over = gameOverText();
  if (over) {
    busy = false;
    syncBoard([from, to]);
    setStatus(over);
    return;
  }
  setStatus("Opponent is thinking…");
  await opponentMove(myGame);
}

async function opponentMove(myGame: number) {
  busy = true;
  syncBoard();
  const result = await opponent.analyse(chess.fen(), { movetimeMs: 300 + skill * 40 });
  if (myGame !== gameId) return;
  if (result.bestMove) {
    const m = chess.move({
      from: result.bestMove.slice(0, 2),
      to: result.bestMove.slice(2, 4),
      promotion: result.bestMove[4] || undefined,
    });
    history.push({ san: m.san, color: m.color });
    renderMoves();
    busy = false;
    syncBoard([m.from, m.to]);
  } else {
    busy = false;
    syncBoard();
  }
  const over = gameOverText();
  if (over) {
    setStatus(over);
    return;
  }
  setStatus("Your move.");
  analyseForPlayer();
}

// ---------- Coach panel ----------

const VERDICT_TEXT: Record<Verdict, string> = {
  best: "Best move",
  good: "Good move",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
  "only move": "Only move",
};

function el(tag: string, className?: string, text?: string) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function showCoachLoading(san: string) {
  const box = $("coach");
  box.innerHTML = "";
  box.append(el("h2", undefined, `You played ${san}`), el("p", "muted", "Stockfish is checking it…"));
}

function renderVerdict(req: CoachRequest) {
  const box = $("coach");
  box.innerHTML = "";
  const head = el("div", "verdict-row");
  head.append(
    el("span", `badge v-${req.verdict.replace(" ", "-")}`, VERDICT_TEXT[req.verdict as Verdict]),
    el("h2", undefined, `You played ${req.moveSan}`),
  );
  box.append(head);
  const evalP = el("p", "eval");
  evalP.textContent = `Before: ${req.evalBefore}. After: ${req.evalAfter}.`;
  box.append(evalP);
  if (req.bestMoveSan && req.bestMoveSan !== req.moveSan) {
    box.append(el("p", undefined, `Engine's best move: ${req.bestMoveSan}`));
  }
  const ai = el("div", "ai");
  ai.id = "ai";
  ai.append(el("p", "muted", "Your coach is writing an explanation…"));
  box.append(ai);
}

function renderFacts(req: CoachRequest) {
  const ul = $("facts");
  ul.innerHTML = "";
  for (const f of req.facts) ul.append(el("li", undefined, f));
  const lines = $("lines");
  lines.textContent = "";
  if (req.bestLine) lines.append(el("div", undefined, `Best line: ${req.bestLine}`));
  if (req.replyLine) lines.append(el("div", undefined, `After your move: ${req.replyLine}`));
}

function renderExplanation(x: CoachExplanation) {
  const ai = $("ai");
  if (!ai) return;
  ai.innerHTML = "";
  ai.append(el("p", "headline", x.headline));
  const sections: [string, string][] = [
    ["What was good", x.whatWasGood],
    ["What went wrong", x.whatWentWrong],
    ["Better move", x.betterMove],
    ["Why", x.why],
    ["Watch out for", x.watchOutFor],
  ];
  for (const [title, body] of sections) {
    if (!body || !body.trim()) continue;
    const s = el("section", "ai-section");
    s.append(el("h4", undefined, title), el("p", undefined, body));
    ai.append(s);
  }
}

let lastRequest: { req: CoachRequest; game: number } | null = null;

function requestExplanation(req: CoachRequest, myGame: number) {
  lastRequest = { req, game: myGame };
  const ai = $("ai");
  if (ai) {
    ai.innerHTML = "";
    ai.append(el("p", "muted", "Your coach is writing an explanation…"));
  }
  coachAbort?.abort();
  coachAbort = new AbortController();
  explainMove(req, coachAbort.signal)
    .then((x) => {
      if (myGame === gameId) renderExplanation(x);
    })
    .catch((err: Error) => {
      if (err.name === "AbortError" || myGame !== gameId) return;
      const ai = $("ai");
      if (ai) {
        ai.innerHTML = "";
        ai.append(el("p", "error", err.message));
      }
    });
}

// ---------- Controls ----------

async function newGame(color: "white" | "black") {
  gameId++;
  coachAbort?.abort();
  chess.reset();
  history.length = 0;
  playerColor = color;
  busy = false;
  board.set({ orientation: color, lastMove: undefined });
  judge.newGame();
  opponent.newGame();
  renderMoves();
  $("coach").innerHTML = "";
  $("coach").append(el("h2", undefined, "Your coach"), el("p", "muted", "Make a move to get feedback."));
  $("facts").innerHTML = "";
  $("lines").textContent = "";
  syncBoard();
  if (color === "black") {
    setStatus("Opponent is thinking…");
    await opponentMove(gameId);
  } else {
    setStatus("Your move.");
    analyseForPlayer();
  }
}

function takeBack() {
  if (busy) return;
  // Undo the opponent's reply (if any) and your last move.
  let undone = 0;
  while (history.length && undone < 2) {
    const last = history[history.length - 1];
    chess.undo();
    history.pop();
    undone++;
    if (last.color === playerColor[0]) break;
  }
  gameId++;
  syncBoard();
  renderMoves();
  setStatus("Your move.");
  analyseForPlayer();
}

$("new-white").addEventListener("click", () => newGame("white"));
$("new-black").addEventListener("click", () => newGame("black"));
$("undo").addEventListener("click", takeBack);

const strength = $<HTMLInputElement>("strength");
strength.value = String(skill);
$("strength-value").textContent = String(skill);
strength.addEventListener("input", () => {
  skill = Number(strength.value);
  $("strength-value").textContent = String(skill);
  localStorage.setItem("chesslearn.skill", String(skill));
  opponent.setOption("Skill Level", skill);
});

const dialog = $<HTMLDialogElement>("settings");
const depthInput = $<HTMLInputElement>("depth");
$("settings-btn").addEventListener("click", () => {
  $<HTMLInputElement>("coach-url").value = getCoachUrl();
  $<HTMLInputElement>("access-code").value = getAccessCode();
  depthInput.value = String(depth);
  $("depth-value").textContent = String(depth);
  dialog.showModal();
});
depthInput.addEventListener("input", () => ($("depth-value").textContent = depthInput.value));
$("settings-cancel").addEventListener("click", () => dialog.close("cancel"));
dialog.addEventListener("close", () => {
  // Save, and Enter pressed in any field, both close the dialog with "save".
  if (dialog.returnValue !== "save") return;
  saveCoachSettings($<HTMLInputElement>("coach-url").value, $<HTMLInputElement>("access-code").value);
  depth = Number(depthInput.value);
  localStorage.setItem("chesslearn.depth", String(depth));
  // Retry the last explanation so a corrected access code takes effect right away.
  if (lastRequest) requestExplanation(lastRequest.req, lastRequest.game);
});

// ---------- Start ----------

Promise.all([judge.whenReady(), opponent.whenReady()]).then(() => {
  opponent.setOption("Skill Level", skill);
  newGame("white");
});
