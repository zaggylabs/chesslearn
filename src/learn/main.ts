import { Chess, type Square } from "chess.js";
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { Key } from "chessground/types";
import type { DrawShape } from "chessground/draw";
import "chessground/assets/chessground.base.css";
import "chessground/assets/chessground.cburnett.css";
import "../style.css";
import "./learn.css";

import { initTheme } from "../theme";
import { initSoundButton, playMoveSound, playSound } from "../sound";
import { choosePromotion, isPromotion } from "../promotion";
import { describePiece, hangingPieces } from "../facts";
import { LESSONS, UNITS, findLesson } from "./curriculum";
import { doneCount, isDone, markDone, nextLessonId, savedStep, saveStep } from "./progress";
import { alternatives, blackPieceCount, collectMinMoves, isAccepted, looseBoard, moveToUci, playUci, whiteAgain } from "./puzzle";
import type { CollectStep, Lesson, Mark, MoveStep, QuizStep, Step, Unit } from "./types";
import type { DailyPuzzle } from "./dailyPuzzles";
import { markDailyNav } from "./dailyNav";
import { bestStreak, currentStreak, dateKey, loadDays, puzzleFor, puzzleNumber, untilTomorrow, updateDay, addDays } from "./daily";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const root = document.getElementById("learn")!;

initTheme(document.getElementById("theme-btn")!);
initSoundButton(document.getElementById("sound-btn")!);

// ---------- Small DOM helpers ----------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", `btn ${className}`, label);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

/** Lesson text: paragraphs split on blank lines, **bold** allowed, everything else is plain text. */
function richText(text: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const para of text.split(/\n\n+/)) {
    const p = el("p");
    para.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (part.startsWith("**") && part.endsWith("**")) p.append(el("strong", undefined, part.slice(2, -2)));
      else if (part) p.append(document.createTextNode(part));
    });
    frag.append(p);
  }
  return frag;
}

function lessonHref(id: string) {
  return `#/lesson/${id}`;
}

// ---------- Path (the list of units) ----------

function renderPath() {
  board?.destroy();
  board = null;
  root.innerHTML = "";
  root.className = "learn path";

  const allIds = LESSONS.map((l) => l.id);
  const done = doneCount(allIds);
  const next = nextLessonId();
  const nextLesson = next ? findLesson(next) : null;

  const hero = el("section", "panel hero");
  const heroText = el("div", "hero-text");
  heroText.append(
    el("p", "eyebrow", "Your learning path"),
    el("h2", "hero-title", "Learn chess, one step at a time"),
    el(
      "p",
      "hero-sub",
      "Start from zero. Each lesson is a few minutes of reading and practice on the board. Most beginner games are lost to loose pieces, so the path starts there before openings.",
    ),
  );
  const bar = el("div", "progress");
  const fill = el("div", "progress-fill");
  fill.style.width = `${Math.round((done / allIds.length) * 100)}%`;
  bar.append(fill);
  heroText.append(bar, el("p", "progress-label", `${done} of ${allIds.length} lessons done`));
  const heroAction = el("div", "hero-action");
  if (nextLesson) {
    const a = el("a", "btn primary big-btn", done ? "Continue" : "Start lesson 1");
    a.href = lessonHref(nextLesson.lesson.id);
    heroAction.append(a, el("span", "hero-next", nextLesson.lesson.title));
  } else {
    heroAction.append(el("span", "hero-next", "You've finished every lesson so far. More are coming!"));
  }
  hero.append(heroText, heroAction);
  root.append(hero, dailyCard());

  const list = el("ol", "units");
  UNITS.forEach((unit, i) => list.append(unitCard(unit, i + 1, next)));
  root.append(list);
}

function unitCard(unit: Unit, n: number, next: string | null): HTMLLIElement {
  const li = el("li", `unit${unit.comingSoon ? " soon" : ""}`);
  const ids = unit.lessons.map((l) => l.id);
  const done = doneCount(ids);
  if (ids.length && done === ids.length) li.classList.add("complete");

  const head = el("div", "unit-head");
  const badge = el("span", "unit-badge", String(n));
  const titles = el("div", "unit-titles");
  const title = el("h3", "unit-title");
  title.append(el("span", "unit-icon", unit.icon), document.createTextNode(unit.title));
  titles.append(title, el("p", "unit-blurb", unit.blurb));
  head.append(badge, titles);
  head.append(el("span", "unit-count", unit.comingSoon ? "Coming soon" : `${done}/${ids.length}`));
  li.append(head);

  if (unit.lessons.length) {
    const lessons = el("div", "lesson-list");
    for (const lesson of unit.lessons) {
      const a = el("a", "lesson-row");
      a.href = lessonHref(lesson.id);
      const finished = isDone(lesson.id);
      if (finished) a.classList.add("done");
      if (lesson.id === next) a.classList.add("next");
      const check = el("span", "lesson-check", finished ? "✓" : "");
      const text = el("span", "lesson-text");
      text.append(el("span", "lesson-title", lesson.title), el("span", "lesson-summary", lesson.summary));
      a.append(check, text);
      if (lesson.id === next) a.append(el("span", "lesson-tag", "Up next"));
      lessons.append(a);
    }
    li.append(lessons);
  }
  return li;
}

// ---------- Lesson ----------

let board: Api | null = null;

interface LessonState {
  unit: Unit;
  lesson: Lesson;
  step: number;
  maxStep: number;
  /** The player finished the current step (puzzle solved, quiz answered, or read). */
  complete: boolean;
}
let state: LessonState | null = null;
// Bumped whenever the step changes, so delayed actions from an old step do nothing.
let stepToken = 0;

const ui = {
  boardEl: null as HTMLElement | null,
  status: null as HTMLElement | null,
  statusDot: null as HTMLElement | null,
  body: null as HTMLElement | null,
  feedback: null as HTMLElement | null,
  actions: null as HTMLElement | null,
  dots: null as HTMLElement | null,
  panel: null as HTMLElement | null,
};

function renderLesson(id: string) {
  const found = findLesson(id);
  if (!found) {
    location.hash = "";
    return;
  }
  buildLayout("← All lessons", found.unit.title, found.lesson.title);
  const start = Math.min(savedStep(id), found.lesson.steps.length - 1);
  state = { unit: found.unit, lesson: found.lesson, step: start, maxStep: start, complete: false };
  showStep();
  window.scrollTo({ top: 0 });
}

/** Board on the left, a panel on the right: shared by lessons and the daily puzzle. */
function buildLayout(backLabel: string, crumb: string, heading: string, extraClass = "") {
  board?.destroy();
  root.innerHTML = "";
  root.className = `learn lesson layout ${extraClass}`.trim();

  const boardCol = el("section", "board-col");
  const frame = el("div", "board-frame lesson-frame");
  const boardEl = el("div");
  boardEl.id = "board";
  frame.append(boardEl);
  const statusRow = el("div", "status-row");
  const dot = el("span", "status-dot");
  const status = el("p", "status");
  statusRow.append(dot, status);
  boardCol.append(frame, statusRow);

  const col = el("section", "coach-col");
  const panel = el("div", "panel lesson-panel");
  const crumbs = el("div", "crumbs");
  const back = el("a", "back-link", backLabel);
  back.href = "#/";
  crumbs.append(back, el("span", "crumb-unit", crumb));
  const title = el("h2", "lesson-heading", heading);
  const dots = el("div", "step-dots");
  const body = el("div", "step-body");
  const feedback = el("div", "feedback");
  feedback.setAttribute("aria-live", "polite");
  const actions = el("div", "step-actions");
  panel.append(crumbs, title, dots, body, feedback, actions);
  col.append(panel);
  root.append(boardCol, col);

  Object.assign(ui, { boardEl, status, statusDot: dot, body, feedback, actions, dots, panel });

  board = Chessground(boardEl, {
    fen: START,
    movable: { free: false, color: undefined, showDests: true },
    premovable: { enabled: false },
    draggable: { showGhost: true },
    animation: { duration: 220 },
    drawable: { enabled: false, visible: true },
  });
}

function setStatus(text: string, mode: "turn" | "ok" | "info" | "bad" = "info") {
  ui.status!.textContent = text;
  ui.statusDot!.className = `status-dot dot-${mode}`;
}

function setFeedback(kind: "ok" | "bad" | "hint" | null, text?: string) {
  const f = ui.feedback!;
  f.className = "feedback" + (kind ? ` show ${kind}` : "");
  f.innerHTML = "";
  if (kind && text) {
    const icon = kind === "ok" ? "✓" : kind === "bad" ? "✗" : "💡";
    f.append(el("span", "fb-icon", icon));
    const t = el("div", "fb-text");
    t.append(richText(text));
    f.append(t);
  }
}

function shapes(marks: Mark[] = []): DrawShape[] {
  return marks.map((m) => ({ orig: m.orig as Key, dest: m.dest as Key | undefined, brush: m.brush ?? "green" }));
}

function renderDots() {
  const s = state!;
  const dots = ui.dots!;
  dots.innerHTML = "";
  s.lesson.steps.forEach((step, i) => {
    const d = el("button", "step-dot");
    d.type = "button";
    d.title = `Step ${i + 1}`;
    d.setAttribute("aria-label", `Step ${i + 1}${step.type === "explain" ? "" : " (practice)"}`);
    if (step.type !== "explain") d.classList.add("practice");
    if (i < s.step || (i === s.step && s.complete)) d.classList.add("done");
    if (i === s.step) d.classList.add("current");
    if (i <= s.maxStep && i !== s.step) d.addEventListener("click", () => goTo(i));
    else d.disabled = i !== s.step;
    dots.append(d);
  });
}

function goTo(i: number) {
  const s = state!;
  s.step = i;
  s.maxStep = Math.max(s.maxStep, i);
  saveStep(s.lesson.id, i);
  showStep();
}

function showStep() {
  const s = state!;
  stepToken++;
  s.complete = false;
  const step = s.lesson.steps[s.step];
  ui.body!.innerHTML = "";
  ui.body!.append(el("p", "step-kind", stepKindLabel(step)));
  ui.body!.append(richText(step.text));
  setFeedback(null);
  ui.boardEl!.classList.toggle("dimmed", !step.fen);
  board!.set({ lastMove: undefined, check: false });

  if (step.type === "explain") explainStep(step);
  else if (step.type === "quiz") quizStep(step);
  else if (step.type === "move") moveStep(step);
  else collectStep(step);
  renderDots();
}

function stepKindLabel(step: Step): string {
  if (step.type === "explain") return "Learn";
  if (step.type === "quiz") return "Question";
  if (step.type === "collect") return "Practice";
  return "Puzzle";
}

function showPosition(fen: string, marks?: Mark[], orientation: "white" | "black" = "white") {
  board!.set({
    fen,
    orientation,
    turnColor: fen.split(" ")[1] === "b" ? "black" : "white",
    movable: { color: undefined, dests: new Map() },
    drawable: { autoShapes: shapes(marks) },
  });
}

/** Actions row: Back on the left; the rest on the right. */
function setActions(...buttons: HTMLElement[]) {
  const s = state;
  const a = ui.actions!;
  a.innerHTML = "";
  const left = el("div", "actions-left");
  if (s && s.step > 0) left.append(button("← Back", "ghost", () => goTo(s.step - 1)));
  const right = el("div", "actions-right");
  right.append(...buttons);
  a.append(left, right);
}

function nextButton(label = "Next →"): HTMLButtonElement {
  const s = state!;
  const last = s.step === s.lesson.steps.length - 1;
  return button(last ? "Finish lesson ✓" : label, "primary", () => {
    if (last) finishLesson();
    else goTo(s.step + 1);
  });
}

function completeStep() {
  if (!state) return;
  state.complete = true;
  renderDots();
}

// --- Explain

function explainStep(step: Step) {
  showPosition(step.fen ?? START, step.marks, step.orientation);
  setStatus(step.fen ? "Look at the board" : "Read, then press Next", "info");
  completeStep();
  setActions(nextButton());
}

// --- Quiz

function quizStep(step: QuizStep) {
  showPosition(step.fen ?? START, step.marks, step.orientation);
  setStatus("Pick an answer", "turn");
  const opts = el("div", "quiz-options");
  for (const opt of step.options) {
    const b = button(opt.label, "quiz-option", () => {
      if (state!.complete) return;
      if (opt.correct) {
        b.classList.add("right");
        opts.querySelectorAll("button").forEach((x) => ((x as HTMLButtonElement).disabled = true));
        setFeedback("ok", opt.why);
        setStatus("Correct!", "ok");
        playSound("success");
        completeStep();
        setActions(nextButton());
      } else {
        b.classList.add("wrong");
        b.disabled = true;
        setFeedback("bad", opt.why);
        setStatus("Not quite. Try another answer", "bad");
        playSound("wrong");
      }
    });
    opts.append(b);
  }
  ui.body!.append(opts);
  setActions();
}

// --- Move puzzle

/** Ask which piece to promote to ("" when it isn't a promotion, null when cancelled). */
async function promotionFor(chess: Chess, from: Square, to: Square): Promise<string | null> {
  const p = chess.get(from);
  if (!p || !isPromotion(p.type, to)) return "";
  const color = p.color === "w" ? "white" : "black";
  return choosePromotion(ui.boardEl!, to, color, board!.state.orientation);
}

function legalDests(chess: Chess): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const m of chess.moves({ verbose: true })) {
    const list = dests.get(m.from as Key) ?? [];
    if (!list.includes(m.to as Key)) list.push(m.to as Key);
    dests.set(m.from as Key, list);
  }
  return dests;
}

/** Lets the daily puzzle reuse the lesson puzzle board with its own scoring and ending. */
interface MoveHooks {
  onSolved?: (helped: boolean, mistakes: number, hints: number) => void;
  onShowAnswer?: () => void;
  onMistake?: () => void;
  onHint?: () => void;
}

function moveStep(step: MoveStep, hooks: MoveHooks = {}) {
  const token = stepToken;
  const chess = new Chess(step.fen);
  const me = chess.turn() === "w" ? "white" : "black";
  const orientation = step.orientation ?? me;
  let ply = 0;
  let mistakes = 0;
  let hintsUsed = 0;

  const yourTurn = () => {
    board!.set({
      fen: chess.fen(),
      turnColor: me,
      check: chess.inCheck(),
      movable: { color: me, dests: legalDests(chess) },
    });
    setStatus(`Your move (${me === "white" ? "White" : "Black"})`, "turn");
  };

  const reset = () => {
    chess.load(step.fen);
    ply = 0;
    board!.set({ lastMove: step.lastMove as Key[] | undefined });
    yourTurn();
  };

  const solved = (helped: boolean) => {
    board!.set({ movable: { color: undefined, dests: new Map() }, check: chess.inCheck() });
    if (!helped) setTimeout(() => playSound("success"), 150);
    if (hooks.onSolved) return hooks.onSolved(helped, mistakes, hintsUsed);
    setStatus(helped ? "Solution shown" : "Solved!", "ok");
    setFeedback("ok", helped ? `Here's the answer. ${step.success}` : step.success);
    completeStep();
    setActions(button("↺ Try again", "ghost", () => showStep()), nextButton());
  };

  const showAnswer = () => {
    hooks.onShowAnswer?.();
    const myToken = ++stepToken;
    chess.load(step.fen);
    board!.set({ fen: chess.fen(), lastMove: undefined, movable: { color: undefined, dests: new Map() } });
    setFeedback(null);
    setStatus("Watch the solution…", "info");
    let i = 0;
    const playNext = () => {
      if (myToken !== stepToken) return;
      if (i >= step.solution.length) return solved(true);
      const m = playUci(chess, alternatives(step.solution[i])[0])!;
      board!.move(m.from as Key, m.to as Key);
      playMoveSound(m, { check: chess.inCheck() });
      board!.set({ fen: chess.fen(), check: chess.inCheck() });
      i++;
      setTimeout(playNext, 800);
    };
    setTimeout(playNext, 500);
  };

  // A daily puzzle has a gentle nudge first, then the real hint.
  const hints = "nudge" in step ? [(step as DailyPuzzle).nudge, step.hint] : [step.hint];
  const hintBtn = button("💡 Hint", "ghost", () => {
    const i = Math.min(hintsUsed, hints.length - 1);
    if (hintsUsed < hints.length) {
      hintsUsed++;
      hooks.onHint?.();
    }
    setFeedback("hint", hints.length > 1 ? `**Hint ${i + 1} of ${hints.length}:** ${hints[i]}` : hints[i]);
    if (hintsUsed < hints.length) hintBtn.textContent = "💡 Another hint";
  });
  const answerBtn = button("Show answer", "ghost", showAnswer);
  setActions(hintBtn, answerBtn);

  board!.set({
    orientation,
    drawable: { autoShapes: shapes(step.marks) },
    movable: {
      events: {
        after: async (orig, dest) => {
          if (token !== stepToken) return;
          const from = orig as Square;
          const to = dest as Square;
          const promo = await promotionFor(chess, from, to);
          if (token !== stepToken) return;
          if (promo === null) {
            board!.set({ fen: chess.fen() });
            return yourTurn();
          }
          const m = playUci(chess, from + to + promo);
          if (!m) return yourTurn();
          playMoveSound(m, { check: chess.inCheck() });
          if (m.promotion) board!.set({ fen: chess.fen() });
          if (isAccepted(step, ply, moveToUci(m), chess)) {
            if (ply >= step.solution.length - 1 || (step.goal === "mate" && chess.isCheckmate())) return solved(false);
            ply++;
            board!.set({ movable: { color: undefined, dests: new Map() }, check: chess.inCheck() });
            setFeedback("ok", "Good move! Keep going.");
            setStatus("Opponent is replying…", "info");
            setTimeout(() => {
              if (token !== stepToken) return;
              const reply = playUci(chess, step.solution[ply])!;
              board!.move(reply.from as Key, reply.to as Key);
              playMoveSound(reply, { check: chess.inCheck() });
              board!.set({ fen: chess.fen(), check: chess.inCheck() });
              ply++;
              yourTurn();
            }, 550);
            return;
          }
          // Wrong: explain, then put the piece back.
          mistakes++;
          hooks.onMistake?.();
          board!.set({ movable: { color: undefined, dests: new Map() }, check: chess.inCheck() });
          const note = wrongNote(step, chess, m.san, ply === 0 ? step.wrong?.[moveToUci(m)] : undefined);
          setTimeout(() => playSound("wrong"), 120);
          setFeedback("bad", mistakes >= 2 && !step.wrong?.[moveToUci(m)] ? `${note}\n\n**Hint:** ${step.hint}` : note);
          setStatus("Not this time. Try again", "bad");
          setTimeout(() => {
            if (token !== stepToken) return;
            chess.undo();
            board!.set({ fen: chess.fen(), lastMove: ply === 0 ? (step.lastMove as Key[] | undefined) : undefined });
            yourTurn();
          }, 900);
        },
      },
    },
  });
  reset();
}

/** Explain a wrong move without an engine: a written note, or a fact we can see on the board. */
function wrongNote(step: MoveStep, after: Chess, san: string, written?: string): string {
  if (written) return `**${san}?** ${written}`;
  if (step.goal === "mate") {
    return after.inCheck()
      ? `**${san}** is check, but the king can still escape. Look for a check that leaves no way out.`
      : `**${san}** isn't checkmate. A checkmate must attack the king.`;
  }
  const mover = after.turn() === "w" ? "b" : "w";
  const moved = after.history({ verbose: true }).at(-1)!;
  const hung = hangingPieces(after, mover).find((h) => h.square === moved.to);
  if (hung) return `**${san}?** Careful: your ${describePiece(hung.type, hung.square)} could be captured there. There's a better move.`;
  return `**${san}** isn't the move we're looking for. Try again.`;
}

// --- Collect drill

function collectStep(step: CollectStep) {
  const token = stepToken;
  let chess = looseBoard(step.fen);
  let moves = 0;
  const best = collectMinMoves(step.fen);

  const yourTurn = () => {
    board!.set({ fen: chess.fen(), turnColor: "white", movable: { color: "white", dests: legalDests(chess) } });
    const left = blackPieceCount(chess);
    setStatus(`${left} to capture`, "turn");
  };
  const reset = () => {
    chess = looseBoard(step.fen);
    moves = 0;
    setFeedback(null);
    board!.set({ lastMove: undefined });
    yourTurn();
  };

  setActions(button("💡 Hint", "ghost", () => setFeedback("hint", step.hint)), button("↺ Start over", "ghost", reset));
  board!.set({
    orientation: "white",
    drawable: { autoShapes: shapes(step.marks) },
    movable: {
      events: {
        after: (orig, dest) => {
          if (token !== stepToken) return;
          const m = playUci(chess, orig + dest);
          if (!m) return yourTurn();
          playMoveSound(m);
          moves++;
          chess = whiteAgain(chess);
          if (blackPieceCount(chess) === 0) {
            board!.set({ fen: chess.fen(), movable: { color: undefined, dests: new Map() } });
            setStatus(`Done in ${moves} move${moves === 1 ? "" : "s"}`, "ok");
            setTimeout(() => playSound("success"), 150);
            const extra = best !== null && moves > best ? `\n\nYou used ${moves} moves. It can be done in ${best}. Want to try for that?` : "";
            setFeedback("ok", step.success + extra);
            completeStep();
            setActions(button("↺ Try again", "ghost", () => showStep()), nextButton());
            return;
          }
          yourTurn();
        },
      },
    },
  });
  reset();
}

// --- Finish

function finishLesson() {
  const s = state!;
  markDone(s.lesson.id);
  stepToken++;
  const idx = LESSONS.findIndex((l) => l.id === s.lesson.id);
  const next = LESSONS[idx + 1];
  const nextInfo = next ? findLesson(next.id) : null;
  board!.set({ movable: { color: undefined, dests: new Map() } });
  setStatus("Lesson complete", "ok");

  const p = ui.panel!;
  p.innerHTML = "";
  p.classList.add("finished");
  const crumbs = el("div", "crumbs");
  const back = el("a", "back-link", "← All lessons");
  back.href = "#/";
  crumbs.append(back, el("span", "crumb-unit", s.unit.title));
  const unitDone = doneCount(s.unit.lessons.map((l) => l.id));
  p.append(
    crumbs,
    el("div", "done-badge", "✓"),
    el("h2", "lesson-heading", "Lesson complete!"),
    el("p", "muted", `“${s.lesson.title}” is done. ${unitDone} of ${s.unit.lessons.length} lessons in ${s.unit.title} finished.`),
  );
  const row = el("div", "step-actions");
  const right = el("div", "actions-right");
  if (nextInfo && nextInfo.unit.id !== s.unit.id) {
    p.append(el("p", "muted", `You've reached the end of this unit. Next up: ${nextInfo.unit.title}.`));
  }
  if (next) {
    const a = el("a", "btn primary", `Next: ${next.title} →`);
    a.href = lessonHref(next.id);
    right.append(a);
  }
  const play = el("a", "btn ghost", "Play a game");
  play.href = "/";
  const left = el("div", "actions-left");
  left.append(play);
  row.append(left, right);
  p.append(row);
}

// ---------- Daily puzzle ----------

function prettyDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

function todayStatus() {
  const today = dateKey();
  const puzzle = puzzleFor(today);
  const days = loadDays();
  const rec = days[today]?.id === puzzle.id ? days[today] : undefined;
  return { today, puzzle, days, rec, streak: currentStreak(days, today), best: bestStreak(days) };
}

/** Card on the path page that leads to today's puzzle. */
function dailyCard(): HTMLElement {
  const { today, puzzle, rec, streak } = todayStatus();
  const a = el("a", `panel daily-card${rec?.solved ? " solved" : ""}`);
  a.href = "#/daily";
  const icon = el("span", "daily-icon", rec?.solved ? "✓" : "🧩");
  const text = el("div", "daily-card-text");
  text.append(
    el("p", "eyebrow", `Daily puzzle #${puzzleNumber(today)}`),
    el("h3", "daily-card-title", rec?.solved ? "Today's puzzle is solved. Nice!" : `Today: ${puzzle.theme}`),
    el("p", "unit-blurb", rec?.solved ? `A new one arrives in ${untilTomorrow()}.` : "One short puzzle a day. Solve it to keep your streak going."),
  );
  const fire = el("div", `streak-pill${streak ? "" : " zero"}`);
  fire.append(el("span", "streak-flame", "🔥"), el("span", "streak-num", String(streak)));
  fire.title = `${streak}-day streak`;
  a.append(icon, text, fire);
  return a;
}

/** Streak count, best streak, and the last 7 days as little squares. */
function streakBox(): HTMLElement {
  const { today, days, streak, best } = todayStatus();
  const box = el("div", "streak-box");
  const main = el("div", "streak-main");
  main.append(el("span", "streak-flame big", "🔥"));
  const nums = el("div");
  nums.append(el("div", "streak-big", `${streak} day${streak === 1 ? "" : "s"}`), el("div", "streak-sub", `streak · best ${best}`));
  main.append(nums);
  const week = el("div", "week");
  for (let i = 6; i >= 0; i--) {
    const key = addDays(today, -i);
    const r = days[key];
    const [y, m, d] = key.split("-").map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "narrow" });
    const cell = el("div", "day");
    const sq = el("span", "day-sq", r?.solved ? (r.clean ? "★" : "✓") : "");
    if (r?.solved) sq.classList.add("solved");
    if (key === today) cell.classList.add("today");
    sq.title = `${prettyDate(key)}: ${r?.solved ? (r.clean ? "solved first try" : "solved") : key === today ? "not solved yet" : "missed"}`;
    cell.append(sq, el("span", "day-label", label));
    week.append(cell);
  }
  box.append(main, week);
  return box;
}

function renderDaily() {
  state = null;
  const { today, puzzle } = todayStatus();
  buildLayout("← Learn path", prettyDate(today), `Daily puzzle #${puzzleNumber(today)}`, "daily");
  startDaily(today, puzzle);
  window.scrollTo({ top: 0 });
}

function startDaily(today: string, puzzle: DailyPuzzle) {
  stepToken++;
  const already = !!todayStatus().rec?.solved;
  ui.dots!.className = "daily-top";
  ui.dots!.innerHTML = "";
  ui.dots!.append(streakBox());
  ui.body!.innerHTML = "";
  const kind = el("p", "step-kind");
  kind.append(el("span", "theme-tag", puzzle.theme), document.createTextNode(` ${puzzle.fen.split(" ")[1] === "w" ? "White" : "Black"} to move`));
  ui.body!.append(kind, richText(puzzle.text));
  if (already) ui.body!.append(el("p", "muted small-note", "You've already solved today's puzzle. Replaying it is just practice."));
  setFeedback(null);
  ui.boardEl!.classList.remove("dimmed");
  board!.set({ lastMove: undefined, check: false });

  const note = (change: Parameters<typeof updateDay>[2]) => {
    if (!already) updateDay(today, puzzle.id, change);
  };

  moveStep(puzzle, {
    onMistake: () => note((r) => r.mistakes++),
    onHint: () => note((r) => r.hints++),
    onShowAnswer: () => note((r) => (r.shown = true)),
    onSolved: (helped) => {
      const lessons = el("a", "btn ghost", "Lessons");
      lessons.href = "#/";
      if (helped) {
        setStatus("Solution shown", "info");
        const solvedBefore = !!todayStatus().rec?.solved;
        setFeedback(
          "ok",
          `Here's the answer. ${puzzle.success}` +
            (solvedBefore ? "" : "\n\nNow **play it yourself** to count today's puzzle toward your streak."),
        );
        setActions(lessons, button("▶ Play it myself", "primary", () => startDaily(today, puzzle)));
        return;
      }
      const before = todayStatus().streak;
      let rec = todayStatus().rec;
      if (!already) {
        rec = updateDay(today, puzzle.id, (r) => {
          r.solved = true;
          r.clean = r.mistakes === 0 && r.hints === 0 && !r.shown;
        });
      }
      const after = todayStatus().streak;
      ui.dots!.innerHTML = "";
      ui.dots!.append(streakBox());
      markDailyNav();
      const head = already
        ? "Solved again!"
        : rec?.clean
          ? "★ Solved on the first try, no hints!"
          : "Solved!";
      setStatus(after > before ? `Solved! 🔥 ${after}-day streak` : "Solved!", "ok");
      setFeedback("ok", `**${head}** ${puzzle.success}\n\nCome back tomorrow for a new puzzle (in ${untilTomorrow()}).`);
      const play = el("a", "btn primary", "Play a game");
      play.href = "/";
      setActions(button("↺ Try again", "ghost", () => startDaily(today, puzzle)), lessons, play);
    },
  });
}

// ---------- Routing ----------

function route() {
  const daily = location.hash.startsWith("#/daily");
  document.querySelector(".nav-learn")?.classList.toggle("active", !daily);
  document.querySelector(".nav-daily")?.classList.toggle("active", daily);
  for (const [sel, on] of [[".nav-learn", !daily], [".nav-daily", daily]] as const) {
    const a = document.querySelector(sel);
    if (on) a?.setAttribute("aria-current", "page");
    else a?.removeAttribute("aria-current");
  }
  markDailyNav();
  const m = location.hash.match(/^#\/lesson\/([\w-]+)/);
  if (daily) renderDaily();
  else if (m) renderLesson(m[1]);
  else {
    state = null;
    stepToken++;
    renderPath();
  }
}
window.addEventListener("hashchange", route);
route();
