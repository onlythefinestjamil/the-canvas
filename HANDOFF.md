# The Canvas — launch handoff (2027)

Audit date: 2026-12-12. This file is the audit. It does not change product code.

Reviewed tree: `main` at `21bd030`. This branch: `fix/launch-2027` at `af49d86` (two fix commits already on the branch) plus this handoff. Draft pull request, already open: https://github.com/onlythefinestjamil/the-canvas/pull/2 — do not open a second PR, and do not merge.

Owner: Jamil Mateen Johnson, Momentum Labs. Public repo `onlythefinestjamil/the-canvas`.

## Current state

The Canvas is not one app. Three clients share this repo, and none of them is an iOS or Android project.

1. **Electron studio** (repo root). Electron 33, React 19, Vite 5. Package name "Universal AI Creative Studio". Calls OpenAI, Stability, fal.ai, and Google from the browser with a key the user typed into Settings. Auth, plans, and credits live in `localStorage`. This is the app `npm run dev` starts.
2. **Local video pipeline** (`main.py`, `the_canvas/`, `web_ui.py`). FastAPI on port 8787 plus a CLI. Plan is a sentence splitter. Images/video are meant to run locally (FLUX, Wan, LTX, Kokoro) with an optional fal.ai fallback. `ModelRouter.route()` is never called. SadTalker is named in config and the router, and there is no lip-sync module.
3. **Next.js 15 app** (`frontend/`). A second UI for that pipeline. It does not build. Its WebSocket client does not match the server.

`origin/feat/video-editor` (tip `d42420a`, 2026-11-05) is 8 commits ahead of `main` and 8 behind. `origin/feat/photoshop-editor` (tip `663818d`, 2026-10-31) is also unmerged. Neither was audited. There is no `staging` branch.

There is no test suite, no ESLint config, no GitHub Actions, no `LICENSE` file, no privacy page, and no terms page. `package.json` says MIT. The README says the code is yours.

## How to run

Desktop studio, from the repo root:

```bash
npm ci
npm run dev          # Vite on :5173, then Electron
npx tsc --noEmit
npx vite build
npx electron-builder --dir
```

Root `package.json` has no `lint` or `test` script.

Next UI plus API:

```bash
cd frontend && npm install && npm run dev    # Next on :3000
# from the repo root, once Python deps exist:
python web_ui.py                             # FastAPI on :8787
```

`frontend/.env.example` sets `NEXT_PUBLIC_API_URL=http://localhost:8787` and `NEXT_PUBLIC_WS_URL=localhost:8787`. Copy it to `frontend/.env.local`. There is no root `.env.example`. `.gitignore` ignores `.env.*`, so a new example file will not show up in `git status` unless it is forced.

CLI, the path the README documents:

```bash
pip install -r requirements.txt
python main.py "30-second promo for a junk hauling business"
python main.py --credits
```

That CLI path is aimed at a Windows PC with an AMD RX 6800, 128 GB RAM, and models on `H:`. `config.yaml` points `model_dir`, `output_dir`, and `temp_dir` at `H:/`. `docker-compose.yml` bind-mounts `H:/models` and `H:/canvas-outputs`, which does not work on Linux. The image sets `CUDA_VISIBLE_DEVICES` for a DirectML/AMD project.

Model folders do not match the loader. `setup.ps1` and `download_models.sh` save weights to `H:/models/Wan2.2-T2V-A14B` (and `FLUX2-Klein-4B`, `LTX-2.3`, `Kokoro-82M`). `CanvasConfig.model_path` joins `model_dir` with the repo id after replacing `/` with `_`, so the engine looks for `H:/models/Wan-AI_Wan2.2-T2V-A14B`. A finished download is invisible to the loader, which then tries Hugging Face again.

`requirements.txt` does not list FastAPI, uvicorn, kokoro, openai, or numpy. The Dockerfile installs FastAPI, uvicorn, and websockets after the requirements file. `setup.ps1` never installs FastAPI, then tells you to run `python web_ui.py`.

## Command results

Run on this machine against `main` at `21bd030`, except the last typecheck. Node v22.24.0, npm 10.9.9, Python 3.12.3. FFmpeg 6.1.1 is installed. No GPU workload was run.

| Command | Result |
|---|---|
| Root `npm ci` | Pass. 496 packages. `npm audit`: **27** (12 moderate, 13 high, 2 critical). |
| Root `npx tsc --noEmit` | Pass, 0 errors. Re-run on this branch at `af49d86`: still pass. |
| Root `npx vite build` | Pass. Vite 5.4.21, built in 2.12s. |
| `npx electron-builder --dir` | Pass. electron-builder 25.1.8, Electron 33.4.11, output `release/linux-unpacked`. Unsigned. |
| Root lint / test | No scripts. Nothing ran. |
| `frontend` `npm install` | Pass. 213 packages. `npm audit`: **2** (1 moderate, 1 high). |
| `frontend` `npx tsc --noEmit` | **Fail**, exit 2. `src/app/page.tsx(74,21)` TS2560 and `(74,22)` TS7006. The heartbeat handler passes a function into `setProgress`, which expects `Partial<GenProgress>`. |
| `frontend` `npx next lint` | **Fail**, exit 1. Next.js 15.5.29. No ESLint config. It opened an interactive "How would you like to configure ESLint?" prompt and linted 0 files. It also warned that two lockfiles exist and it picked the repo-root lockfile as the workspace root. |
| `frontend` `npx next build` | **Fail.** Compiled, then typecheck failed: route `src/app/api/[...path]/route.ts` has an invalid `GET` export. The second argument is typed `{ params: { path: string[] } }`. Next 15 wants `params` as a Promise. `POST` in the same file uses the same shape and will fail the same way once `GET` is fixed. |
| `python3 -m compileall` on `the_canvas`, `main.py`, `web_ui.py` | Pass. |
| `import fastapi` | **Fail.** `ModuleNotFoundError: No module named 'fastapi'`. |
| `pip install -r requirements.txt --dry-run` | Resolution succeeded. It would install torch 2.15.0, torchvision, torchaudio, diffusers, transformers, and the NVIDIA CUDA 13 wheel set. FastAPI and uvicorn are not in that set. The full install was not run. |
| pytest / expo-doctor / expo prebuild | Nothing to run. This repo has no Expo, React Native, `app.json`, or `eas.json`. |

Critical npm advisories on the root install: `cross-spawn` (command/argument injection on Windows) and `tar` (hardlink and symlink overwrite). High advisories include `electron` 33 and `vite` 5. The frontend high advisory is `postcss` (pulled in by Next); Next itself is the moderate one.

## Secrets

No committed secrets in the current tree or in git history (19 commits on all branches that were scanned).

Checked for OpenAI-style `sk-` keys, AWS access key ids, GitHub tokens, Slack tokens, Stripe keys, Google API keys, private-key blocks, and assigned `api_key` / `secret` / `token` / `password` values. The only env file ever committed is `frontend/.env.example`, and it contains localhost URLs. `config.yaml` has `fal_ai`, `replicate`, and `cloud_gpu` `api_key` fields set to empty strings. The Meta ads notes use placeholders (`G-XXXXXXX`, `CAPI_TOKEN`, blank table cells), not live tokens.

Do not rotate anything on the basis of this scan. If a later build is made with `VITE_OPENAI_API_KEY` or the other `VITE_*` provider keys set, those values are still read in `src/lib/storage.ts`. On this branch, `bundledKeys()` returns them only when `import.meta.env.DEV` is true, so a production `vite build` no longer inlines them. A dev build still will. Treat any key that has been in a dev bundle as exposed and rotate it.

## What the earlier audit got right

Confirmed on `main` at `21bd030`:

- Stack is Electron + Vite + React, a FastAPI pipeline, and a separate Next app. Not Expo.
- No committed secrets. `src/lib/storage.ts` on `main` copied every `VITE_*` provider key into the client bundle.
- Root typecheck, Vite build, and `electron-builder --dir` pass. No root lint or test script. Audit counts match: 27 root (2 critical: `cross-spawn`, `tar`), 2 frontend (high: PostCSS).
- Frontend typecheck fails at `page.tsx:74` with TS2560 and TS7006. `next lint` exits 1 with no ESLint config. `next build` fails on the Next 15 `GET` params type. Python `compileall` passes. `import fastapi` fails.
- On `main`, auth was `localStorage` plus a non-crypto hash (`src/lib/auth.ts`), with no account deletion.
- On `main`, `startCheckout` waited 700ms and returned success. Signup offered Free / Pro ($29) / Pro Max ($99) and then called `signUp(email, password)`, which always stored `plan: 'free'`.
- On `main`, `upgradePlan` wrote the session key only. The user record stayed `free`, so the next login came back as Free.
- On `main`, Sora, Runway, Pika, and MiniMax used URLs that are not those vendors' APIs. Midjourney and Kling were not dispatched at all.
- DALL·E sizes and the Stability aspect string were wrong on `main`. Stability sent `16-9` and called `/v2/stable-image/core`.
- Settings on `main` copied `apiKeys` into state on the first render, which is `{ apiKeys: {} }` before `loadSettings()` runs. Saving could replace stored keys with that empty object.
- The server emits completion as `{ "type": "progress", "status": "done" }` (`web_ui.py`, the `send` helper). The Next page waits for `type === "done"` before it stores the output and clears `isGenerating`.
- CORS allows every origin, method, and header, with credentials turned on (`web_ui.py`). `POST /api/generate` has no auth.
- `safe_title` is only set inside `if not output_path` and is then used for the temp directory (`the_canvas/pipeline.py`). `python main.py "..." --output somewhere.mp4` raises `NameError`.
- `config.yaml` and Compose use `H:`. `requirements.txt` omits FastAPI and uvicorn.
- No privacy-policy URL, no tests. Gallery items stored `blob:` and remote URLs in `localStorage`. Image-editor brightness/contrast/saturation live in component state and are not saved, and Save downloads the original URL.

## Corrections and gaps in that audit

- **`upgradePlan` did write something.** On `main` it saved the session (`canvas.auth.v1`) and left `canvas.users.v1` on Free. Login then overwrote the session. The "login returns to Free" outcome was right.
- **Signup was worse than a hardcoded plan.** The dialog let someone pick Pro or Pro Max, showed the prices, and dropped the choice on the floor.
- **Both web clients miss completion, not only Next.** `web/index.html` also waits for `type === 'done'`. The button stays on "Generating..." and the video element never mounts. The pipeline also does not stream per-shot progress; the socket gets a plan message, heartbeats, and one final progress message.
- **`POST` on the Next proxy has the same params bug as `GET`.**
- **The router is unused.** Engines do their own local-then-fal path. `/api/status` only reports the router table.
- **Download paths and loader paths disagree.** See How to run.
- **Python gaps are wider than FastAPI.** Also missing from `requirements.txt`: kokoro, openai (imported by `audio_engine.py`), numpy (voiceover concat). `setup.ps1` installs imageio and a CUDA torch index, not FastAPI.
- **Next WebSocket fallback is a bad URL.** If `NEXT_PUBLIC_WS_URL` is unset, `frontend/src/lib/api.ts` turns `http://localhost:8787` into `ws://://localhost:8787/ws`.
- **No rate limit** on `/api/generate` or `/ws`. The process binds `0.0.0.0:8787`. `/api/credits` returns recent prompts and output paths with no auth. Exception text is sent to the client.
- **`/api/output/{filename}`** strips directories with `Path(filename).name`, so it is not a path traversal, and it is still an open download of whatever was generated.
- **The Next catch-all** forwards the incoming request headers to the backend.
- **Voice cloning is not implemented**, so there is no consent checkbox to be missing. Kokoro is called with a preset id (`af_heart`). Shipping SadTalker or a cloned voice without a consent gate would be a launch blocker. The lip-sync module the requirements file points at does not exist.
- **Legal contradiction.** MIT in `package.json`, no `LICENSE`, README says the code is yours.
- **No product analytics, no `robots.txt`, no sitemap, no Open Graph image.** The Next layout has a title and a description. The Electron `index.html` has a title and a CSP (`connect-src` allows any `https:` host, which the browser-side provider calls need).
- **`frontend/package.json` lists `lucide-react` twice.** npm kept one copy; install still succeeded.
- **Vast.ai** raises `NotImplementedError`. The RunPod poll loop has no timeout. The prompt parser comment mentions Hermes and OpenAI; `parse_prompt` always uses the heuristic. `content_presets` is unused.
- **Meta ads markdown** in the repo is an operating checklist for other businesses (OTF, Athos Peaks, Big Brother, Juke, Herm's). It is not The Canvas product and it has no live credentials.
- **The fix prompt attached to the other pass is an Expo template.** It tells the agent to keep `expo-dev-client`, fix a splash with `expo-splash-screen`, store tokens in `expo-secure-store` instead of AsyncStorage, run `npx expo install --check`, and verify with `expo-doctor`, `expo prebuild`, and `expo export --platform ios`. None of those files or tools exist here. "Sign in with Apple" and iOS permission strings do not apply until there is a mobile app. Following that prompt literally will fail or will invent a fourth client.

## What the fix branch already changed

Two commits are already on `fix/launch-2027`. Do not revert them. They touch the Electron client only (`src/`). They do not touch Python, Next, Docker, or tests.

- `278e0a8` — fake checkout success is gone. `startCheckout` returns success only for the Free plan. A paid plan returns an error unless `VITE_STRIPE_PUBLISHABLE_KEY` and `VITE_CHECKOUT_ENDPOINT` are set, and even then it only redirects to an `https://` session URL and does not mark the plan paid. Signup no longer grants Pro or Pro Max. `upgradePlan` writes the stored account and the session. Passwords are SHA-256 of email plus password. Old `h…` hashes still log in once and are replaced. Settings can delete the local account. The copy on screen says this is a local demo and that no charge was made.
- `af49d86` — Settings reloads keys when the panel opens, and a blank field no longer erases a saved key. DALL·E sizes are limited to the three legal sizes. Stability uses a colon aspect ratio and `v2beta/.../generate/core`. Sora, Runway, Pika, MiniMax, Kling, Midjourney, and Seedance are marked unavailable and do not send a request. Flux and Imagen request shapes were adjusted. Production builds skip `VITE_*` key inlining. `blob:` gallery URLs become an error after reload instead of a broken image.

Root `tsc --noEmit` still passes after those commits. They were not re-built with Vite or electron-builder in this pass. Browser calls for DALL·E, Stability, Flux, and Imagen are still made from the client with the user's key. Accounts and credits are still local. SHA-256 in `localStorage` is not a server account and is not a slow password hash. There is still no Stripe backend in this repo.

## Prioritized fixes

Effort is the size of the change. Small: one module, no new service. Medium: a few modules, or a security pass. Large: a new account system, a new client, or real billing.

### P0 — blockers for a public 2027 launch

1. **Pick the product.** Ship one of: the Electron studio, the self-hosted pipeline plus one web UI, or a new iOS app. The repo currently has the first two, half-finished, plus a static `web/index.html` that shares the pipeline's socket bug. The attached fix prompt assumes Expo. Large. Needs Jamil before more feature work.
2. **Real accounts, or an honest local-only app.** What is on the branch is a labeled local demo: SHA-256 passwords and credits in `localStorage`, deletion only on that device, no server. Anyone can edit `localStorage` and reset credits. A store launch needs server accounts and deletion of the server copy. Large.
3. **Do not charge until checkout is real.** Fake success is already removed. Pro ($29) and Pro Max ($99) are still on screen, and there is no backend that creates a Stripe session or applies a plan after payment. Leave billing unwired until Jamil sets it up outside this pass. Large, and out of scope for a code-only fix.
4. **One generation path that finishes.** Both web UIs wait for `type: "done"` while `web_ui.py` sends `type: "progress"`. That fix is small. Making the pipeline actually render still depends on model paths, Python deps, and a machine with the GPU the config assumes. The Electron app can call four image APIs and refuses the video models. Large end to end, small for the socket contract.
5. **Gate the GPU API.** `POST /api/generate` and `/ws` have no auth and no rate limit. CORS is `*` with credentials. The server listens on all interfaces. A public deploy lets any site start a generation and spend GPU or fal.ai money. Medium.
6. **Keep provider keys off the client.** Users still paste keys into the desktop app, and the app calls the vendors directly. Production builds no longer embed `VITE_*` keys. The durable fix is a server-side proxy with the keys in the environment. Medium.
7. **Privacy policy and terms** before any public signup, paid plan, or store listing. None exist. Small to add pages. The text has to come from Jamil.
8. **iOS and Android, only if that is the launch.** There is no mobile project, no bundle id beyond Electron `com.momentumlabs.canvas`, version `1.0.0` with no build number, and no App Store or Play packaging. Icons for Electron exist (`assets/icon-512.png`, `assets/icon.ico`). Adding them is a new app, not a config tweak. Large. Needs Jamil.

### P1 — should fix before calling the chosen product done

- Next 15 `params` Promise on `GET` and `POST` in `frontend/src/app/api/[...path]/route.ts`. Small.
- `safe_title` when `--output` is set (`the_canvas/pipeline.py`). Small.
- Align model directory names between `setup.ps1`, `download_models.sh`, and `CanvasConfig.model_path`. Small.
- Declare FastAPI, uvicorn, websockets, kokoro, openai, and numpy. Make `setup.ps1` install the web server it tells you to run. Small.
- Replace hardcoded `H:` paths and the Compose mounts with env-based paths that work on Linux. Medium.
- Upgrade the advisory set where a non-breaking fix exists (`tar`, `cross-spawn`, PostCSS). Electron 33 and Vite 5 are high advisories; a major bump needs a smoke test. Medium.
- Add an ESLint config (non-interactive) and tests for: checkout does not grant a paid plan, login keeps the stored plan, the WebSocket completion message, and `pipeline.create` with an explicit output path. Medium.
- Fix the Next WebSocket URL fallback. Small.
- Persist gallery media somewhere other than an expiring URL. `blob:` reload is already handled on this branch. Provider `https://` URLs still die. Image-editor filters are still not saved and are not baked into the download. Medium.
- If talking-head or voice cloning stays on the roadmap, add a consent step (the speaker owns the voice or has permission) before any upload. The feature is not in the tree today. Medium once scoped.
- Add a `LICENSE` that matches the decision in Open questions, and a root env example that `.gitignore` does not swallow. Small.
- Stop returning raw prompts, file paths, and exception strings from `/api/credits` and `/api/generate`. Small.
- Either use `ModelRouter.route()` or stop presenting it as the brain. Implement or remove Vast.ai. The prompt parser does not call an LLM. Medium.
- CI that runs the typechecks above. Medium.
- Decide what to do with `feat/video-editor` and `feat/photoshop-editor`. They are the newest editor work and they are not on `main`. Needs Jamil.

### P2 — nice to have

- Open Graph image, `robots.txt`, sitemap, and a real description on the Electron shell, if the web app is public.
- Product analytics, once Jamil picks a vendor. Nothing is wired in the app today.
- Sign in with Apple, usage-description strings, and a privacy manifest. These wait on an iOS app. Do not add them to satisfy the Expo prompt.
- Signed and notarized desktop builds. `electron-builder --dir` produced an unsigned Linux unpack.
- Replace FastAPI `@app.on_event("startup")` with a lifespan handler.
- Delete or finish the unused `content_presets` table.
- Move the Meta ads notes out of this product repo. They are not The Canvas.
- Remove the duplicate `lucide-react` entry in `frontend/package.json`.
- Timeout the RunPod status poll.

## Open questions for Jamil

1. What ships in 2027: the Electron app, the self-hosted web pipeline, or a new iOS/Android app? The other agent's fix prompt assumes Expo. This repo is not Expo.
2. Who pays for a generation: the user's own provider keys, or Momentum Labs keys behind a credit balance?
3. Are Pro at $29 and Pro Max at $99 real prices, or leftover demo copy?
4. Is voice cloning or SadTalker talking-head in scope? If yes, what consent rule should block a generation?
5. Which machine is production: the Windows RX 6800 box, a cloud GPU (RunPod), or fal.ai?
6. Should `feat/video-editor` and `feat/photoshop-editor` land before launch, or stay aside?
7. Is the code MIT, or proprietary? The README and `package.json` disagree. Who is the privacy/terms contact?
8. Hermes is the handback target named for this audit. Confirm Hermes should keep going on `fix/launch-2027` and should ignore every Expo-only step in the fix prompt.

## Handback to Hermes

Where things stand: the audit is this file. `main` `21bd030` matches the earlier audit, with the corrections in the section above. `fix/launch-2027` already existed when this handoff was written. It has two commits (`278e0a8`, `af49d86`) and draft PR #2, "Launch 2027 fixes". This pass added only `HANDOFF.md`. It did not merge, deploy, or change billing config.

Do this next:

- Stay on `fix/launch-2027`. Push to the existing draft PR. Do not open another PR.
- Do not add Expo, `expo-dev-client`, `expo-splash-screen`, `expo-secure-store`, or AsyncStorage. There is nothing to migrate. `npx expo-doctor` and `expo prebuild` will fail because this is not an Expo app. Report that as a product decision, not as a failed fix.
- Do not revert the two existing commits. Fake paid upgrades are already refused. Re-read `src/lib/billing.ts` and `src/lib/auth.ts` before editing them again.
- Do not put live Stripe keys, fal keys, or provider keys in the repo. Empty env placeholders only. This audit found no committed secret to rotate.
- Highest-value code still open, if Jamil has not answered question 1 yet: the WebSocket `type`/`status` mismatch in `web_ui.py`, `frontend/src/app/page.tsx`, and `web/index.html`; the Next 15 params type on both exports; `safe_title`; Python dependencies so `web_ui.py` can import; auth and a rate limit in front of `/api/generate` and `/ws`; an ESLint config and a few tests. Skip store listing work until Jamil says the launch is iOS.
- `feat/video-editor` is newer than `main` and was not part of this audit. Look there before rewriting the editor.

Verification from this pass, so you do not have to rediscover it: root `tsc`, `vite build`, and `electron-builder --dir` passed on `main`; root `tsc` passed again at `af49d86`. Frontend `tsc`, `next lint`, and `next build` failed as listed above. Python syntax is valid and FastAPI is not installed. No test runner exists.
