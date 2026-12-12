# The Canvas — Next.js studio

Local UI for the FastAPI engine in the repo root. The browser never receives `CANVAS_API_TOKEN`. After you sign in on this machine, the server sets a short-lived httpOnly cookie and attaches the install token itself.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Replace `CANVAS_API_TOKEN` with a long random string. Use the same value for the engine. The string in `.env.example` is a placeholder.
3. From the repo root, start the engine:

```bash
export CANVAS_API_TOKEN=replace-with-a-long-random-string
export CANVAS_MOCK=1   # omit this when real weights are installed
python web_ui.py
```

4. In this directory:

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:3000 and create a local demo account. That account stays in this browser. It is not a cloud login.

`CANVAS_MOCK=1` makes the engine write a tiny black MP4 and skip model weights. The Playwright smoke test starts the engine that way.

## Checks

```bash
npx tsc --noEmit
npx next lint
npx next build
npx playwright test
```

Do not commit `.env.local`.
