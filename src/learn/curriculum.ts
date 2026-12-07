import type { Lesson, Unit } from "./types";
import { basics } from "./units/basics";
import { hanging } from "./units/hanging";
import { tactics } from "./units/tactics";

function soon(id: string, title: string, icon: string, blurb: string): Unit {
  return { id, title, icon, blurb, lessons: [], comingSoon: true };
}

/** The learning path, in the order a beginner should go through it. */
export const UNITS: Unit[] = [
  basics,
  hanging,
  tactics,
  soon("mates", "Basic checkmates", "♛", "Finish the game: mate with a queen or a rook, plus common mating patterns."),
  soon("opening-principles", "Opening principles", "♘", "How to start a game: control the center, develop your pieces, castle early."),
  soon("openings", "Your first openings", "📖", "One opening for White and one for Black, learned by ideas, not memory."),
  soon("endgames", "Simple endgames", "♔", "King and pawn endings, and how to turn a winning position into a win."),
];

export const LESSONS: Lesson[] = UNITS.flatMap((u) => u.lessons);

export function findLesson(id: string): { unit: Unit; lesson: Lesson; index: number } | null {
  for (const unit of UNITS) {
    const index = unit.lessons.findIndex((l) => l.id === id);
    if (index >= 0) return { unit, lesson: unit.lessons[index], index };
  }
  return null;
}
