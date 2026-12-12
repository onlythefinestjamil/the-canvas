## What changed

## How to verify

- [ ] `npm run lint` and `npm test` at the repo root
- [ ] `npx tsc --noEmit` and `npx eslint .` in `frontend/`
- [ ] Python `ruff`, `mypy`, and `unittest` if engine code changed

No secrets in the diff. Checkout stays fail-closed. This does not deploy or sign a build.
