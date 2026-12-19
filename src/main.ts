import { Chess, SQUARES, type Square } from "chess.js";
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { Key } from "chessground/types";
import "chessground/assets/chessground.base.css";
import "chessground/assets/chessground.cburnett.css";
import "./style.css";
import { initTheme } from "./theme";
import { initSoundButton, playMoveSound } from "./sound";
import { markDailyNav } from "./learn/dailyNav";
import { clearResult, showResult, type GameResult } from "./celebrate";

import { Engine, type Analysis, type Score } from "./engine";
import { classify, describeScore, flip, formatScore, scoreToCp, winPct, type Verdict } from "./analysis";
import { buildMoveFacts, lineToSan } from "./facts";
import { buildHint, type Hint } from "./hint";
import { DEFAULT_LEVEL, LEVELS, pickMove } from "./levels";
import { choosePromotion, isPromotion, type PromoPiece } from "./promotion";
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
// Opponent level 1-8 (same settings as Lichess's computer levels, see levels.ts).
let level = Math.min(8, Math.max(1, Number(localStorage.getItem("chesslearn.level")) || DEFAULT_LEVEL));
let pendingBefore: Promise<Analysis> | null = null;
let gameId = 0; // bumps on new game / take back so stale async work is ignored
let coachAbort: AbortController | null = null;

interface PlyRecord {
  san: string;
  color: "w" | "b";
  verdict?: Verdict;
  /** Your own moves keep what is needed to judge them (now, or later in a review). */
  judge?: { fenBefore: string; fenAfter: string; uci: string; moveNumber: number; legalMoveCount: number; recent: string };
  req?: CoachRequest;
}
const history: PlyRecord[] = [];

// Focus mode: just play, no coaching (see "Focus mode" below).
let focusOn = localStorage.getItem("chesslearn.focus") === "on";
let reviewing = false;
const reviewBtn = $<HTMLButtonElement>("review-btn");
document.documentElement.classList.toggle("focus", focusOn);

// Hint state (see "Hints" below).
let hintLevel = 0;
let hintFen: string | null = null;
let hint: Hint | null = null;
const hintBtn = $<HTMLButtonElement>("hint");
const hintNote = $("hint-note");
const HINT_LABELS = ["💡 Hint", "💡 Which piece?", "💡 Show move", "💡 Show move"];

const board: Api = Chessground($("board"), {
  orientation: "white",
  movable: { free: false, color: "white", showDests: true },
  // Premoves are handled by our own queue below (so you can chain several).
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

let premovesOn = localStorage.getItem("chesslearn.premoves") === "on";

// ---------- Premove queue ----------
// While the opponent is to move you can plan a chain of moves ("take, take, take").
// The board shows the position as if your queued moves were already played (the
// opponent's pieces stay put). After each opponent reply the first queued move is
// played if it is still legal; otherwise the whole queue is dropped.

interface QueuedMove { from: Square; to: Square; san: string }
let premoveQueue: QueuedMove[] = [];
const MAX_PREMOVES = 8;

/** Same position, but with `color` to move (en passant cleared). */
function withTurn(fen: string, color: "w" | "b"): string {
  const p = fen.split(" ");
  p[1] = color;
  p[3] = "-";
  return p.join(" ");
}

/** The position after the queued moves, with you to move again. Trims moves that are no longer legal. */
function premovePosition(): Chess | null {
  const me = playerColor[0] as "w" | "b";
  let v: Chess;
  try {
    v = new Chess(withTurn(chess.fen(), me));
  } catch {
    return null;
  }
  const kept: QueuedMove[] = [];
  for (const q of premoveQueue) {
    try {
      const m = v.move({ from: q.from, to: q.to, promotion: "q" });
      kept.push({ ...q, san: m.san });
      v = new Chess(withTurn(v.fen(), me));
    } catch {
      break;
    }
  }
  premoveQueue = kept;
  return v;
}

function destsFor(pos: Chess): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const sq of SQUARES) {
    const ms = pos.moves({ square: sq, verbose: true });
    if (ms.length) dests.set(sq, ms.map((m) => m.to));
  }
  return dests;
}

function premoveHighlights(): Map<Key, string> {
  const h = new Map<Key, string>();
  for (const q of premoveQueue) {
    h.set(q.from, "current-premove");
    h.set(q.to, "current-premove");
  }
  return h;
}

function clearPremoves() {
  if (!premoveQueue.length) return;
  premoveQueue = [];
  syncBoard(board.state.lastMove as [string, string] | undefined);
}

function syncBoard(lastMove?: [string, string]) {
  updateReviewButton();
  if (hintFen !== chess.fen() && (hintFen || !hintNote.hidden)) resetHint();
  const over = chess.isGameOver();
  const myTurn = !busy && !over && chess.turn() === playerColor[0];
  // With premoves on, you can plan moves while the opponent is to move.
  const premoving = premovesOn && !over && !myTurn;
  if (!premovesOn || over) premoveQueue = [];
  const pos = premoving ? premovePosition() : null;
  const canQueue = !!pos && premoveQueue.length < MAX_PREMOVES;
  board.set({
    fen: pos ? pos.fen() : chess.fen(),
    turnColor: premoving ? playerColor : chess.turn() === "w" ? "white" : "black",
    check: !pos && chess.inCheck(),
    lastMove: lastMove as Key[] | undefined,
    movable: {
      color: myTurn || canQueue ? playerColor : undefined,
      dests: myTurn ? legalDests() : canQueue && pos ? destsFor(pos) : new Map(),
    },
    highlight: { custom: premoveHighlights() },
  });
  refreshPremoveNote();
}

/** Small note under the status while premoves are queued. */
function refreshPremoveNote() {
  const note = $("premove-note");
  note.hidden = premoveQueue.length === 0;
  if (premoveQueue.length) {
    const list = premoveQueue.map((q) => q.san).join(", ");
    note.textContent = `${premoveQueue.length === 1 ? "Premove" : "Premoves"} queued: ${list}. Right-click or click an empty square to cancel.`;
  }
}

function setStatus(text: string) {
  $("status").textContent = text;
  const dot = $("status-dot");
  dot.className = "status-dot" + (/thinking|Checking|Loading/.test(text) ? " busy" : gameOverText() ? " over" : "");
}

/** Update the eval bar. `score` is from the point of view of `pov`. */
function setEval(score: Score, pov: "w" | "b") {
  const white = pov === "w" ? score : flip(score);
  const pct = winPct(scoreToCp(white));
  $("eval-fill").style.height = `${pct}%`;
  $("eval-fill").parentElement!.classList.toggle("flipped", playerColor === "black");
  $("eval-fill").parentElement!.title = `Evaluation (White's view): ${formatScore(white)}`;
}

function gameOverText(): string | null {
  if (chess.isCheckmate()) return chess.turn() === playerColor[0] ? "Checkmate. Your opponent won this one." : "Checkmate. You won!";
  if (chess.isStalemate()) return "Stalemate. The game is a draw.";
  if (chess.isThreefoldRepetition()) return "Draw by repetition.";
  if (chess.isInsufficientMaterial()) return "Draw: not enough material to checkmate.";
  if (chess.isDraw()) return "The game is a draw.";
  return null;
}

function gameResult(): GameResult | null {
  if (chess.isCheckmate()) return chess.turn() === playerColor[0] ? "loss" : "win";
  if (chess.isGameOver()) return "draw";
  return null;
}

/** Celebrate a win, commiserate a loss: shown once, right after the final move. */
function announceResult() {
  const result = gameResult();
  if (!result) return;
  const msg =
    result === "win"
      ? "Checkmate! Great job. Want to try a harder level?"
      : result === "loss"
        ? "Your opponent won this one. Review the game to see where it turned."
        : (gameOverText() ?? "The game is a draw.");
  showResult(document.querySelector(".board-frame") as HTMLElement, result, msg, {
    playAgain: () => newGame(playerColor),
  });
}

function renderMoves() {
  const grid = $("moves");
  grid.innerHTML = "";
  if (!history.length) {
    grid.append(el("div", "moves-empty", "No moves yet."));
    return;
  }
  // When Black starts (after a take-back from a FEN), keep pairs aligned by colour.
  for (let i = 0; i < history.length; i += 2) {
    grid.append(el("div", "no", `${i / 2 + 1}.`));
    for (const ply of [history[i], history[i + 1]]) {
      const cell = el("div", "ply");
      if (ply) {
        if (ply.verdict) {
          cell.classList.add(`v-${ply.verdict.replace(" ", "-")}`);
          cell.title = VERDICT_TEXT[ply.verdict];
        }
        cell.append(el("span", "dot"), el("span", undefined, ply.san));
        if (ply.req && chess.isGameOver() && !busy && !reviewing) {
          cell.classList.add("clickable");
          cell.title = `${cell.title ? cell.title + ". " : ""}Click to see what the coach says`;
          cell.addEventListener("click", () => showReviewedMove(ply));
        }
        if (ply === history[history.length - 1]) cell.classList.add("last");
      }
      grid.append(cell);
    }
  }
  grid.scrollTop = grid.scrollHeight;
}

function analyseForPlayer() {
  if (focusOn) {
    pendingBefore = null;
    return;
  }
  // Start judging the current position right away, while the player thinks.
  const turn = chess.turn();
  const myGame = gameId;
  pendingBefore = judge.analyse(chess.fen(), { depth, multiPv: 3 });
  pendingBefore.then((a) => {
    if (myGame === gameId && a.lines[0]) setEval(a.lines[0].score, turn);
  });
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

/** Stockfish verdict + facts for one of your moves. Sets rec.verdict and rec.req. */
async function judgeMove(
  rec: PlyRecord,
  pending: Promise<Analysis> | null = null,
): Promise<{ req: CoachRequest; afterScore: Score }> {
  const j = rec.judge!;
  let before = await (pending ?? judge.analyse(j.fenBefore, { depth, multiPv: 3 }));
  if (before.fen !== j.fenBefore) before = await judge.analyse(j.fenBefore, { depth, multiPv: 3 });
  const afterPos = new Chess(j.fenAfter);
  let afterScore: Score;
  let replyLine: string[] = [];
  if (afterPos.isCheckmate()) afterScore = { cp: 10000 };
  else if (afterPos.isGameOver()) afterScore = { cp: 0 };
  else {
    const after = await judge.analyse(j.fenAfter, { depth });
    afterScore = flip(after.lines[0]?.score ?? { cp: 0 });
    replyLine = after.lines[0]?.pv ?? [];
  }
  const bestScore = before.lines[0]?.score ?? { cp: 0 };
  const { verdict, winPctLoss } = classify({
    bestScore,
    afterScore,
    playedBest: j.uci === before.bestMove,
    legalMoveCount: j.legalMoveCount,
  });
  const facts = buildMoveFacts({
    fenBefore: j.fenBefore,
    moveUci: j.uci,
    bestMoveUci: before.bestMove,
    bestLine: before.lines[0]?.pv ?? [],
    replyLine,
    bestMate: bestScore.mate,
    afterMate: afterScore.mate,
  });
  const alternatives = before.lines.slice(1).map((l) => ({
    san: lineToSan(j.fenBefore, l.pv, 1)[0] ?? l.pv[0],
    eval: describeScore(l.score),
  }));
  const req: CoachRequest = {
    playerColor,
    moveNumber: j.moveNumber,
    fenBefore: j.fenBefore,
    fenAfter: j.fenAfter,
    moveSan: rec.san,
    verdict,
    winChanceLost: Math.round(winPctLoss),
    evalBefore: describeScore(bestScore),
    evalAfter: describeScore(afterScore),
    bestMoveSan: facts.bestMoveSan,
    bestLine: facts.bestLineSan,
    replyLine: facts.replyLineSan,
    alternatives,
    facts: facts.facts,
    recentMoves: j.recent,
  };
  rec.verdict = verdict;
  rec.req = req;
  return { req, afterScore };
}

async function onUserMove(from: Square, to: Square, premovePromotion?: PromoPiece) {
  if (busy || chess.turn() !== playerColor[0]) {
    // Not your turn yet: add it to the premove queue.
    const pos = premovesOn ? premovePosition() : null;
    if (pos) {
      try {
        const m = pos.move({ from, to, promotion: "q" });
        premoveQueue.push({ from, to, san: m.san });
      } catch {
        /* not a legal plan; the board just snaps back */
      }
    }
    syncBoard(lastRealMove());
    return;
  }
  const myGame = gameId;
  const fenBefore = chess.fen();
  const legalMoveCount = chess.moves().length;
  const moveNumber = chess.moveNumber();
  // Queued premoves promote to a queen; a live move asks which piece you want.
  let promotion: PromoPiece | undefined = premovePromotion;
  if (!promotion && isPromotion(chess.get(from)?.type, to)) {
    const choice = await choosePromotion($("board"), to, playerColor, playerColor);
    if (!choice || myGame !== gameId) {
      syncBoard(lastRealMove());
      return;
    }
    promotion = choice;
  }
  let move;
  try {
    move = chess.move({ from, to, promotion });
  } catch {
    syncBoard();
    return;
  }
  playMoveSound(move, { check: chess.inCheck(), over: chess.isGameOver() });
  const uci = move.from + move.to + (move.promotion ?? "");
  const rec: PlyRecord = {
    san: move.san,
    color: move.color,
    judge: { fenBefore, fenAfter: chess.fen(), uci, moveNumber, legalMoveCount, recent: recentMovesText() },
  };
  history.push(rec);
  busy = true;
  syncBoard([from, to]);
  renderMoves();

  if (!focusOn) {
    setStatus("Checking your move…");
    showCoachLoading(move.san);
    const { req, afterScore } = await judgeMove(rec, pendingBefore);
    if (myGame !== gameId) return;
    setEval(afterScore, playerColor[0] as "w" | "b");
    renderMoves();
    renderVerdict(req);
    renderFacts(req);
    requestExplanation(req, myGame);
  }

  // Let the opponent reply.
  const over = gameOverText();
  if (over) {
    busy = false;
    syncBoard([from, to]);
    setStatus(over);
    announceResult();
    return;
  }
  setStatus("Opponent is thinking…");
  await opponentMove(myGame);
}

async function opponentMove(myGame: number) {
  busy = true;
  syncBoard();
  const L = LEVELS[level - 1];
  const started = performance.now();
  const result = await opponent.analyse(chess.fen(), { depth: L.depth, movetimeMs: L.movetimeMs, multiPv: 4 });
  let pick = pickMove(result.lines, L.skill) ?? result.bestMove;
  if (L.randomRate && Math.random() < L.randomRate) {
    const all = chess.moves({ verbose: true });
    const r = all[Math.floor(Math.random() * all.length)];
    if (r) pick = r.from + r.to + (r.promotion ?? "");
  }
  // Low levels answer in a few milliseconds; a short pause feels more natural.
  const wait = 350 - (performance.now() - started);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  if (myGame !== gameId) return;
  if (pick) {
    const m = chess.move({
      from: pick.slice(0, 2),
      to: pick.slice(2, 4),
      promotion: pick[4] || undefined,
    });
    playMoveSound(m, { check: chess.inCheck(), over: chess.isGameOver() });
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
    announceResult();
    return;
  }
  setStatus("Your move.");
  analyseForPlayer();
  playNextPremove();
}

/** Real last move, for the board highlight. */
function lastRealMove(): [string, string] | undefined {
  const h = chess.history({ verbose: true });
  const m = h[h.length - 1];
  return m ? [m.from, m.to] : undefined;
}

function playNextPremove() {
  const next = premoveQueue.shift();
  if (!next) return;
  const legal = chess.moves({ square: next.from, verbose: true }).some((m) => m.to === next.to);
  if (!legal) {
    premoveQueue = [];
    syncBoard(lastRealMove());
    setStatus("Premoves canceled: your next one isn't legal any more. Your move.");
    return;
  }
  // Through the normal move handler, so it gets judged and coached too.
  onUserMove(next.from, next.to, "q");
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

const VERDICT_ICON: Record<Verdict, string> = {
  best: "★",
  good: "✓",
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
  "only move": "□",
};

function verdictClass(v: string) {
  return `v-${v.replace(" ", "-")}`;
}

function typing(text: string) {
  const p = el("p", "muted");
  const dots = el("span", "typing");
  dots.append(el("i"), el("i"), el("i"));
  p.append(dots, document.createTextNode(text));
  return p;
}

function showCoachEmpty() {
  const box = $("coach");
  box.className = "panel coach coach-empty";
  box.innerHTML = "";
  box.append(
    el("p", "big", "Your coach is ready"),
    el("p", undefined, "Make a move. Stockfish will judge it, and you'll see what was good, what went wrong, the better move, and what to watch for next."),
  );
}

function showCoachLoading(san: string) {
  const box = $("coach");
  box.className = "panel coach";
  box.innerHTML = "";
  const head = el("div", "verdict-row");
  const icon = el("span", "verdict-icon", "…");
  icon.style.background = "var(--w-10)";
  icon.style.color = "var(--muted)";
  const text = el("div", "verdict-text");
  text.append(el("span", "verdict-label muted", "Checking"), el("h2", "verdict-move", san));
  head.append(icon, text);
  box.append(head, el("div", "ai"));
  box.lastElementChild!.append(typing("Stockfish is analysing your move…"));
}

function renderVerdict(req: CoachRequest) {
  const box = $("coach");
  const v = req.verdict as Verdict;
  box.className = `panel coach ${verdictClass(v)}`;
  box.innerHTML = "";
  const head = el("div", "verdict-row");
  const text = el("div", "verdict-text");
  text.append(el("span", "verdict-label", VERDICT_TEXT[v]), el("h2", "verdict-move", req.moveSan));
  head.append(el("span", "verdict-icon", VERDICT_ICON[v]), text);
  box.append(head);

  const chips = el("div", "chips");
  const chip = (label: string, value: string) => {
    const c = el("span", "chip");
    c.append(document.createTextNode(`${label} `), el("b", undefined, value));
    return c;
  };
  chips.append(chip("Before:", req.evalBefore), chip("After:", req.evalAfter));
  if (req.bestMoveSan && req.bestMoveSan !== req.moveSan) chips.append(chip("Best:", req.bestMoveSan));
  box.append(chips);

  const ai = el("div", "ai");
  ai.id = "ai";
  box.append(ai);

  const lesson = suggestLesson(req);
  if (lesson) {
    const a = el("a", "practice-link", `📘 Practice this: ${lesson.title} →`) as HTMLAnchorElement;
    a.href = `/learn.html#/lesson/${lesson.id}`;
    box.append(a);
  }
}

/** After a mistake, point to the lesson that trains that exact skill. */
function suggestLesson(req: CoachRequest): { id: string; title: string } | null {
  if (req.verdict !== "mistake" && req.verdict !== "blunder") return null;
  const facts = req.facts.join(" ");
  if (/engine's best reply[^.]*forks/.test(facts)) return { id: "tactics-fork", title: "Forks" };
  if (/You did not take it/.test(facts)) return { id: "hanging-free", title: "Free pieces" };
  if (/can be taken|undefended/.test(facts)) return { id: "hanging-check", title: "The blunder check" };
  if (/engine's best move here[^.]*forks/.test(facts)) return { id: "tactics-fork", title: "Forks" };
  return null;
}

function renderFacts(req: CoachRequest) {
  const ul = $("facts");
  ul.innerHTML = "";
  for (const f of req.facts) ul.append(el("li", undefined, f));
  const lines = $("lines");
  lines.textContent = "";
  const line = (label: string, value: string) => {
    const d = el("div");
    d.append(el("span", undefined, `${label} `), document.createTextNode(value));
    return d;
  };
  if (req.bestLine) lines.append(line("Best line:", req.bestLine));
  if (req.replyLine) lines.append(line("After your move:", req.replyLine));
}

function renderExplanation(x: CoachExplanation) {
  const ai = $("ai");
  if (!ai) return;
  ai.innerHTML = "";
  ai.append(el("p", "headline", x.headline));
  const sections: [string, string, string][] = [
    ["🧠", "The idea", x.idea],
    ["💡", "Better move", x.betterMove],
    ["📌", "Remember", x.principle],
    ["👀", "Next", x.plan],
  ];
  for (const [icon, title, body] of sections) {
    if (!body || !body.trim()) continue;
    const s = el("section", "ai-section");
    const content = el("div");
    content.append(el("h4", undefined, title), el("p", undefined, body));
    s.append(el("span", "ico", icon), content);
    ai.append(s);
  }
}

let lastRequest: { req: CoachRequest; game: number } | null = null;

function requestExplanation(req: CoachRequest, myGame: number) {
  lastRequest = { req, game: myGame };
  const ai = $("ai");
  if (ai) {
    ai.innerHTML = "";
    ai.append(typing("Your coach is writing an explanation…"));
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
  clearResult();
  reviewing = false;
  document.documentElement.classList.toggle("focus", focusOn);
  coachAbort?.abort();
  premoveQueue = [];
  chess.reset();
  history.length = 0;
  playerColor = color;
  busy = false;
  board.set({ orientation: color, lastMove: undefined });
  judge.newGame();
  opponent.newGame();
  renderMoves();
  showCoachEmpty();
  setEval({ cp: 20 }, "w");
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
  premoveQueue = [];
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
  clearResult();
  syncBoard();
  renderMoves();
  setStatus("Your move.");
  analyseForPlayer();
}

$("new-white").addEventListener("click", () => newGame("white"));
$("new-black").addEventListener("click", () => newGame("black"));
$("undo").addEventListener("click", takeBack);

const strength = $<HTMLInputElement>("strength");
const showLevel = () => {
  $("strength-value").textContent = `Level ${level} · ${LEVELS[level - 1].rating}`;
  strength.title = `Level ${level}: plays at ${LEVELS[level - 1].rating} rating, like Lichess's Stockfish level ${level}`;
};
strength.value = String(level);
showLevel();
strength.addEventListener("input", () => {
  level = Number(strength.value);
  showLevel();
  localStorage.setItem("chesslearn.level", String(level));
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

// ---------- Premoves ----------

const premoveToggle = $<HTMLInputElement>("premove-toggle");
premoveToggle.checked = premovesOn;
premoveToggle.addEventListener("change", () => {
  premovesOn = premoveToggle.checked;
  localStorage.setItem("chesslearn.premoves", premovesOn ? "on" : "off");
  syncBoard(lastRealMove());
});

// Cancel premoves with a right-click (a right-drag still draws an arrow),
// or a left-click/tap on a square you can't move from.
const boardEl = $("board");
let rightDown: [number, number] | null = null;
boardEl.addEventListener(
  "pointerdown",
  (e) => {
    if (e.button === 2) {
      rightDown = [e.clientX, e.clientY];
      return;
    }
    if (e.button !== 0 || !premoveQueue.length || board.state.selected) return;
    const key = board.getKeyAtDomPos([e.clientX, e.clientY]);
    const piece = key ? board.state.pieces.get(key) : undefined;
    if (!piece || piece.color !== playerColor) clearPremoves();
  },
  true,
);
window.addEventListener("pointerup", (e) => {
  if (e.button !== 2 || !rightDown) return;
  const moved = Math.hypot(e.clientX - rightDown[0], e.clientY - rightDown[1]);
  rightDown = null;
  if (moved < 6) clearPremoves();
});

// ---------- Hints ----------
// Three presses: the idea, then the piece, then the move. Built from Stockfish's
// best line and board facts only.


function resetHint() {
  hintLevel = 0;
  hintFen = null;
  hint = null;
  hintNote.hidden = true;
  hintBtn.textContent = HINT_LABELS[0];
  hintBtn.disabled = false;
  board.setAutoShapes([]);
}

async function showHint() {
  const myTurn = !busy && !chess.isGameOver() && chess.turn() === playerColor[0];
  if (!myTurn) {
    hintNote.hidden = false;
    hintNote.textContent = chess.isGameOver() ? "The game is over." : "Wait for your turn, then ask for a hint.";
    return;
  }
  const fen = chess.fen();
  if (hintFen !== fen || !hint) {
    hintNote.hidden = false;
    hintNote.textContent = "Thinking about a hint…";
    let a = await (pendingBefore ?? judge.analyse(fen, { depth, multiPv: 3 }));
    if (a.fen !== fen) a = await judge.analyse(fen, { depth, multiPv: 3 });
    if (chess.fen() !== fen) return;
    const best = a.lines[0];
    hint = best ? buildHint(fen, best.pv, best.score) : null;
    hintFen = fen;
    hintLevel = 0;
    if (!hint) {
      hintNote.textContent = "No hint available here.";
      return;
    }
  }
  hintLevel = Math.min(hintLevel + 1, 3);
  const h = hint!;
  const lines = [h.idea, h.piece, h.move].slice(0, hintLevel);
  hintNote.hidden = false;
  hintNote.textContent = lines.join(" ");
  if (hintLevel === 2) board.setAutoShapes([{ orig: h.from, brush: "green" }]);
  if (hintLevel === 3) board.setAutoShapes([{ orig: h.from, dest: h.to, brush: "green" }]);
  hintBtn.textContent = HINT_LABELS[hintLevel];
  hintBtn.disabled = hintLevel >= 3;
}

hintBtn.addEventListener("click", showHint);

// ---------- Focus mode + game review ----------

const focusToggle = $<HTMLInputElement>("focus-toggle");
focusToggle.checked = focusOn;
focusToggle.addEventListener("change", () => {
  focusOn = focusToggle.checked;
  localStorage.setItem("chesslearn.focus", focusOn ? "on" : "off");
  document.documentElement.classList.toggle("focus", focusOn);
  if (focusOn) {
    coachAbort?.abort();
    resetHint();
  } else if (!busy && !chess.isGameOver() && chess.turn() === playerColor[0]) {
    analyseForPlayer();
  }
  updateReviewButton();
});

function updateReviewButton() {
  const unjudged = history.some((r) => r.judge && !r.verdict);
  reviewBtn.hidden = !(chess.isGameOver() && unjudged && !reviewing);
}

async function reviewGame() {
  const myGame = gameId;
  const todo = history.filter((r) => r.judge && !r.verdict);
  if (!todo.length) return;
  reviewing = true;
  updateReviewButton();
  document.documentElement.classList.remove("focus");
  const box = $("coach");
  box.className = "panel coach";
  box.innerHTML = "";
  box.append(typing("Stockfish is going through your moves…"));
  for (let i = 0; i < todo.length; i++) {
    setStatus(`Reviewing your move ${i + 1} of ${todo.length}…`);
    await judgeMove(todo[i]);
    if (myGame !== gameId) return;
    renderMoves();
  }
  reviewing = false;
  renderMoves();
  updateReviewButton();
  setStatus(`${gameOverText() ?? "Game over."} Review done.`);
  showReviewSummary();
}

function showReviewSummary() {
  const mine = history.filter((r) => r.req);
  const count = (v: Verdict) => mine.filter((r) => r.verdict === v).length;
  const box = $("coach");
  box.className = "panel coach coach-empty";
  box.innerHTML = "";
  const names: [Verdict, string, string][] = [
    ["best", "best move", "best moves"],
    ["only move", "only move", "only moves"],
    ["good", "good move", "good moves"],
    ["inaccuracy", "inaccuracy", "inaccuracies"],
    ["mistake", "mistake", "mistakes"],
    ["blunder", "blunder", "blunders"],
  ];
  const parts = names
    .map(([v, one, many]) => [count(v), one, many] as const)
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  box.append(
    el("p", "big", "Game review"),
    el("p", undefined, `Your ${mine.length} moves: ${parts.join(", ")}.`),
    el("p", undefined, "Click any of your moves in the move list to see the position and what your coach says about it."),
  );
}

function showReviewedMove(rec: PlyRecord) {
  const req = rec.req!;
  const j = rec.judge!;
  board.set({ fen: j.fenAfter, lastMove: [j.uci.slice(0, 2), j.uci.slice(2, 4)] as Key[], check: new Chess(j.fenAfter).inCheck() });
  renderVerdict(req);
  renderFacts(req);
  requestExplanation(req, gameId);
}

reviewBtn.addEventListener("click", reviewGame);

// ---------- Light / dark mode ----------

initTheme($("theme-btn"));
initSoundButton($("sound-btn"));
markDailyNav();

// ---------- Start ----------

Promise.all([judge.whenReady(), opponent.whenReady()]).then(() => {
  newGame("white");
});
