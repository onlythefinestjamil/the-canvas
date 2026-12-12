# Product path

Decision memo for Jamil. This is not a decision already made. Week ranges are planning estimates for one person who already knows this repo, not a schedule.

Three clients exist today, and none of them is a phone app. They do not share a user database. See `docs/ARCHITECTURE.md`.

## (a) Electron desktop studio

What already works:

- The root app is a React 19 studio in Electron 45. Vite builds it. Four image providers (OpenAI, Stability, fal Flux, Google Imagen) are called from the renderer with the user's own key.
- Keys are stored with Electron `safeStorage` over IPC. There is no `VITE_*_API_KEY` path.
- Local accounts use PBKDF2 on the device. The gallery stores bytes in IndexedDB. Image adjustments are baked into the saved file.
- Video models and Midjourney are on screen and disabled. They do not send a request.
- Checkout is on screen for Free, Pro ($29), and Pro Max ($99) and fails closed. No charge is confirmed.
- The shell uses `contextIsolation`, `sandbox`, and `nodeIntegration: false`. CI typechecks, tests, builds with Vite, and runs an Electron smoke test under Xvfb.

What is missing:

- A signed Mac and Windows installer. This branch does not sign or publish.
- A store listing, if one is wanted. A direct download does not need the Mac App Store or the Microsoft Store, and it still needs notarization and Authenticode.
- Reviewed privacy and terms, and a license file. `package.json` says MIT and there is no `LICENSE` file.
- Real payment, if the Pro prices stay. See `docs/decisions/accounts-and-billing.md`.
- Local video. The Python engine is a separate program. The desktop app does not start it.

Effort: about 4 to 8 weeks to ship the studio that already runs, as a signed download. That stretch is packaging, notarization, installer testing on his machines, and the legal pages. It does not include wiring checkout or moving the Python video pipeline into Electron. Putting Wan inside the desktop app is a different project.

Infra and cost: no GPU fleet. Each generation is billed by the provider to the user's own key. Momentum Labs does not pay for those images unless it ships its own keys, which this build does not do. The running cost is support and the annual Apple Developer and Windows signing certificates.

Store and signing: Apple Developer ID plus notarization for macOS, and an Authenticode certificate for Windows. The Mac App Store and the Microsoft Store add review and extra entitlements. They are optional for a direct download.

Risks: the renderer holds the provider key in memory while it calls the API. A paid-plan screen that cannot take payment will confuse anyone who clicks Pro. Video stays disabled, so a "video studio" listing would be false. Local accounts disappear with the device.

## (b) Next web app plus a hosted engine

What already works, on one machine:

- Next.js 16 on port 3000 proxies the FastAPI engine on port 8787. The browser never receives `CANVAS_API_TOKEN`.
- A local sign-in sets an httpOnly session cookie. The proxy allowlist rejects unknown routes and path traversal.
- `CANVAS_MOCK=1` writes a tiny black MP4. CI runs that path. The prompt blocklist, per-client job caps, cancel, timeout, one retry, and stale-file cleanup are in the engine.
- Compose publishes `127.0.0.1:3000` and `127.0.0.1:8787` only.

What is missing:

- A public host, TLS, and a process manager. Nothing in this branch deploys.
- A confirmed GPU render. `docs/GPU_SETUP.md` describes the Windows box (RX 6800, 16 GB, DirectML, CPU offload). That render has not been confirmed.
- Real accounts. The Next sign-in is `localStorage` on that browser. Anyone who can open the app can ask the server to generate, because the server holds the install token.
- Weights on the server, FFmpeg, and the fuller Python requirements. CI installs `requirements-engine.txt` and does not install torch.
- fal, Replicate, RunPod, and Vast.ai are not on the generation path. `CloudGPUClient` can talk to RunPod, and Vast.ai raises `NotImplementedError`. `ModelRouter` only lists models.

Effort: about 10 to 16 weeks for a single-box beta: confirm one real render, put Next and the engine behind TLS, add the accounts in the other memo, and watch the GPU. A queue for many tenants, autoscaling, and a second GPU are additional work after that beta.

Infra and cost: the driver is the GPU, not the Next process. The weights this config names (Wan 2.2 A14B with CPU offload, plus FLUX, LTX, and Kokoro) want a 16 GB-class GPU and a lot of system RAM, which is the Windows box already described. Keeping that box on costs power. Renting a similar GPU by the hour costs for every hour it is up, including idle time between jobs. Mock mode and the Next app without a generation cost almost nothing. Do not plan a GPU fleet until one owned or rented GPU has finished a real job.

Store and signing: a website does not need an app-store binary. It needs a TLS certificate and a domain. Code signing does not apply. The privacy and terms pages must be reviewed before they are public. They are drafts and `robots` currently asks not to index the site.

Risks: the install token is a shared secret, not a user. A leaked token is a leaked GPU. The blocklist is a short phrase list, not a moderation service. A job can run for the timeout (default 30 minutes) and hold the GPU. The first real render may not fit the RX 6800 the way the config hopes.

## (c) A new iOS or Android client

What already works: nothing on a phone. This repo is not an Expo project. There is no iOS or Android target, no store binary, and no shared mobile UI.

What is missing: the entire client. The phone cannot load Wan 2.2. A mobile app only makes sense as a remote control for path (b), or as another caller of the user's provider keys the way path (a) does. On-device video is not a path for these weights.

Effort: about 20 to 30 weeks for a thin client after path (b) has accounts and one confirmed GPU render. That is a new UI, camera and photo permissions, store listings, and review, not a port of the Electron renderer. Starting the phone app before the hosted engine exists means building a client with nowhere to send a video job.

Infra and cost: the phone adds no GPU. The GPU cost is still path (b). Apple Developer is about $99 a year. Google Play is a one-time registration fee of about $25. Those are store fees, not generation costs.

Store and signing: Apple distribution certificate, provisioning, and App Review. Google Play App Signing. Both stores review generative-AI apps, age rating, and user-generated content. The draft privacy and terms pages cannot be the store URLs until they are reviewed. Account deletion has to exist on the server before a store will accept an app that creates accounts.

Risks: store rejection for generative content. A second UI to keep in step with the web studio. No code in this repo to start from. Building it now delays the desktop app and the engine, which are the parts that already run.

## Recommendation

Ship the Electron studio as the 2027 download. It is the only client that already generates with a real provider, and it does not need a GPU or a new account server.

Treat the Next app plus the engine as the next product, and start that only after one real render on the Windows box and after the account design in `docs/decisions/accounts-and-billing.md` is chosen. Do not start an iOS or Android client until that hosted engine exists.
