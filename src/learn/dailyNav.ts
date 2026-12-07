// Marks the "Daily" link in the top bar with a dot while today's puzzle is still unsolved.
import { dateKey, loadDays, puzzleFor } from "./daily";

export function markDailyNav() {
  const link = document.querySelector<HTMLAnchorElement>(".nav a.nav-daily");
  if (!link) return;
  const today = dateKey();
  const rec = loadDays()[today];
  const done = !!rec && rec.id === puzzleFor(today).id && rec.solved;
  link.classList.toggle("pending", !done);
  link.title = done ? "Today's puzzle is solved" : "Today's puzzle is waiting";
}
