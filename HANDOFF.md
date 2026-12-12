# Handoff — Launch 2027 fixes

<<<<<<< HEAD
Draft PR: https://github.com/onlythefinestjamil/the-canvas/pull/2
=======
Audit date: 2026-12-12. This file is the audit plus the fix log. It does not pick a license.

## Fix progress

### Auth design (done in this branch, not yet the whole list)

`CANVAS_API_TOKEN` is no longer returned to the browser.

- The Next app generates through `POST /api/generate/stream`. That route runs on the Next server, opens the engine WebSocket itself, and attaches `CANVAS_API_TOKEN` there. The SSE body is progress JSON. The token is not a response field.
- REST calls from the browser go to the Next proxy (`/api/[...path]`), which adds `Authorization` on the server and forwards `X-Canvas-Client` so the engine can rate-limit the browser rather than only localhost.
- The fallback page `web/index.html` calls `POST /api/session` on the engine and receives a 120-second HMAC ticket. The ticket is signed with the install secret and does not contain it. The page sends that ticket on the WebSocket and on credits/output fetches. A stolen ticket dies in two minutes and cannot mint more tickets that outlive the secret.
- Generation (`POST /api/generate` and websocket `generate`) is limited per client, default 8 per minute (`CANVAS_RATE_LIMIT_PER_MINUTE`). Session minting has a higher window so the fallback page can load history.
- A claimed client id is honored only when the TCP peer is loopback, so a remote caller cannot spoof the Next proxy's client key.
- `/api/status`, `/api/models`, and `/api/credits` require the master token or a live ticket. Credit entries returned by the API omit `prompt` and `output`.
- `/api/session-token` is gone.

Anyone who can open the Next app can still ask that server to generate, because the server holds the secret. That is the proxy design. Rate limiting is what slows a loop. It is not a user account.
>>>>>>> 9aee9d2 (Keep the engine token on the server and rate-limit generation.)

Do not open a second PR. Do not merge. This repo is Electron + Vite, a Next.js engine UI, and a FastAPI pipeline. It is not Expo. Skip expo-doctor, prebuild, splash, and expo-secure-store.

## What changed

- Paid checkout fails closed until `VITE_STRIPE_PUBLISHABLE_KEY` and `VITE_CHECKOUT_ENDPOINT` are set. It never reports a successful charge. Signup cannot grant Pro or Pro Max. `upgradePlan` writes the plan onto the stored account.
- Passwords are SHA-256. A legacy demo hash upgrades on the next login. Settings can delete the local account. This is still a local demo in `localStorage`, not a server account.
- Settings does not save blank API key fields over saved keys. Production builds do not inline `VITE_*` provider secrets.
- DALL·E sizes and the Stability aspect ratio match the published APIs. Midjourney, Kling, Sora, Runway, Pika, Seedance, and MiniMax are labeled not wired and do not call placeholder URLs.
- Blob gallery previews are marked expired after reload. Image adjustments are stored on the gallery item.
- The engine emits `type: "done"` and `type: "error"`. The Next UI also accepts the old progress completion. Next.js 15 route `params` are awaited. The WebSocket URL no longer doubles the scheme.
- `POST /api/generate`, output downloads, and generation WebSockets require `CANVAS_API_TOKEN`. CORS is an explicit origin list, not `*`.
- `safe_title` is always set. `config.yaml` and Compose use `./models`, `./outputs`, and `./temp` (override with `CANVAS_MODEL_DIR`, `CANVAS_OUTPUT_DIR`, `CANVAS_TEMP_DIR`). `requirements.txt` includes FastAPI, uvicorn, and websockets.
- Privacy copy is in the desktop footer and at `/privacy`.
- ESLint is configured. `npm test` runs 11 Node tests and 12 Python tests. `npm audit fix` removed the `cross-spawn` critical without a major upgrade. Committed `__pycache__` files are removed.
- `setup.ps1` and `download_models.sh` use `./models` (or `CANVAS_MODEL_DIR`) and the same folder names as `CanvasConfig.model_path`. The credit log defaults to `outputs/credits.json`. `web/index.html` sends the API token and plays `/api/output` with that token.

## How to verify

```bash
npm test
npm run typecheck
npm run lint
npx vite build
npx electron-builder --dir
cd frontend && npm run typecheck && npm run lint && npm run build
python3 -m compileall -q the_canvas web_ui.py main.py
python3 -c "import fastapi"
```

Results on this branch: root `tsc` pass, root `eslint` pass, `npm test` 11 + 12 pass, `vite build` pass, `electron-builder --dir` pass (unsigned linux unpacked, Electron 33.4.11), frontend `tsc` pass, `next lint` pass, `next build` pass (Next 15.5.29), `compileall` pass, `import fastapi` pass (0.168.0) after installing the web requirements.

`npm audit` root before: 27 (12 moderate, 13 high, 2 critical). After the non-breaking fix: 26 (12 moderate, 13 high, 1 critical). Frontend audit stayed 2 (1 moderate, 1 high).

No committed secrets were found. Placeholders only: `.env.example`, `frontend/.env.example`.

<<<<<<< HEAD
## Needs Jamil

- No iOS or Android client. App Store / Play need a new app (bundle id, splash, icons, privacy manifest, permission strings). Not started.
- Server accounts and deletion. This build is a labeled local demo.
- Stripe secret, price ids, and a webhook before a paid plan changes. Placeholders: `VITE_STRIPE_PUBLISHABLE_KEY`, `VITE_CHECKOUT_ENDPOINT`.
- Set `CANVAS_API_TOKEN` on the engine and the Next server. `/api/session-token` gives that token to any browser that can open the Next app. Do not commit a real value. Rotate it if a host is public.
- A public HTTPS privacy URL and terms text. In-app copy is not an App Store or Play URL. Sign in with Apple only if social login is added.
- Mac App Store signing. The mac target is still an unsigned DMG.
- Major upgrades `npm audit fix` will not do: Electron 33 → 45, electron-builder 25 → 26 (remaining critical is `tar`), Vite 5 → 8, Next 15 → 16 (PostCSS).
- Real APIs for Sora, Runway, Pika, Seedance, MiniMax, Midjourney, and Kling.
- If an older production build had `VITE_*` provider keys set, rotate those keys. Do not set provider secrets in `VITE_*` for a store build.
=======
`frontend/.env.example` sets `NEXT_PUBLIC_API_URL` and an empty server-only `CANVAS_API_TOKEN`. Copy it to `frontend/.env.local` and do not commit it. The browser does not receive that token.

CLI:

```bash
pip install -r requirements.txt
python main.py "30-second promo for a junk hauling business"
python -m unittest tests.test_messages tests.test_paths
```

`requirements.txt` now includes FastAPI, uvicorn, and websockets. It still does not include kokoro, openai, or numpy. A dry-run on this machine resolved torch 2.15.0 and the NVIDIA CUDA 13 wheels. That install was not performed. `config.yaml` no longer points at `H:`. `setup.ps1` and `download_models.sh` still download into `H:/models/<short name>`, while `CanvasConfig.model_path` looks for `<model_dir>/<org>_<repo>`. A finished download is still invisible to the loader.

`web/index.html` still opens `/ws` and sends a generate message with no `token`. The server now rejects that, so the fallback page cannot start a job.

Docker Compose mounts `./models`, `./outputs`, and `./temp` (or the `CANVAS_*_DIR` env vars) instead of `H:`. The backend image installs all of `requirements.txt`, including torch.

## Command results

Node v22.24.0, npm 10.9.9, Python 3.12.3. FFmpeg 6.1.1 is installed. No GPU workload was run.

On `main` at `21bd030`:

| Command | Result |
|---|---|
| Root `npm ci` | Pass. `npm audit`: **27** (12 moderate, 13 high, 2 critical: `cross-spawn`, `tar`). High set includes `electron` 33 and `vite` 5. |
| Root `npx tsc --noEmit` | Pass, 0 errors. |
| Root `npx vite build` | Pass. Vite 5.4.21. |
| `npx electron-builder --dir` | Pass. electron-builder 25.1.8, Electron 33.4.11, unsigned `release/linux-unpacked`. |
| Root lint / test | No scripts. |
| `frontend` `npm install` | Pass. `npm audit`: **2** (1 moderate via Next, 1 high: `postcss`). |
| `frontend` `npx tsc --noEmit` | **Fail.** `src/app/page.tsx(74)` TS2560 and TS7006. |
| `frontend` `npx next lint` | **Fail**, exit 1. No ESLint config. Interactive setup prompt. 0 files linted. |
| `frontend` `npx next build` | **Fail.** Invalid `GET` params type on `src/app/api/[...path]/route.ts`. |
| `python3 -m compileall` | Pass. |
| `import fastapi` | **Fail.** `ModuleNotFoundError` (not installed in this environment). |
| `pip install -r requirements.txt --dry-run` | Resolved, including torch 2.15.0 and CUDA 13 wheels. Not installed. FastAPI was not in the set on `main`. |

Re-checked on this branch after `4bfe17f`:

| Command | Result |
|---|---|
| Root `npx tsc --noEmit` | Pass, 0 errors. Also passed at `af49d86`. Vite and electron-builder were not re-run after the later commits. |
| `frontend` `npx tsc --noEmit` | Pass, 0 errors. |
| `frontend` `npx next build` | Pass. Next.js 15.5.29. Routes: `/`, `/privacy`, `/api/[...path]`, `/api/session-token`. It warned that the repo-root lockfile was chosen as the workspace root over `frontend/package-lock.json`. |
| `python3 -m unittest tests.test_messages tests.test_paths` | Pass. 12 tests. |
| `frontend` `next lint` | Not re-run. There is still no ESLint config. |
| pytest / expo-doctor / expo prebuild | No Expo project. Nothing to run. |

## Secrets

No committed secrets in the tree or in git history (history scanned through `21bd030`, plus the three fix commits, which add only empty placeholders).

Checked for OpenAI-style `sk-` keys, AWS access key ids, GitHub tokens, Slack tokens, Stripe keys, Google API keys, private-key blocks, and assigned secret values. The only env examples are `.env.example` and `frontend/.env.example`. `config.yaml` API key fields are empty strings. The Meta ads notes use placeholders, not live tokens. `tests/test_messages.py` sets `CANVAS_API_TOKEN` to the literal `test-token-value` inside the test and clears it afterward. That is a fixture, not a credential.

Do not rotate anything from this scan. Provider keys typed into the desktop app, or present in a `vite` dev build via `VITE_*`, still land in the browser. Production `bundledKeys()` returns nothing unless `import.meta.env.DEV` is set. `CANVAS_API_TOKEN` is a shared install secret. `/api/session-token` returns it to whoever can call the Next app. Do not commit a real value.

## What was true on main

Confirmed at `21bd030`, before the fix commits:

- Stack is Electron + Vite + React, a FastAPI pipeline, and a separate Next app. Not Expo.
- No committed secrets. On `main`, `src/lib/storage.ts` copied every `VITE_*` provider key into the client bundle.
- Root typecheck, Vite build, and `electron-builder --dir` passed. Frontend typecheck, lint, and build failed as in the table above. Python syntax was valid. FastAPI was not installed and was not listed in `requirements.txt`.
- Auth was `localStorage` plus a non-crypto hash, with no account deletion. Signup offered Pro ($29) and Pro Max ($99) and then stored `free`. `startCheckout` waited 700ms and returned success. `upgradePlan` updated the session only, so the next login came back as Free.
- Sora, Runway, Pika, and MiniMax used URLs that are not those vendors' APIs. Midjourney and Kling were not dispatched. DALL·E sizes and the Stability aspect string were wrong. Saving Settings could wipe keys because state was captured before `loadSettings()` finished.
- The server emitted completion as `{ "type": "progress", "status": "done" }`. Next and `web/index.html` waited for `type === "done"`, so neither UI finished a job.
- CORS was `*` with credentials. `POST /api/generate` and `/ws` had no auth and no rate limit. The process binds `0.0.0.0:8787`.
- `safe_title` was unset when `--output` was passed (`NameError`). Config and Compose used `H:`.
- No privacy page, no tests. Gallery items kept `blob:` URLs. Image-editor sliders were not saved.

One correction to that earlier write-up: on `main`, `upgradePlan` did save the session. It did not save the user record, and login restored Free. Signup really did ignore the plan the dialog collected.

Also missed there, and still true unless noted below: `ModelRouter.route()` is never called. Download folder names do not match `model_path`. The Next WebSocket URL fallback used to build `ws://://...` (that fallback is fixed on this branch). kokoro, openai, and numpy are still undeclared. `/api/credits` returns prompts and paths. Vast.ai raises `NotImplementedError`. The prompt parser never calls an LLM. SadTalker is named and there is no lip-sync module and no voice-consent step, because voice cloning is not implemented. The README license sentence and `package.json` disagree. `feat/video-editor` and `feat/photoshop-editor` were not in the earlier audit. The fix prompt given to the other agent is an Expo template (`expo-dev-client`, `expo-splash-screen`, `expo-secure-store`, `expo-doctor`, `expo prebuild`). This repo has none of that.

## What the fix commits already did

Do not revert these.

- `278e0a8` — checkout returns success only for Free. Paid plans error unless Stripe env placeholders are set, and even then the app only redirects and does not mark the plan paid. Signup cannot grant Pro or Pro Max. `upgradePlan` writes the stored account. Passwords are SHA-256 of email plus password. Settings can delete the local account. The UI says it is a local demo.
- `af49d86` — Settings no longer erases saved keys. DALL·E sizes and the Stability aspect/URL are corrected. Unwired video providers and Midjourney do not send a request. Production builds skip `VITE_*` key inlining. `blob:` gallery URLs become an error after reload.
- `4bfe17f` — the engine emits `type: "done"` and `type: "error"`, and the Next page accepts those and the old `status` values. Next 15 route params are awaited. `GET` and `POST` no longer forward the caller's headers; the proxy adds `Authorization` from the server env. Generation and `/api/output` require `CANVAS_API_TOKEN` (constant-time compare). CORS is an explicit origin list. `safe_title` always comes from `project_slug`. Paths no longer assume `H:`. FastAPI, uvicorn, and websockets are in `requirements.txt`. A local privacy note is linked from the Electron app and from `/privacy`. Twelve unit tests cover the envelope, the token, and the path helpers. `.env.example` exists at the repo root.

`next build` and frontend `tsc` pass after that third commit. Root `tsc` passes. The twelve Python tests pass.

## Prioritized fixes

Effort is the size of the change. Small: one module, no new service. Medium: a few modules, or a security pass. Large: a new account system, a new client, or real billing.

### P0 — still blockers for a public 2027 launch

1. **Pick the product.** Electron studio, self-hosted pipeline plus one web UI, or a new iOS app. The attached fix prompt assumes Expo. This tree is not Expo, and `expo-doctor` / `expo prebuild` will fail. Large. Needs Jamil before more feature work.
2. **Real accounts, or keep the local-demo label.** Passwords are now PBKDF2 on the device (older SHA-256 and toy hashes upgrade on the next login). Credits are still local. Deletion does not reach a server. A store launch needs server accounts. Large.
3. **Do not charge yet.** Fake success is gone. Pro ($29) and Pro Max ($99) are still on screen, and there is no backend that creates a Stripe session. Leave billing unwired. Large, and out of scope until Jamil sets up a processor outside this repo.
4. **A generation that can actually render.** The socket contract is fixed, and a missing token now fails closed. The pipeline still needs model weights, the undeclared audio libraries, and a GPU machine. The Electron app can call four image APIs and refuses every video model. `web/index.html` does not send `token`, so that page cannot generate. Large for a real render, small to teach the fallback page the token.
5. **The API gate is still not a user account.** The master token stays on the server, generation is rate-limited, and credits no longer echo prompts. Anyone who can reach the Next app can still ask it to generate, and the process still listens on `0.0.0.0`. Per-user auth is the remaining piece. Medium.
6. **Provider keys still leave the desktop app.** The four wired image calls are made in the browser with the user's key. Production builds no longer embed `VITE_*` keys. A server-side proxy is the durable fix. Medium.
7. **Store-ready legal pages.** `/privacy` and the Electron note describe this local build and say they are not an App Store or Play policy URL. There is no terms page. Small to add pages. The text has to come from Jamil.
8. **iOS and Android, only if that is the launch.** There is no mobile project. Electron id is `com.momentumlabs.canvas`, version `1.0.0`, no build number. Icons exist for the desktop app only. Large. Needs Jamil.

### P1 — should fix on the chosen product

- Send `token` from `web/index.html`, or stop serving that page as a generator. Small.
- Align `setup.ps1` and `download_models.sh` folder names with `CanvasConfig.model_path`, and stop telling those scripts to use `H:` only. Small.
- Declare kokoro, openai, and numpy, or stop importing them. Small.
- Upgrade `tar`, `cross-spawn`, and PostCSS where the fix is non-breaking. Electron 33 and Vite 5 are high advisories; a major bump needs a smoke test. Medium.
- Add a non-interactive ESLint config. Extend tests past the message envelope: checkout does not grant a paid plan, and the fallback page sends a token. Medium.
- Remove `tests/__pycache__` from git and ignore `__pycache__`. Small.
- Persist gallery bytes instead of expiring provider URLs. Image-editor filters are still not saved and are not baked into the download. Medium.
- If talking-head or voice cloning is in scope, add a consent step before any upload. The feature is not in the tree. Medium once scoped.
- Add a `LICENSE` that matches Jamil's decision. Small.
- Stop returning raw exception strings from generate and credits. Small.
- Use `ModelRouter.route()` or stop describing it as the brain. Vast.ai is unimplemented. The prompt parser does not call an LLM. Medium.
- CI for `tsc`, `next build`, and `python -m unittest`. Set `outputFileTracingRoot` so Next stops picking the root lockfile. Medium.
- Decide whether `feat/video-editor` and `feat/photoshop-editor` land. Needs Jamil.

### P2

- Open Graph image, `robots.txt`, and a sitemap, if the web app is public.
- Product analytics, after Jamil picks a vendor. Nothing is wired.
- Sign in with Apple, usage strings, and a privacy manifest. These wait on an iOS app. Do not add them to satisfy the Expo prompt.
- Signed desktop builds. The `--dir` run produced an unsigned Linux unpack.
- Replace `@app.on_event("startup")` with a lifespan handler.
- Remove or use `content_presets` in the prompt parser.
- Move the Meta ads notes out of this product repo. On `main`, `frontend/package.json` listed `lucide-react` twice; the file on this branch lists it once.
- Timeout the RunPod status poll. The Docker image will be huge because it installs torch.

## Open questions for Jamil

1. What ships in 2027: the Electron app, the self-hosted web pipeline, or a new iOS/Android app? The other fix prompt assumes Expo. This repo is not Expo.
2. Who pays for a generation: the user's own provider keys, or Momentum Labs keys behind a credit balance?
3. Are Pro at $29 and Pro Max at $99 real prices, or leftover demo copy?
4. Is voice cloning or SadTalker in scope? If yes, what consent rule should block a generation?
5. Which machine is production: the Windows RX 6800 box, RunPod, or fal.ai?
6. Should `feat/video-editor` and `feat/photoshop-editor` land before launch?
7. Is the code MIT or proprietary? Who is the privacy and terms contact? The local privacy note is not a store URL.
8. Hermes should keep going on `fix/launch-2027` and should ignore every Expo-only step.

## Handback to Hermes

The audit is this file. `main` `21bd030` matched the earlier audit, with the corrections above. Three fix commits were already on `fix/launch-2027` before this handoff was pushed. Draft PR #2 is the only PR to use.

Do this next:

- Stay on `fix/launch-2027`. Push to PR #2. Do not open another PR and do not merge.
- Do not add Expo, `expo-dev-client`, `expo-splash-screen`, or `expo-secure-store`. There is no AsyncStorage app to migrate. Report the missing iOS app as a product decision.
- Do not revert `278e0a8`, `af49d86`, or `4bfe17f`. Re-read `src/lib/billing.ts`, `src/lib/auth.ts`, `web_ui.py`, and `frontend/src/lib/generation.ts` before editing them. Checkout already fails closed. The socket `type` bug, the Next params bug, `safe_title`, the `H:` defaults, and the FastAPI dependency line are already addressed.
- Do not put live Stripe, fal, or provider keys in the repo. Empty placeholders only. This audit found no committed secret to rotate.
- The token handoff, rate limit, credits lock, and fallback-page ticket are in. Still open after that: drop committed `__pycache__`, add ESLint, and the rest of the fix list below. Skip store listing work until Jamil says the launch is iOS.
- `feat/video-editor` is newer than `main` and was not part of this audit. Look there before rewriting the editor.

Verification so you do not have to rediscover it: on `main`, root `tsc`, `vite build`, and `electron-builder --dir` passed, and frontend `tsc` / `next lint` / `next build` failed. After `4bfe17f`, root `tsc`, frontend `tsc`, and `next build` pass, and `python3 -m unittest tests.test_messages tests.test_paths` passes (12 tests). FastAPI is declared now and was not installed in this environment. There is still no ESLint config and no Expo app.
>>>>>>> 9aee9d2 (Keep the engine token on the server and rate-limit generation.)
