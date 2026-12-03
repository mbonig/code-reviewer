## Context

The app is a local web UI served by `bin/code-reviewer.js`. `samples/` holds a small TypeScript module (`main.ts`, `greet.ts`, `constants.ts`) built for UI testing. Following a symbol opens the defining file in a new window and draws a connection line.

## Goals / Non-Goals

**Goals:**
- Reproducible screenshots showing the sample opened plus two followed symbols.
- Images referenced by relative path so they render on GitHub.

**Non-Goals:**
- Automating screenshot generation in CI.
- Changing app behavior or styling.

## Decisions

- **Capture with a headless browser** (Playwright/Chromium via the `run` workflow, installed ad hoc and not added to `package.json`): serve `samples/` with `--no-open` on a spare port, open `main.ts`, click a symbol imported from `greet.ts`, then one from `constants.ts`, and screenshot at a fixed viewport (e.g. 1400×900). Alternative: manual capture — not reproducible.
- **Location `docs/screenshots/`**: keeps images out of the npm package (`files` whitelist excludes it). Alternative: `public/` — would ship to users.
- **Workspace file**: serving `samples/` writes `samples/.code-reviewer/workspace.json`; delete it after capture so it isn't committed.
- **PNG, one main image** (full canvas) plus optionally a zoomed crop of the connection line, kept small in size.

## Risks / Trade-offs

- Screenshots go stale as the UI evolves → keep the capture steps in the tasks so they are easy to redo.
- Headless rendering may differ slightly from a real browser → visually inspect the images before committing.
