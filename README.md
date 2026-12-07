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
5. **Claude explains.** A Cloudflare Worker (`worker/`) sends the verdict, engine lines and facts to Claude and gets back a short, beginner-friendly explanation. The prompt tells Claude to use only that data.

A second, weakened copy of Stockfish plays against you. Use the strength slider to make it easier or harder (0 to 20).

The engine facts and lines are always shown under "What the engine found", so the app still works without the AI coach connected.

```
Browser (Cloudflare Pages)                         Cloudflare Worker
┌───────────────────────────────────────┐          ┌──────────────────────────┐
│ chessground board + chess.js          │  POST    │ /api/explain             │
│ Stockfish (Web Worker): judge + rival │ ───────► │ checks origin/access code│
│ facts.ts: hanging pieces, forks, ...  │  JSON    │ calls Claude API         │
│ coach panel                           │ ◄─────── │ (key is a Worker secret) │
└───────────────────────────────────────┘          └──────────────────────────┘
```

## Project layout

| Path | What it is |
|---|---|
| `index.html`, `src/` | The web app (Vite + TypeScript) |
| `src/engine.ts` | Talks to Stockfish over UCI |
| `src/analysis.ts` | Scores and move labels |
| `src/facts.ts` | Concrete facts about a move |
| `src/coach.ts` | Calls the Worker |
| `worker/` | The Cloudflare Worker that calls Claude |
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

## Deploy to Cloudflare

### 1. The Worker (AI coach)

1. In `worker/wrangler.toml`, set `name` to the name of the Worker you created. `ALLOWED_ORIGINS` already lists `https://chesslearn.pages.dev` and its preview builds (`https://*.chesslearn.pages.dev`); change it if your Pages site has a different address.
2. Deploy it:
   ```bash
   cd worker
   npm install
   npx wrangler login
   npx wrangler deploy
   ```
   Or, in the Cloudflare dashboard, open the Worker, go to **Settings → Build**, connect this GitHub repo and set the **root directory** to `worker`. Then every push deploys it.
3. Add the secrets. They live only in Cloudflare, never in this repo:

   | Secret | Required | What it is |
   |---|---|---|
   | `ANTHROPIC_API_KEY` | Yes | Your Claude API key from [platform.claude.com](https://platform.claude.com/) → API keys |
   | `ACCESS_CODE` | Recommended | Any passphrase. The app must send it, so strangers can't use your Worker and spend your API credit |

   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put ACCESS_CODE
   ```
   You can also add them in the dashboard: Worker → **Settings → Variables and Secrets** → Add → type **Secret**.

Settings you can change in `wrangler.toml` under `[vars]`:

| Variable | Default | What it does |
|---|---|---|
| `ALLOWED_ORIGINS` | `https://chesslearn.pages.dev`, its previews, and localhost | Comma-separated sites allowed to call the Worker. `https://*.example.com` matches subdomains |
| `CLAUDE_MODEL` | `claude-opus-5-5` | The Claude model that writes explanations |

Check it works by opening `https://<your-worker>.workers.dev/health`. You should see `{"ok":true,...}`.

### 2. The website (Cloudflare Pages)

1. Cloudflare dashboard → **Workers & Pages** → your Pages project → **Settings → Builds** → connect it to `zaggylabs/chesslearn` (or create the Pages project with **Connect to Git** if it isn't connected yet).
2. Build settings:

   | Setting | Value |
   |---|---|
   | Framework preset | None (or Vite) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | `/` (leave empty) |

3. Optional: under **Settings → Variables**, add `VITE_COACH_URL` = your Worker URL (for example `https://chesslearn-coach.yourname.workers.dev`). If you skip this, paste the URL in the app's **Settings** instead. It's saved in your browser.
4. Deploy. Open the site, go to **Settings**, enter the access code if you set one, and play.

## Costs

Each move you play sends one request to Claude (roughly 1,500 input tokens and a few hundred output tokens). With `claude-opus-5-5` at $4 / $20 per million tokens, that comes to about 1 to 2 cents per move. Set `CLAUDE_MODEL = "claude-sonnet-5-5"` or `"claude-haiku-5-5"` in `wrangler.toml` to make it cheaper.

## Licence

Stockfish runs in the browser, so this project is licensed under the GPL-3.0 like Stockfish. See `LICENSE`.
