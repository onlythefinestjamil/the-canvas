# Contributing

The Canvas is a public repo. Do not commit secrets, `.env` files, or real tokens. Copy `.env.example` and `frontend/.env.example` locally and replace the placeholders.

## Checks

Desktop, from the repo root:

```bash
npm ci
npm run lint
npm test
npx vite build
```

Next app, from `frontend/`:

```bash
npm ci
npx tsc --noEmit
npx eslint .
npx next build
```

Python, from the repo root:

```bash
python -m ruff check the_canvas web_ui.py main.py tests
python -m mypy
python -m unittest discover -s tests -v
```

`CANVAS_MOCK=1` runs generation without model weights.

## Pull requests

Open work against `main` unless Jamil names another base. This launch branch is `fix/launch-2027` and its pull request stays a draft until he says otherwise. Do not merge it, and do not edit `feat/photoshop-editor`, `feat/video-editor`, or pull request #1 from a drive-by change.

Leave checkout unwired. Do not add Stripe keys, deploy, publish, or sign a release from a pull request.

## Code style

TypeScript is strict. Python is checked with Ruff and mypy. See `pyproject.toml`.
