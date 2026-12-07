// Copies the single-threaded "lite" Stockfish build (about 2 MB) from
// node_modules into public/ so Vite serves it as a static Web Worker.
// The single-threaded build needs no special COOP/COEP headers, which keeps
// Cloudflare Pages hosting simple.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "stockfish", "bin");
const dest = join(root, "public", "stockfish");
mkdirSync(dest, { recursive: true });
for (const file of ["stockfish-19-lite-single.js", "stockfish-19-lite-single.wasm"]) {
  copyFileSync(join(src, file), join(dest, file));
}
copyFileSync(join(root, "node_modules", "stockfish", "Copying.txt"), join(dest, "COPYING.txt"));
console.log("Copied Stockfish engine to public/stockfish/");
