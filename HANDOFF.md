# The Canvas — launch handoff (2027)

Updated 2026-12-12 on `fix/launch-2027` after batch 3. Draft PR only: https://github.com/onlythefinestjamil/the-canvas/pull/2. Do not merge. Do not open a second PR. Do not touch PR #1 or `feat/photoshop-editor` / `feat/video-editor`.

Batch 5 stopped at `cca586c` during English-only Next i18n (catalog plus generate, header, and sign-in). Still open: the rest of the Next strings, and the final handoff refresh that links `docs/decisions/product-path.md` and `docs/decisions/accounts-and-billing.md`.

Public repo. No live secrets belong in git. Checkout still fails closed. No Stripe keys were added.

## Current state

Three clients share this repo. None of them is an iOS or Android app, and this is not an Expo project.

1. **Electron studio** (repo root). React 19, Vite 8.4.2, Electron 45.7.0, electron-builder 26.18.0. Four image providers are called from the renderer with a key stored in `safeStorage`. Video models and Midjourney are disabled and do not send a request. Accounts are local. Checkout fails closed.
2. **Local engine** (`web_ui.py`, `the_canvas/`, `main.py`). FastAPI on port 8787. Generation requires `CANVAS_API_TOKEN` or a 120-second HMAC ticket. Paths default to `./models`, `./outputs`, and `./temp`. `CANVAS_MOCK=1` writes a tiny black MP4 and skips weights.
3. **Next.js 16 app** (`frontend/`). Proxies the engine. The browser never receives `CANVAS_API_TOKEN`. ESLint is the flat CLI (`npx eslint .`). Tailwind runs through `postcss.config.mjs`, so production CSS contains utilities and not raw `@tailwind` rules.

`ModelRouter` is a catalog for `/api/models` and `/api/status`. It does not dispatch a job. `route()` was removed in `39c25bc` because nothing called it and the pipeline always runs locally (or the mock file). fal.ai, Replicate, and RunPod stay named in the catalog and are not called. Vast.ai still raises `NotImplementedError` in `cloud_gpu.py` and is not on the generation path.

## Security posture

- Compose publishes `127.0.0.1:8787` and `127.0.0.1:3000` only. Inside the container the engine binds `0.0.0.0` so the frontend container can reach it. A bare `python web_ui.py` binds `127.0.0.1`.
- `CANVAS_API_TOKEN` is read by the Next server and the engine. The Compose frontend service receives it from the environment. `.env.example` files hold the placeholder `replace-with-a-long-random-string` only.
- The Next proxy requires an httpOnly HMAC session cookie, an allowlist, and a traversal check. The cookie is minted only when the browser `Origin` matches the `Host` header. Next rewrites `127.0.0.1` to `localhost` on `nextUrl`, so the check must not use `nextUrl.host` (`30f9b25`). That was why CI run 49036848500 failed the smoke test.
- Desktop provider keys use Electron `safeStorage` over IPC. There is no `VITE_*_API_KEY` path. Legacy `localStorage` copies are migrated and then removed.
- The Electron renderer has `contextIsolation`, `sandbox`, and `nodeIntegration: false`. Navigation and `window.open` stay on the app origin. IPC file names and provider keys are validated (`dae4666`).
- Next responses set CSP (`frame-ancestors 'none'`), Referrer-Policy `no-referrer`, Permissions-Policy, and `X-Content-Type-Options: nosniff` (`a10240c`). Dev CSP allows `unsafe-eval` so `next dev` can run. Production does not.
- Engine failures return a code such as `generation_failed`. The browser maps the code to a sentence written in this repo. Exception text, including a redacted line, is logged on the server and is not sent to the client (`ce9faca`).
- Output downloads accept only a single safe file name, and the mock writer does the same. Prompt duration parsing uses a bounded regular expression so a long prompt cannot stall the parser.
- A full-history scan found no committed live key. Nothing in this repo needs rotation because of a committed value.
- Root `npm audit` is clean after overrides for `glob` 15.0.3, `minimatch` 11.0.13, `rimraf` 6.1.5, `@electron/asar` 4.3.4, and `@electron/universal` 3.0.6 (`1a2386d`), on top of `tar` 8.1.8 and `cross-spawn` 7.1.2. Frontend audit is clean.
- Passwords for new local accounts are PBKDF2-HMAC-SHA256, 600,000 iterations, with a per-user salt. SHA-256 remains only to verify an old local account once.

Anyone who can open the Next app on this machine can still ask that server to generate, because the server holds the install token. The session cookie and the rate limit slow a loop. They are not a user account.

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
export CANVAS_API_TOKEN=replace-with-a-long-random-string
python web_ui.py                         # :8787
```

Copy `.env.example` and `frontend/.env.example`. Do not commit the copies. `.gitignore` ignores `.env.*` and then un-ignores `.env.example`.

Python tests do not need torch:

```bash
python -m unittest discover -s tests -v
```

CI (`.github/workflows/ci.yml`) runs desktop lint, Node tests with a coverage table, and the Vite build; Next typecheck, `eslint .`, and `next build`; the Next Playwright smoke test against mock mode; an Electron smoke test under Xvfb; and Python tests with Ruff, mypy, and `coverage report`. Coverage is printed and does not fail the job. CodeQL is a separate workflow. No deploy and no secrets.

Batch 4 added Ruff and mypy, stricter TypeScript (`noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`, `noImplicitReturns`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Dependabot, CodeQL, a prompt blocklist, per-client job caps, and job cancel/timeout/retry/cleanup. See `docs/ARCHITECTURE.md` and `docs/GPU_SETUP.md`.

## Coverage

Measured on 2026-12-12 with the CI commands (`coverage report` for `the_canvas`, and `node --test --experimental-test-coverage` for the TypeScript and Electron files the suite imports). Coverage is printed and does not fail the job.

Before the batch 5 tests:

| Suite | Line coverage | Thin spots |
|---|---|---|
| Python `the_canvas` | 53% (1,068 statements, 500 missed) | `cloud_gpu.py` 0%, `video_engine.py` 14%, `image_engine.py` 16%, `audio_engine.py` 21%, `compositor.py` 25%, `pipeline.py` 35% |
| Node | 89.52% of imported files | `adjust.ts` 72%, `storage.ts` 79%, `auth.ts` 85%. `billing.ts` was not imported, so it was absent from the report. |

After:

| Suite | Line coverage | Same spots |
|---|---|---|
| Python `the_canvas` | 93% (77 missed) | `cloud_gpu.py` 100%, `compositor.py` 100%, `video_engine.py` 96%, `image_engine.py` 91%, `audio_engine.py` 81%, `pipeline.py` 99% |
| Node | 93.65% of imported files | `adjust.ts` 100%, `storage.ts` 94%, `auth.ts` 92%. `billing.ts` is now in the report at 63%. The test covers the fail-closed path only. The fetch branch stays unrun because no checkout endpoint is configured. |

The new Python tests fake torch, diffusers, FFmpeg, and HTTP. They do not download weights and they do not call a provider.

## Launch checklist

### Done on this branch

- Install token stays on the server. Session cookie, allowlist, and traversal checks are in place. Compose ports are localhost-only.
- Desktop keys use `safeStorage`. No `VITE_*_API_KEY` path. Passwords for new local accounts are PBKDF2.
- Electron sandbox, CSP, navigation limits, and IPC checks. Next security headers. Engine errors are codes.
- Root and frontend `npm audit` are clean. Ruff and mypy run in CI. TypeScript strict checks listed above are on.
- Mock render, image-filter baking, consent flag (off, and it does not clone), unwired-model explanations, Playwright smoke tests for Next and Electron.
- Prompt blocklist in `content_blocklist.txt`. One job at a time per client, 120 seconds, 1920px edge, unless the env overrides say otherwise. Jobs can time out, cancel, retry a transient failure once, and delete stale temp files.
- Draft privacy and terms pages. They say they are drafts.

### Needs Jamil

- **Product choice.** Electron studio, the self-hosted pipeline, or a new iOS/Android app. There is no Expo app.
- **Accounts.** Hashes and credits still live on the device. Deletion does not reach a server.
- **Checkout.** Pro ($29) and Pro Max ($99) are on screen. Nothing confirms a payment. Leave it unwired until a processor exists outside this repo.
- **Legal.** Who reviews `/privacy` and `/terms`, and what public URL they get. Do not point a store listing at those paths until that review is done.
- **License.** `package.json` says MIT. There is no `LICENSE` file. Who holds the copyright?
- **Signing.** No release build and no signed installer from this branch. Mac and Windows packaging still need his certificates.
- **Security contact.** `SECURITY.md` is a placeholder until he names an address.
- **Blocklist.** `content_blocklist.txt` is a baseline, not a full policy. He should add and remove phrases.
- **GPU machine.** Weights and a real render are documented in `docs/GPU_SETUP.md` and have not been confirmed on the Windows box.
- **Voice cloning / SadTalker.** Not built. The consent flag stays off.
- **Side branches.** `feat/video-editor` and `feat/photoshop-editor` were not merged.
- **Vite warning.** `vite.config.ts` loads as CommonJS. Do not set `"type": "module"` on the root package.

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

Do not add Expo, splash plugins, or `expo-secure-store`. Do not wire Stripe, do not deploy, do not sign a release, and do not commit a real token.

Read this file before editing auth again. The install token lives only on the server. Session minting compares `Origin` to the `Host` header, not to `nextUrl.host`. The fallback page uses `POST /api/session`. Engine errors are codes. Prompts can be refused by `content_blocklist.txt`. Passwords are PBKDF2. Gallery bytes are in IndexedDB. Desktop keys are in `safeStorage`. CI is `.github/workflows/ci.yml`. Next lint is `npx eslint .`. Python lint is `python -m ruff check` and `python -m mypy`.

If CI on PR #2 is red, fix that on this branch. The remaining product choices are the questions for Jamil, especially the license and which client is the 2027 launch.
