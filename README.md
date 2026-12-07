# Chess Learn

A browser chess coach for beginners. You play a move, and right away you get:

- a verdict (best, good, inaccuracy, mistake or blunder),
- what was good about the move and what went wrong,
- the better move and why it is better,
- what to watch out for next.

## How it works

The AI never judges moves on its own, because language models are bad at that and make things up. The work is split:

1. **Board.** You play on a [chessground](https://github.com/lichess-org/chessground) board. [chess.js](https://github.com/jhlywa/chess.js) handles the rules.
2. **Stockfish checks the move.** [stockfish.js](https://github.com/nmrugg/stockfish.js) (Stockfish 19, WebAssembly) runs in your browser. It analyses the position before your move (top 3 moves) and after it.
3. **The move gets a label.** The drop in winning chance compared with the engine's best move decides the label (`src/analysis.ts`): best (≤1%), good (≤5%), inaccuracy (≤10%), mistake (≤20%), blunder (more).
4. **Code pulls out the facts** (`src/facts.ts`): pieces left hanging, pieces left undefended, free pieces you didn't take, forks, checks, what the opponent's best reply does, how material changes along the engine's lines, development, center control and early-queen habits.
5. **Claude explains.** A Cloudflare Pages Function (`functions/api/explain.ts`, code in `worker/src/`) sends the verdict, engine lines and facts to Claude and gets back a short, beginner-friendly explanation. The prompt tells Claude to use only that data.

A second, weakened copy of Stockfish plays against you. Use the strength slider to make it easier or harder (0 to 20).

The engine facts and lines are always shown under "What the engine found", so the app still works without the AI coach connected.

```
Browser (Cloudflare Pages)                         Pages Function /api/explain
┌───────────────────────────────────────┐          ┌──────────────────────────┐
│ chessground board + chess.js          │  POST    │ /api/explain             │
│ Stockfish (Web Worker): judge + rival │ ───────► │ checks origin/access code│
│ facts.ts: hanging pieces, forks, ...  │  JSON    │ calls Claude API         │
│ coach panel                           │ ◄─────── │ (key is a Worker secret) │
└───────────────────────────────────────┘          └──────────────────────────┘
```

## Learn section

`learn.html` is a step-by-step course for complete beginners (`src/learn/`). Each lesson mixes short explanations, quizzes, solo drills (capture every black piece) and puzzles on the board. Progress is saved in the browser.

1. The basics (how pieces move, values, check and checkmate)
2. Don't hang pieces (free pieces, safe captures, the blunder check)
3. Tactics (forks, pins, skewers, discovered attacks)
4. to 7. Checkmates, opening principles, first openings, endgames: coming soon

Lessons live in `src/learn/units/*.ts`. `npm test` checks every position and solution with chess.js. `npm run verify:lessons` checks every puzzle with Stockfish: accepted moves must be as good as the engine's best, every other move must be clearly worse, and scripted replies must be the engine's best defence.

## Project layout

| Path | What it is |
|---|---|
| `index.html`, `src/` | The web app (Vite + TypeScript) |
| `src/engine.ts` | Talks to Stockfish over UCI |
| `src/analysis.ts` | Scores and move labels |
| `src/facts.ts` | Concrete facts about a move |
| `src/coach.ts` | Calls the Worker |
| `functions/api/explain.ts` | Pages Function that serves the AI coach on the site |
| `worker/` | The coach code (`src/handler.ts`, `src/prompt.ts`), also deployable as a standalone Worker |
| `tests/` | Unit tests for facts and labels (`npm test`) |

## Run it on your computer

You need Node.js 22.

```bash
npm install
npm run dev            # http://localhost:5173
```

The board and engine work right away. To get AI explanations locally, run the Worker too:

```bash
cd worker
npm install
cp .dev.vars.example .dev.vars   # then put your Anthropic API key in .dev.vars
npm run dev                      # http://localhost:8787
```

Then open **Settings** in the app and set the Coach URL to `http://localhost:8787`.

Or run the site with the Pages Function exactly as Cloudflare does: put the secrets in a `.dev.vars` file at the repo root, then `npm run build && npx wrangler pages dev`.

## Deploy to Cloudflare

Everything runs from one Cloudflare Pages project, and it needs no build step on Cloudflare:

- The built website is committed in `dist/`. The root `wrangler.toml` tells Pages to serve that folder.
- The AI coach is a Pages Function (`functions/api/explain.ts`) on the same site at `/api/explain`. It calls the Claude API with plain `fetch`, so it needs no npm packages.

**After changing anything in `src/` or `index.html`, run `npm run build` and commit `dist/`.**

Setup:

1. Cloudflare dashboard → **Workers & Pages** → your Pages project, connected to `zaggylabs/chesslearn`. Pushes to `main` go live on the production site; other branches get preview links.
2. Pages project → **Settings → Variables and secrets** → add these as type **Secret**. They live only in Cloudflare, never in this repo. Add them for **Production**, and for **Preview** too if you want preview links to work.

   | Secret | Required | What it is |
   |---|---|---|
   | `ANTHROPIC_API_KEY` | Yes | Your Claude API key from [platform.claude.com](https://platform.claude.com/) → API keys |
   | `ACCESS_CODE` | Recommended | Any passphrase. The app must send it, so strangers can't spend your API credit |
   | `MODEL` | No | Model for explanations (plain-text variable). Default `claude-haiku-5-5`. `CLAUDE_MODEL` still works as an older name. |

3. Secrets only apply to deployments made after you add them. If you added them later, redeploy (**Deployments → Retry deployment**).
4. Open the site → **Settings** → type your access code → Save. Leave Coach URL empty. Play a move.

### Optional: a separate Worker

`worker/` runs the same code as a standalone Worker, if you'd rather keep the API on its own address. Set `name` and `ALLOWED_ORIGINS` in `worker/wrangler.toml`, then:

```bash
cd worker
npm install
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put ACCESS_CODE
npx wrangler deploy
```

In the app's **Settings**, set Coach URL to the Worker's address (or set `VITE_COACH_URL` as a Pages build variable).

## Costs

Each move you play sends one request to Claude (roughly 1,500 input tokens and a few hundred output tokens). The default, `claude-haiku-5-5` ($0.10 / $0.50 per million tokens, no extended thinking), costs well under a tenth of a cent per move. For richer explanations, set the `MODEL` variable in Cloudflare (Pages project > Settings > Variables and Secrets, Production) to `claude-sonnet-5-5` or `claude-opus-5-5` and redeploy; those cost roughly 10 to 40 times more. Focus mode skips the coach entirely.

## Licence

Stockfish runs in the browser, so this project is licensed under the GPL-3.0 like Stockfish. See `LICENSE`.
