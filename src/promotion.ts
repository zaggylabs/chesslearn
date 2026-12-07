// Promotion picker: when a pawn reaches the last rank, show queen / rook /
// bishop / knight stacked on the promotion square's file (like most chess sites).
// Clicking outside the choices cancels the move.

export type PromoPiece = "q" | "r" | "b" | "n";

const ROLES: [PromoPiece, string][] = [
  ["q", "queen"],
  ["r", "rook"],
  ["b", "bishop"],
  ["n", "knight"],
];

/** True when moving the piece on `from` to `to` is a pawn promotion. */
export function isPromotion(pieceType: string | undefined, to: string): boolean {
  return pieceType === "p" && (to[1] === "8" || to[1] === "1");
}

/**
 * Show the picker over `wrap` (the chessground element) and resolve with the
 * chosen piece, or null if cancelled.
 */
export function choosePromotion(
  wrap: HTMLElement,
  to: string,
  color: "white" | "black",
  orientation: "white" | "black",
): Promise<PromoPiece | null> {
  return new Promise((resolve) => {
    const file = to.charCodeAt(0) - 97; // 0..7
    const rank = Number(to[1]); // 1..8
    const col = orientation === "white" ? file : 7 - file;
    // The promotion square is at the top of the board when seen from the mover's side.
    const atTop = (orientation === "white") === (rank === 8);

    const overlay = document.createElement("div");
    overlay.className = "promo-overlay";
    for (let i = 0; i < ROLES.length; i++) {
      const [code, role] = ROLES[i];
      const row = atTop ? i : 7 - i;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "promo-choice";
      btn.title = role[0].toUpperCase() + role.slice(1);
      btn.setAttribute("aria-label", `Promote to ${role}`);
      btn.style.left = `${col * 12.5}%`;
      btn.style.top = `${row * 12.5}%`;
      const piece = document.createElement("piece");
      piece.className = `${role} ${color}`;
      btn.append(piece);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        done(code);
      });
      overlay.append(btn);
    }
    overlay.addEventListener("click", () => done(null));
    overlay.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      done(null);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") done(null);
    };
    document.addEventListener("keydown", onKey);

    function done(choice: PromoPiece | null) {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      resolve(choice);
    }

    wrap.append(overlay);
    (overlay.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
  });
}
