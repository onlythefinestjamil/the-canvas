# Architecture

The Canvas is three programs in one repository. They do not share a user database.

```
Electron studio (Vite, port 5173)
    provider HTTPS with the user's own key
    keys stay in the OS safeStorage file

Next.js studio (port 3000)
    browser -> Next route -> engine
    CANVAS_API_TOKEN stays on the Next server

FastAPI engine (port 8787)
    local pipeline, or CANVAS_MOCK=1
    weights in ./models, files in ./outputs and ./temp
```

## Electron studio

The root app is the desktop shell. `electron/main.js` loads Vite in development and `dist/index.html` in production. The renderer calls OpenAI, Stability, fal, and Google for the four wired image models. Video models and Midjourney are labeled unwired and do not send a request. Accounts, gallery metadata, and the credit counter live on the device. Checkout fails closed.

## Next.js studio

`frontend/` is a local web UI. After a local sign-in, the server sets an httpOnly session cookie. `/api/generate/stream` opens the engine WebSocket and attaches the install token. Other calls go through the allowlisted proxy. The browser does not receive `CANVAS_API_TOKEN`.

## Engine

`web_ui.py` is the HTTP and WebSocket front. `the_canvas/pipeline.py` turns a prompt into a video: plan, shots, voice, mix, export. `CANVAS_MOCK=1` skips weights and writes a tiny black MP4. A local blocklist can refuse a prompt before that work starts. Job slots, duration, and resolution caps apply per client key. A job can be cancelled, time out, or retry once after a transient failure.

`ModelRouter` only lists models for `/api/models`. It does not choose a backend at runtime.

## What is not in this repo

There is no iOS or Android app, no shared account server, and no payment confirmation. `feat/video-editor` and `feat/photoshop-editor` are separate branches and are not part of this tree.
