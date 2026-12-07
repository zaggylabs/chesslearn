// Lesson progress, saved in this browser only (localStorage).
import { LESSONS } from "./curriculum";

const KEY = "chesslearn.learn.v1";

interface Saved {
  /** Lesson ids finished, with the time they were finished. */
  done: Record<string, number>;
  /** Furthest step reached in an unfinished lesson. */
  at: Record<string, number>;
}

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { done: s.done ?? {}, at: s.at ?? {} };
  } catch {
    return { done: {}, at: {} };
  }
}

function save(s: Saved) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function isDone(lessonId: string): boolean {
  return lessonId in load().done;
}

export function markDone(lessonId: string) {
  const s = load();
  s.done[lessonId] = Date.now();
  delete s.at[lessonId];
  save(s);
}

export function savedStep(lessonId: string): number {
  return load().at[lessonId] ?? 0;
}

export function saveStep(lessonId: string, step: number) {
  const s = load();
  if (lessonId in s.done) return;
  s.at[lessonId] = Math.max(step, s.at[lessonId] ?? 0);
  save(s);
}

export function doneCount(ids: string[]): number {
  const d = load().done;
  return ids.filter((id) => id in d).length;
}

/** The first lesson on the path that isn't finished yet. */
export function nextLessonId(): string | null {
  const d = load().done;
  return LESSONS.find((l) => !(l.id in d))?.id ?? null;
}

export function resetProgress() {
  localStorage.removeItem(KEY);
}
