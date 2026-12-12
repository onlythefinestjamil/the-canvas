# Handoff — Launch 2027 fixes

Draft PR: https://github.com/onlythefinestjamil/the-canvas/pull/2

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
