import { resolve } from "node:path";
import { defineConfig } from "vite";

// Two pages: the play-and-coach board (index.html) and the lessons (learn.html).
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        learn: resolve(import.meta.dirname, "learn.html"),
      },
    },
  },
});
