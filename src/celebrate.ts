// End-of-game moment on the Play page: confetti and a "You won!" card for a
// win, a toppling king for a loss, a handshake for a draw. Drawn on one plain
// canvas (no shadows or blur, which made pieces lag before) and removed as soon
// as it finishes. People who ask their system for reduced motion get the card only.
import { playSound } from "./sound";

export type GameResult = "win" | "loss" | "draw";

const COPY: Record<GameResult, { icon: string; title: string }> = {
  win: { icon: "🏆", title: "You won!" },
  loss: { icon: "♚", title: "Checkmate" },
  draw: { icon: "🤝", title: "Draw" },
};

let current: HTMLElement | null = null;
let raf = 0;

/** Remove the card and stop any confetti. Safe to call any time. */
export function clearResult() {
  cancelAnimationFrame(raf);
  current?.remove();
  current = null;
}

export function showResult(
  host: HTMLElement,
  result: GameResult,
  message: string,
  actions: { playAgain: () => void },
) {
  clearResult();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const layer = document.createElement("div");
  layer.className = `result-layer result-${result}`;
  if (result === "win" && !reduced) {
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    layer.append(canvas);
    requestAnimationFrame(() => confetti(canvas));
  }

  const card = document.createElement("div");
  card.className = "result-card";
  card.setAttribute("role", "status");
  const { icon, title } = COPY[result];
  card.innerHTML = `
    <div class="result-icon" aria-hidden="true">${icon}</div>
    <h2 class="result-title"></h2>
    <p class="result-msg"></p>
    <div class="result-actions">
      <button class="btn primary" data-act="again">Play again</button>
      <button class="btn" data-act="close">See the board</button>
    </div>`;
  card.querySelector(".result-title")!.textContent = title;
  card.querySelector(".result-msg")!.textContent = message;
  card.querySelector('[data-act="again"]')!.addEventListener("click", () => {
    clearResult();
    actions.playAgain();
  });
  card.querySelector('[data-act="close"]')!.addEventListener("click", clearResult);
  layer.addEventListener("click", (e) => {
    if (e.target === layer) clearResult();
  });
  layer.append(card);
  host.append(layer);
  current = layer;

  playSound(result === "win" ? "win" : result === "loss" ? "lose" : "end");
}

const COLORS = ["#e8c27a", "#f4f1e8", "#7fb47a", "#e07a5f", "#6fa8dc", "#c792ea"];

function confetti(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  // Two bursts from the bottom corners, aimed up and inwards.
  const bits = Array.from({ length: 140 }, (_, i) => {
    const left = i % 2 === 0;
    const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9;
    const speed = (0.9 + Math.random() * 0.7) * h * 0.022;
    return {
      x: left ? w * 0.05 : w * 0.95,
      y: h,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 6,
      spin: Math.random() * Math.PI,
      vspin: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length],
    };
  });

  const start = performance.now();
  const duration = 3200;
  const gravity = h * 0.0006;
  const frame = (now: number) => {
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = t > duration - 600 ? Math.max(0, (duration - t) / 600) : 1;
    for (const b of bits) {
      b.vy += gravity;
      b.vx *= 0.985;
      b.vy *= 0.985;
      b.x += b.vx;
      b.y += b.vy;
      b.spin += b.vspin;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      ctx.fillStyle = b.color;
      // Flat rectangles that "flip" by scaling, like paper turning over.
      ctx.fillRect(-b.size / 2, (-b.size / 4) * Math.cos(b.spin * 2), b.size, (b.size / 2) * Math.cos(b.spin * 2));
      ctx.restore();
    }
    if (t < duration) raf = requestAnimationFrame(frame);
    else canvas.remove();
  };
  raf = requestAnimationFrame(frame);
}
