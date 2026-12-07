// Light / dark mode toggle, shared by every page.
function applyTheme(theme: "light" | "dark") {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f5f1e8" : "#0e1013");
}

export function initTheme(button: HTMLElement) {
  applyTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    localStorage.setItem("chesslearn.theme", next);
    const root = document.documentElement;
    root.classList.add("theme-switching");
    applyTheme(next);
    setTimeout(() => root.classList.remove("theme-switching"), 300);
  });
  // Follow the system setting until the player picks a theme themselves.
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
    if (!localStorage.getItem("chesslearn.theme")) applyTheme(e.matches ? "light" : "dark");
  });
}
