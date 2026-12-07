// The shape of the Learn section: units (steps on the path) hold lessons,
// and each lesson is a list of small steps the player goes through in order.

export type Brush = "green" | "red" | "blue" | "yellow";

/** An arrow (orig → dest) or a circle (orig only) drawn on the board. */
export interface Mark {
  orig: string;
  dest?: string;
  brush?: Brush;
}

interface StepBase {
  /** What the player reads. Paragraphs are split on blank lines; **bold** is supported. */
  text: string;
  /** Position to show. Explain/quiz/collect boards may leave out the kings. */
  fen?: string;
  marks?: Mark[];
  orientation?: "white" | "black";
}

/** Just reading: a position with arrows and an explanation. */
export interface ExplainStep extends StepBase {
  type: "explain";
}

/** A multiple-choice question, usually about the position shown. */
export interface QuizStep extends StepBase {
  type: "quiz";
  options: { label: string; correct?: boolean; why: string }[];
}

/**
 * Find the move. `solution` lists moves in UCI, alternating: your move, their reply,
 * your move, ... A move of yours may list accepted alternatives separated by "|"
 * (the first one is the one used to continue the line).
 */
export interface MoveStep extends StepBase {
  type: "move";
  fen: string;
  solution: string[];
  /** Any checkmating move is accepted (the solution still shows one). */
  goal?: "mate";
  hint: string;
  /** Shown when the puzzle is solved. */
  success: string;
  /** Feedback for specific wrong first moves, keyed by UCI. */
  wrong?: Record<string, string>;
  /** Highlight the opponent's last move, for "what did they just do?" puzzles. */
  lastMove?: [string, string];
  /** Defensive puzzle: the solved position is about level, and any move that holds is accepted. */
  even?: true;
  /** Skip the engine check in the verifier (rule drills where the best move isn't the point). */
  engineCheck?: false;
}

/** Solo practice: only your pieces move, and you capture every black piece. */
export interface CollectStep extends StepBase {
  type: "collect";
  fen: string;
  hint: string;
  success: string;
}

export type Step = ExplainStep | QuizStep | MoveStep | CollectStep;

export interface Lesson {
  id: string;
  title: string;
  /** One line shown in the lesson list. */
  summary: string;
  steps: Step[];
}

export interface Unit {
  id: string;
  title: string;
  blurb: string;
  icon: string;
  lessons: Lesson[];
  /** Planned but not written yet: shown as "coming soon". */
  comingSoon?: boolean;
}
