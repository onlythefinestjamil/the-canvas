# The Canvas — launch handoff (2027)

Updated 2026-12-12 on `fix/launch-2027`. Draft PR only: https://github.com/onlythefinestjamil/the-canvas/pull/2. Do not merge. Do not open a second PR. Do not touch PR #1 or `feat/photoshop-editor` / `feat/video-editor`.

Public repo. No live secrets belong in git.

## Batch 3, group A (security), verified on this branch after `7e9de4c`

Checked against the current tree, not only the evening re-check of `7a73a1f`.

1. Compose ports were already `127.0.0.1:8787` and `127.0.0.1:3000`. A bare `python web_ui.py` binds `127.0.0.1`. Compose sets `CANVAS_BIND_HOST=0.0.0.0` only inside the container so the published localhost port can reach it.
2. `f556156` passes `CANVAS_API_TOKEN` into the Compose frontend and points that server at `http://backend:8787`. `.env.example` and `frontend/.env.example` contain the placeholder `replace-with-a-long-random-string` only.
3. The catch-all proxy already required the httpOnly HMAC ticket, an allowlist, and a traversal rejection (`4a02c2b`). `b81d683` refuses to mint that ticket unless the browser `Origin` host is the studio host. The cookie is not the install token, and the mint response body is `{ ok: true }`.
4. `ad03fad` removes every `VITE_*_API_KEY` read. Desktop provider keys go through `safeStorage` over IPC. Legacy `localStorage` copies are migrated and then deleted. If encryption is unavailable, keys are not written back to the page.
5. Nothing else sends `CANVAS_API_TOKEN` to the browser. Server reads are the Next route handlers, `require-session`, the engine, and the Playwright server process. There is no `NEXT_PUBLIC_` variant. The privacy page names the variable and does not print a value. The engine fallback page receives a 120-second HMAC ticket, not the install secret. Electron `Authorization` headers are the user's own provider key, held in safeStorage.
6. A full-history scan of added lines (private keys, AWS, Google, OpenAI, GitHub, Slack, Stripe live, Hugging Face, npm, fal-shaped keys, and high-entropy assigned credentials) found no committed live key. No `.env` file other than the examples was ever added. Nothing in this repo needs rotation because of a committed value.
7. `npm audit` before the dependency bumps: root 0 critical, 10 high, 15 moderate (25 total). `frontend/` 0 total.

## Batch 3, group B (product quality)

Already on the branch before this pass, and re-checked: image-editor Save and Copy bake the filters (`9013c2f`), `CANVAS_MOCK=1` skips weights (`57d7bd6`), and CI runs the Playwright smoke test (`7e9de4c`).

- `361b36f` keeps unwired desktop models from generating, including the keyboard shortcut, and shows why. The Next studio lists SadTalker and voice clone as disabled with an explanation.
- `1076a86` adds a voice and likeness consent gate. It stays hidden unless `VITE_CANVAS_VOICE_CONSENT` or `NEXT_PUBLIC_CANVAS_VOICE_CONSENT` is `1`, `true`, or `yes`. The gate never calls a cloning function and does not upload a sample.
- `3f5f731` shows loading, empty, and error states. User-visible text drops stack traces, filesystem paths, and token fragments. History loads through `/api/credits` on the Next server.
- `b029531` rejects an oversized POST body even when `Content-Length` is missing or junk. A websocket failure is logged without the exception text. `GET /api/health` is unchanged and returns no secrets.
- `8b0dca4` finishes `.env.example` and `frontend/.env.example` with placeholders, and adds per-client setup in the root README and `frontend/README.md`.
- `3cb73fb` gives the Next app a title template, description, noindex while the legal pages are drafts, lighter muted text, a skip link, and named controls.

## Batch 2 progress

- Image editor Save and Copy bake brightness, contrast, saturation, and zoom into the PNG. The preview filter string and the crop math are covered by `tests/node/adjust.test.mjs`.
- `CANVAS_MOCK=1` makes `CanvasPipeline.create` write a tiny black MP4 and skip model loading. The prompt is not stored in the file. `tests/test_mock_render.py` covers it. The Python CI job installs PyYAML and Rich so that test can import the pipeline.
- The engine rejects oversized or invalid generation requests, exposes `GET /api/health` with no secrets, and logs JSON lines that drop prompts and tokens. Errors returned to the client are one short line. The Next proxy now calls `/api/...` on the engine and streams video bytes through.
- Playwright smoke test signs up, logs in, and completes a mock generation. CI job `Next smoke test` runs it. The engine process for that job installs `requirements-engine.txt` (no torch).

## What this branch is

Three clients still share the repo. None of them is an iOS or Android app, and this is not an Expo project.

1. **Electron studio** (repo root). React 19, Vite 5, Electron 33. Four image providers are called from the browser with a key the user saved. Video models and Midjourney are labeled unwired and do not send a request. Accounts are local. Checkout fails closed.
2. **Local engine** (`web_ui.py`, `the_canvas/`, `main.py`). FastAPI on port 8787. Generation requires `CANVAS_API_TOKEN` or a 120-second HMAC ticket. Paths default to `./models`, `./outputs`, and `./temp`.
3. **Next.js 15 app** (`frontend/`). Proxies the engine. The browser never receives `CANVAS_API_TOKEN`. Next 16 was tried and reverted; see Group C.

## Auth design

`CANVAS_API_TOKEN` stays in the environment of the Next server and the engine.

- The Next page posts to `POST /api/generate/stream`. That route opens the engine WebSocket on the server, attaches the install token, and streams progress back as SSE. The token is not a response field. `/api/session-token` is deleted.
- Other browser calls (`/api/credits`, `/api/status`, `/api/models`) hit the Next catch-all, which adds `Authorization` on the server and sends `X-Canvas-Client` so rate limits follow the browser, not only localhost.
- `web/index.html` is still the engine's fallback page. It calls `POST /api/session` and gets a ticket signed with the install secret. The ticket does not contain the secret, expires in 120 seconds, and is what the page sends on the socket and on credits/output fetches.
- A claimed client id is trusted only when the TCP peer is loopback, so a remote caller cannot pretend to be the Next proxy.
- Generation is limited per client. Default is 8 starts per minute (`CANVAS_RATE_LIMIT_PER_MINUTE`). Session minting uses a wider window so the fallback page can load.
- `/api/status`, `/api/models`, and `/api/credits` require the master token or a live ticket. Credit JSON omits prompt text and file paths.

Anyone who can open the Next app can still ask that server to generate, because the server holds the secret. Rate limiting slows a loop. It is not a user account.

## How to run

Desktop studio:

```bash
npm ci
npm run dev          # Vite :5173, then Electron
npm run lint         # tsc --noEmit
npm test             # Node tests under tests/node, then Python unittest
npx vite build
```

Next app and engine:

```bash
cd frontend && npm ci && npm run dev     # :3000
# repo root, same token in frontend/.env.local (server-only, not NEXT_PUBLIC_)
export CANVAS_API_TOKEN=local-dev-token
python web_ui.py                         # :8787
```

Copy `.env.example` and `frontend/.env.example`. Do not commit the copies. `.gitignore` ignores `.env.*` and then un-ignores `.env.example`.

Python tests do not need torch:

```bash
python -m unittest discover -s tests -v
```

Models:

```bash
bash download_models.sh                  # ./models, or pass a directory
# folders are org_repo, matching model_folder()
```

`CANVAS_MODEL_DIR`, `CANVAS_OUTPUT_DIR`, and `CANVAS_TEMP_DIR` override the defaults. `setup.ps1` uses the same layout. A full `pip install -r requirements.txt` pulls torch and was not run here.

## What this pass finished

- Server-side generation proxy. Master token is not sent to the browser. Fallback page uses a short-lived ticket.
- Rate limits on generation, and auth on status, models, and credits. Credit responses drop prompts and paths.
- Local passwords are PBKDF2-HMAC-SHA256, 600,000 iterations, with a per-user salt. Older SHA-256 and toy hashes still log in once, then get rewritten.
- Download scripts and the loader share `org_repo` folder names. Drive-letter defaults are gone from `setup.ps1` and `download_models.sh`.
- `requirements.txt` lists numpy, pillow, kokoro, openai, imageio, and imageio-ffmpeg, plus FastAPI, uvicorn, and websockets.
- npm overrides: `cross-spawn` 7.1.2 and `tar` 8.1.8. Frontend PostCSS is 8.5.35. Critical audit findings on the root app are gone. Frontend `npm audit` is clean. Electron is 45.7.0, electron-builder is 26.18.0, and Vite is 8.4.2. Root audit highs are gone; 11 moderates remain inside the builder toolchain.
- `tests/__pycache__` is untracked. `.gitignore` covers `__pycache__`, `.next`, and `*.tsbuildinfo`.
- Gallery copies a provider response into IndexedDB when fetch succeeds. `localStorage` stores a flag, not a `blob:` URL.
- GitHub Actions (`.github/workflows/ci.yml`) runs desktop lint, Node tests, and Vite build; Next typecheck, lint, and build; and Python unit tests. No deploy and no secrets.
- Draft privacy and terms pages at `/privacy` and `/terms`, plus the desktop privacy note. Both say they are drafts. `robots` is noindex. They are not a store URL.
- Tests: Python `unittest discover` covers tickets, rate limits, credit redaction, and path/model folders. Node tests cover PBKDF2 migration, gallery storage records, and the Next rate limiter.

## What is left

These still need a product decision or a later pass. Billing was not touched: checkout still fails closed, and no Stripe keys were added.

- **Which product ships.** Electron studio, the self-hosted pipeline, or a new iOS/Android app. There is no Expo app. `expo-doctor` and `expo prebuild` do not apply.
- **Real accounts.** PBKDF2 hashes and credits still live on the device. Deletion does not reach a server. The Next proxy is not a per-user login.
- **Real checkout.** Pro ($29) and Pro Max ($99) are still on screen. Nothing confirms a payment. Leave it unwired until Jamil sets up a processor outside this repo.
- **A render that finishes on a GPU.** The socket contract and the ticket flow work. The pipeline still needs weights on disk and a machine that can run them. The desktop app refuses every video model.
- **Voice cloning / SadTalker** is still not built. The consent gate is hidden until its flag is on, and even then it refuses the job.
- **`ModelRouter.route()` is unused.** Vast.ai raises `NotImplementedError`. The prompt parser does not call an LLM.
- **A short engine error line** can still reach the client after paths and tokens are redacted. Stack traces are not shown.
- **Inside the Compose network** the engine binds `0.0.0.0` so the frontend container can reach it. The published ports are `127.0.0.1` only. CORS is an allow-list, not `*`.
- **Side branches** `origin/feat/video-editor` and `origin/feat/photoshop-editor` were not merged and were not edited.

### Group C dependency bumps

Tried one at a time. Kept a bump only when typecheck, tests, and the production build passed.

| Package | Was | Now | Result |
|---|---|---|---|
| electron-builder | 25 | 26.18.0 | Kept (`fc98c4b`). Typecheck, tests, and Vite build passed. |
| electron | 33 | 45.7.0 | Kept (`3dcacf6`). `electron --version` prints 45.7.0. Same checks passed. |
| vite | 5.4 | 8.4.2 | Kept (`d1f406d`), with `@vitejs/plugin-react` 5.2.0 so the plugin accepts Vite 8. The build warns that `vite.config.ts` is loaded as CommonJS. It still builds. Do not set `"type": "module"` on the root package: Electron's main process is CommonJS. |
| next | 15.5.29 | 16.5.1 tried, not kept | Reverted before commit. `npx next lint` is gone, so CI's lint step exits with "Invalid project directory .../lint". The production CSS still contained raw `@tailwind` rules, so utility classes were not generated even though `next build` exited 0. |

Root `npm audit` before these bumps: 0 critical, 10 high, 15 moderate (25 total). After the three kept bumps: 0 critical, 0 high, 11 moderate. The remaining moderates are `@electron/asar`, `@electron/universal`, `app-builder-lib`, `dmg-builder`, `electron-builder`, `electron-builder-squirrel-windows`, `electron-winstaller`, `glob`, `minimatch`, `rimraf`, and `temp`. Frontend audit stayed 0.

## Questions for Jamil

1. What ships in 2027: the Electron app, the self-hosted web pipeline, or a new iOS/Android app?
2. Who pays for a generation: the user's own provider keys, or Momentum Labs keys behind a credit balance?
3. Are Pro at $29 and Pro Max at $99 real prices, or leftover demo copy?
4. Is voice cloning or a talking-head feature in scope? The drafts already say permission is required before any upload.
5. Which machine is production: the Windows GPU box, RunPod, or fal.ai?
6. Should `feat/video-editor` and `feat/photoshop-editor` land later, under a separate decision? This pass did not touch them.
7. **License.** `package.json` says MIT. There is no `LICENSE` file. The README says the code is yours. This pass did not pick one. Which license should the repo carry, and who is the copyright holder?
8. Who reviews the privacy and terms drafts, and what public URL should they live on once they are no longer drafts? Do not point a store listing at `/privacy` or `/terms` in this repo until that review is done.

## Handback to Hermes

Stay on `fix/launch-2027` and on draft PR #2. Do not merge. Do not open another PR. Do not edit PR #1 or the photoshop/video-editor branches.

Do not add Expo, splash plugins, or `expo-secure-store`. Do not wire Stripe, do not deploy, and do not commit a real token.

Read this file before editing auth again. The master token lives only on the server. The fallback page uses `POST /api/session`. Passwords are PBKDF2. Gallery bytes are in IndexedDB. CI is `.github/workflows/ci.yml`.

If CI on PR #2 is red, fix that on this branch. The remaining product choices are the questions for Jamil, especially the license and which client is the 2027 launch.
